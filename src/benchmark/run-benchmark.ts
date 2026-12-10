import fs from 'node:fs';
import path from 'node:path';
import { PrSnapshotSchema, type BacklogGuardReport } from '../schema/index.js';
import { ReplayProvider, type BenchmarkCondition, type LlmProvider } from '../llm/index.js';
import { analyzePrSnapshot } from '../pipeline/index.js';
import {
  GroundTruthDatasetSchema,
  type GroundTruthDataset,
  type GroundTruthPrEntry,
} from './ground-truth-schema.js';
import {
  scoreConditionReports,
  type ConditionAggregateScore,
  type FractionMetric,
} from './scorer.js';

export interface BenchmarkRunOptions {
  groundTruthPath: string;
  snapshotsDir: string;
  conditions: BenchmarkCondition[];
  provider: LlmProvider | null;
  model?: string;
  saveTraceDir?: string;
  prNumbers?: number[];
  main17Only?: boolean;
  outJsonPath?: string;
  outMdPath?: string;
}

export interface BenchmarkSplitResults {
  overall: ConditionAggregateScore[];
  devPilot: ConditionAggregateScore[];
  evalAll: ConditionAggregateScore[];
  evalIndependent: ConditionAggregateScore[];
  sequenceTest: ConditionAggregateScore[];
}

function fmtFrac(f: FractionMetric): string {
  if (f.rate === null) return `N/A (0/0)`;
  return `${(f.rate * 100).toFixed(1)}% (${f.num}/${f.den})`;
}

function renderSubsetTable(title: string, scores: ConditionAggregateScore[]): string[] {
  if (scores.length === 0 || scores[0]!.prsEvaluated === 0) return [];
  const lines: string[] = [];
  lines.push(`## ${title}`);
  lines.push('');
  lines.push(
    '| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |',
  );
  lines.push(
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const s of scores) {
    lines.push(
      `| \`${s.condition}\` | ${s.prsEvaluated} (${s.executionFailures}) | ${fmtFrac(s.issueActionAccuracy)} | ${fmtFrac(s.closeRecall)} | ${fmtFrac(s.closePrecision)} | ${fmtFrac(s.implicitLinkRecall)} | ${fmtFrac(s.falseCloseRate)} | ${fmtFrac(s.stage1RetrievalRecall)} / ${fmtFrac(s.stage1ImplicitRecall)} | ${s.gateBlockedFalseCloses} FP / ${s.gateBlockedTrueCloses} TP | ${s.abstentionsNeedsReview} | ${fmtFrac(s.unverifiedCitationRate)} |`,
    );
  }
  lines.push('');
  lines.push(
    '| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |',
  );
  lines.push(
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  );
  for (const s of scores) {
    lines.push(
      `| \`${s.condition}\` | ${fmtFrac(s.docDriftRecall)} | ${fmtFrac(s.docDriftPrecision)} | ${s.avgToolCallsPerPr} | ${s.avgUncachedInputTokensPerPr.toLocaleString()} | ${s.avgCachedInputTokensPerPr.toLocaleString()} | ${s.avgOutputTokensPerPr.toLocaleString()} | ${s.avgTotalTokensPerPr.toLocaleString()} | $${s.estimatedApiEquivalentUsd.toFixed(4)} | ${(s.avgLatencyMs / 1000).toFixed(1)}s |`,
    );
  }
  lines.push('');
  return lines;
}

export function renderBenchmarkMarkdown(
  splitResults: BenchmarkSplitResults,
  dataset: GroundTruthDataset,
): string {
  const lines: string[] = [];
  lines.push('# Backlog Guard — Frozen Benchmark Report');
  lines.push('');
  lines.push(
    '> *Note on cost & input budgets:* `Est. API Equiv (USD)` is a transparent API-rate estimate (uncached vs cached input + output tokens), NOT actual ChatGPT subscription billing. Each condition accesses its natural input budget (`C1`: single-turn full backlog prompt; `C2_agentic_hook`: agentic shell exploration over full 260k diff + all open issues/docs; `C3`: deterministically compressed Top-K candidates + 34k scoped diff). Historical `C0` close-delay wall-hours are strictly separate from Human Active Time and automation runtime.',
  );
  lines.push('');

  lines.push(...renderSubsetTable('1. Overall Summary', splitResults.overall));
  lines.push(...renderSubsetTable('2. Development / Pilot Split (6 PRs)', splitResults.devPilot));
  lines.push(...renderSubsetTable('3. Evaluation Split — All (11 PRs)', splitResults.evalAll));
  lines.push(
    ...renderSubsetTable(
      '4. Evaluation Split — Disjoint Independent (Zero Shared Issues with Dev)',
      splitResults.evalIndependent,
    ),
  );
  lines.push(
    ...renderSubsetTable(
      '5. Sequence Test (#873→#874→#876, #865→#879, #867→#877)',
      splitResults.sequenceTest,
    ),
  );

  // Per-PR table for C3b vs C2 vs C1
  lines.push('## 6. Per-PR Breakdown (Issue Acc · Close Recall · False Closes · Total Tokens)');
  lines.push('');
  const condNames = splitResults.overall.map((s) => s.condition);
  lines.push(
    `| PR | Split | Seq | Category | ${condNames.map((c) => `\`${c}\``).join(' | ')} |`,
  );
  lines.push(`| --- | --- | --- | --- | ${condNames.map(() => '---').join(' | ')} |`);

  for (const entry of dataset.entries) {
    const cells = splitResults.overall.map((condScore) => {
      const p = condScore.perPr.find((x) => x.prNumber === entry.prNumber);
      if (!p) return '-';
      if (p.executionFailed) return 'FAIL';
      return `Acc ${p.exactIssueMatches}/${p.evaluatedIssues}, Cls ${p.recalledCloses}/${p.expectedCloses}, FC ${p.falseCloses}, Doc ${p.docDriftRecalled}/${p.docDriftExpected}, ${(p.totalTokens / 1000).toFixed(1)}k tok (${p.toolCalls}t)`;
    });
    lines.push(
      `| #${entry.prNumber} | ${entry.split} | ${entry.sequenceGroup ?? '-'} | ${entry.category} | ${cells.join(' | ')} |`,
    );
  }
  lines.push('');

  // C0 Historical Baseline Observation (wall delay until sweep, strictly separate from active work time)
  const c0Entries = dataset.entries.filter((e) => e.c0HistoricalObservation);
  if (c0Entries.length > 0) {
    const closedAtMerge = c0Entries.reduce(
      (s, e) => s + (e.c0HistoricalObservation?.resolvedIssuesClosedAtMerge ?? 0),
      0,
    );
    const delayed = c0Entries.reduce(
      (s, e) => s + (e.c0HistoricalObservation?.resolvedIssuesDelayedToSweep ?? 0),
      0,
    );
    lines.push('## 7. C0 Historical Observation Baseline (Merge-Time Sync vs Sweep Delay)');
    lines.push('');
    lines.push(
      `- Across ${c0Entries.length} observed PRs, **${closedAtMerge}/${closedAtMerge + delayed}** resolved issues were closed at merge time while **${delayed}/${closedAtMerge + delayed}** waited for delayed manual sweeps (wall-clock delay only; NOT equivalent to Human Active Time).`,
    );
    lines.push('');
  }

  return lines.join('\n');
}

function filterDataset(
  dataset: GroundTruthDataset,
  pred: (e: GroundTruthPrEntry) => boolean,
): GroundTruthDataset {
  return { ...dataset, entries: dataset.entries.filter(pred) };
}

export async function runBenchmarkSuite(
  options: BenchmarkRunOptions,
): Promise<{ splitResults: BenchmarkSplitResults; dataset: GroundTruthDataset }> {
  const rawGt = JSON.parse(fs.readFileSync(path.resolve(options.groundTruthPath), 'utf8'));
  const fullDataset = GroundTruthDatasetSchema.parse(rawGt);

  let selectedEntries = fullDataset.entries;
  if (options.main17Only) {
    selectedEntries = selectedEntries.filter((e) => e.inMain17);
  }
  if (options.prNumbers && options.prNumbers.length > 0) {
    selectedEntries = selectedEntries.filter((e) => options.prNumbers!.includes(e.prNumber));
  }

  const dataset: GroundTruthDataset = { ...fullDataset, entries: selectedEntries };
  const replayFallback = options.saveTraceDir ? new ReplayProvider(options.saveTraceDir) : null;

  const reportsByCondition = new Map<string, BacklogGuardReport[]>();
  const failuresByCondition = new Map<string, Map<number, string>>();

  for (const condition of options.conditions) {
    const reports: BacklogGuardReport[] = [];
    const failedPrs = new Map<number, string>();

    for (const entry of dataset.entries) {
      const snapPath = path.resolve(options.snapshotsDir, `pr-${entry.prNumber}.json`);
      const snapshot = PrSnapshotSchema.parse(JSON.parse(fs.readFileSync(snapPath, 'utf8')));

      // Reuse already-saved trace when running C3a/C3b ablation or resuming an interrupted run
      let effectiveProvider = options.provider;
      let effectiveSaveDir = options.saveTraceDir;
      if (
        effectiveProvider &&
        effectiveProvider.name !== 'replay' &&
        replayFallback &&
        options.saveTraceDir
      ) {
        const dirCond =
          condition === 'C3a_hybrid_gate_off' || condition === 'C3b_hybrid_gate_on'
            ? 'C3_hybrid'
            : condition;
        const cachedTrace = path.resolve(
          options.saveTraceDir,
          dirCond,
          `pr-${entry.prNumber}.json`,
        );
        if (fs.existsSync(cachedTrace)) {
          effectiveProvider = replayFallback;
          effectiveSaveDir = undefined;
        }
      }

      process.stderr.write(
        `[benchmark] condition=${condition} pr=#${entry.prNumber} (${entry.split}/${entry.category}) provider=${effectiveProvider?.name ?? 'deterministic'}...\n`,
      );
      try {
        const report = await analyzePrSnapshot({
          snapshot,
          phase: 'post-merge',
          condition,
          provider: effectiveProvider,
          model: options.model,
          saveTraceDir: effectiveSaveDir,
        });
        reports.push(report);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(
          `[benchmark] ERROR condition=${condition} pr=#${entry.prNumber}: ${msg}\n`,
        );
        failedPrs.set(entry.prNumber, msg);
      }
    }

    reportsByCondition.set(condition, reports);
    failuresByCondition.set(condition, failedPrs);
  }

  const scoreSubset = (
    subsetName: string,
    subDataset: GroundTruthDataset,
  ): ConditionAggregateScore[] =>
    options.conditions.map((cond) =>
      scoreConditionReports(cond, subDataset, reportsByCondition.get(cond) ?? [], {
        subsetName,
        failedPrs: failuresByCondition.get(cond),
      }),
    );

  const splitResults: BenchmarkSplitResults = {
    overall: scoreSubset('Overall', dataset),
    devPilot: scoreSubset(
      'Dev/Pilot',
      filterDataset(dataset, (e) => e.split === 'dev_pilot'),
    ),
    evalAll: scoreSubset(
      'Eval-All',
      filterDataset(dataset, (e) => e.split !== 'dev_pilot'),
    ),
    evalIndependent: scoreSubset(
      'Eval-Independent',
      filterDataset(dataset, (e) => e.split === 'eval_independent'),
    ),
    sequenceTest: scoreSubset(
      'Sequence-Test',
      filterDataset(dataset, (e) => e.sequenceGroup !== null),
    ),
  };

  if (options.outJsonPath) {
    fs.mkdirSync(path.dirname(path.resolve(options.outJsonPath)), { recursive: true });
    fs.writeFileSync(path.resolve(options.outJsonPath), JSON.stringify(splitResults, null, 2));
  }
  if (options.outMdPath) {
    fs.mkdirSync(path.dirname(path.resolve(options.outMdPath)), { recursive: true });
    fs.writeFileSync(
      path.resolve(options.outMdPath),
      renderBenchmarkMarkdown(splitResults, dataset),
    );
  }

  return { splitResults, dataset };
}
