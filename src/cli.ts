#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { PrSnapshotSchema } from './schema/index.js';
import {
  ClaudeCliProvider,
  CodexCliProvider,
  ReplayProvider,
  type BenchmarkCondition,
  type LlmProvider,
} from './llm/index.js';
import { analyzePrSnapshot, auditHistorySnapshots } from './pipeline/index.js';
import { renderBenchmarkMarkdown, runBenchmarkSuite } from './benchmark/run-benchmark.js';
import { renderMarkdownReport } from './report/index.js';

function parseArgs(argv: string[]): { command: string; flags: Record<string, string | boolean> } {
  const command = argv[0] ?? 'help';
  const flags: Record<string, string | boolean> = {};
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return { command, flags };
}

function createProvider(
  providerName: string,
  flags: Record<string, string | boolean>,
): LlmProvider | null {
  if (providerName === 'deterministic-only') return null;
  if (providerName === 'codex-cli' || providerName === 'codex2-cli') {
    const codexHome =
      typeof flags['codex-home'] === 'string'
        ? flags['codex-home']
        : providerName === 'codex2-cli'
          ? path.join(process.env.HOME || '', '.codex2')
          : undefined;
    return new CodexCliProvider({
      codexHome,
      model: typeof flags.model === 'string' ? flags.model : undefined,
      reasoningEffort:
        flags['reasoning-effort'] === 'medium' || flags['reasoning-effort'] === 'high'
          ? flags['reasoning-effort']
          : 'low',
    });
  }
  if (providerName === 'claude-cli') {
    return new ClaudeCliProvider({
      model: typeof flags.model === 'string' ? flags.model : undefined,
    });
  }
  if (providerName === 'replay') {
    const tracesDir =
      typeof flags['traces-dir'] === 'string' ? flags['traces-dir'] : 'benchmark/traces';
    return new ReplayProvider(tracesDir);
  }
  throw new Error(
    `Unknown provider '${providerName}'. Expected: codex-cli | claude-cli | replay | deterministic-only`,
  );
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (command === 'help' || command === '--help' || command === '-h') {
    console.log(`backlog-guard — AI-Native Backlog Management for Multi-Agent Development

Commands:
  analyze-pr --snapshot <file> [--phase pre-merge|post-merge] [--condition C1_adhoc|C2_engineered_hook|C3a_hybrid_gate_off|C3b_hybrid_gate_on] [--provider codex-cli|claude-cli|replay|deterministic-only] [--model <m>] [--save-trace-dir <dir>] [--out-json <file>] [--out-md <file>]
  audit-history --snapshots-dir <dir> [--condition ...] [--provider ...] [--limit <N>] [--out-json <file>]
  benchmark [--ground-truth benchmark/ground-truth.json] [--snapshots-dir snapshots] [--conditions C1_adhoc,C2_engineered_hook,C3a_hybrid_gate_off,C3b_hybrid_gate_on] [--provider codex-cli|claude-cli|replay|deterministic-only] [--prs 853,871,...] [--save-trace-dir benchmark/traces] [--out-json benchmark/results.json] [--out-md benchmark/results.md]
  demo [--traces-dir <dir>]
`);
    return;
  }

  if (command === 'analyze-pr') {
    const snapshotPath = flags.snapshot;
    if (typeof snapshotPath !== 'string') {
      throw new Error('analyze-pr requires --snapshot <path/to/pr-N.json>');
    }
    const phase = flags.phase === 'pre-merge' ? 'pre-merge' : 'post-merge';
    const condition = (
      typeof flags.condition === 'string' ? flags.condition : 'C3b_hybrid_gate_on'
    ) as BenchmarkCondition;
    const providerName =
      typeof flags.provider === 'string' ? flags.provider : 'deterministic-only';
    const provider = createProvider(providerName, flags);

    const raw = JSON.parse(fs.readFileSync(path.resolve(snapshotPath), 'utf8'));
    const snapshot = PrSnapshotSchema.parse(raw);

    const report = await analyzePrSnapshot({
      snapshot,
      phase,
      condition,
      provider,
      model: typeof flags.model === 'string' ? flags.model : undefined,
      saveTraceDir:
        typeof flags['save-trace-dir'] === 'string' ? flags['save-trace-dir'] : undefined,
    });

    const md = renderMarkdownReport(report);
    if (typeof flags['out-json'] === 'string') {
      fs.writeFileSync(path.resolve(flags['out-json']), JSON.stringify(report, null, 2));
    }
    if (typeof flags['out-md'] === 'string') {
      fs.writeFileSync(path.resolve(flags['out-md']), md);
    }
    console.log(md);
    return;
  }

  if (command === 'audit-history') {
    const dir = typeof flags['snapshots-dir'] === 'string' ? flags['snapshots-dir'] : 'snapshots';
    const condition = (
      typeof flags.condition === 'string' ? flags.condition : 'C3b_hybrid_gate_on'
    ) as BenchmarkCondition;
    const providerName =
      typeof flags.provider === 'string' ? flags.provider : 'deterministic-only';
    const provider = createProvider(providerName, flags);

    let files = fs
      .readdirSync(path.resolve(dir))
      .filter((f) => /^pr-\d+\.json$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
      .map((f) => path.join(dir, f));

    if (typeof flags.limit === 'string') {
      files = files.slice(0, Number(flags.limit));
    }

    const summary = await auditHistorySnapshots({
      snapshotFiles: files,
      condition,
      provider,
      model: typeof flags.model === 'string' ? flags.model : undefined,
      saveTraceDir:
        typeof flags['save-trace-dir'] === 'string' ? flags['save-trace-dir'] : undefined,
    });

    if (typeof flags['out-json'] === 'string') {
      fs.writeFileSync(path.resolve(flags['out-json']), JSON.stringify(summary, null, 2));
    }
    console.log(
      JSON.stringify(
        {
          condition: summary.condition,
          prsAnalyzed: summary.prsAnalyzed,
          totals: summary.totals,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (command === 'benchmark') {
    const groundTruthPath =
      typeof flags['ground-truth'] === 'string'
        ? flags['ground-truth']
        : 'benchmark/ground-truth.json';
    const snapshotsDir =
      typeof flags['snapshots-dir'] === 'string' ? flags['snapshots-dir'] : 'snapshots';
    const conditionsRaw =
      typeof flags.conditions === 'string'
        ? flags.conditions.split(',').map((s) => s.trim())
        : ['C1_adhoc', 'C2_agentic_hook', 'C3a_hybrid_gate_off', 'C3b_hybrid_gate_on'];
    const providerName =
      typeof flags.provider === 'string' ? flags.provider : 'replay';
    const provider = createProvider(providerName, flags);
    const prNumbers =
      typeof flags.prs === 'string'
        ? flags.prs
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n))
        : undefined;

    const { splitResults, dataset } = await runBenchmarkSuite({
      groundTruthPath,
      snapshotsDir,
      conditions: conditionsRaw as BenchmarkCondition[],
      provider,
      model: typeof flags.model === 'string' ? flags.model : undefined,
      saveTraceDir:
        typeof flags['save-trace-dir'] === 'string' ? flags['save-trace-dir'] : undefined,
      prNumbers,
      main17Only: Boolean(flags.main17),
      outJsonPath: typeof flags['out-json'] === 'string' ? flags['out-json'] : undefined,
      outMdPath: typeof flags['out-md'] === 'string' ? flags['out-md'] : undefined,
    });
    console.log(renderBenchmarkMarkdown(splitResults, dataset));
    return;
  }

  if (command === 'demo') {
    const tracesDir =
      typeof flags['traces-dir'] === 'string' ? flags['traces-dir'] : 'benchmark/traces';
    const hasTraces = fs.existsSync(path.resolve(tracesDir, 'C3_hybrid'));
    const provider = hasTraces ? new ReplayProvider(tracesDir) : null;
    const files = fs
      .readdirSync(path.resolve('snapshots'))
      .filter((f) => /^pr-\d+\.json$/.test(f))
      .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
      .map((f) => path.join('snapshots', f));

    const summary = await auditHistorySnapshots({
      snapshotFiles: files,
      condition: 'C3b_hybrid_gate_on',
      provider,
    });
    console.log(
      `Backlog Guard Offline Demo (${hasTraces ? 'Replay Traces + Full Deterministic Gate' : 'Deterministic Pre-Check Mode'})`,
    );
    console.log(JSON.stringify({ prsAnalyzed: summary.prsAnalyzed, totals: summary.totals }, null, 2));
    return;
  }

  throw new Error(`Unknown command '${command}'. Run with --help.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
