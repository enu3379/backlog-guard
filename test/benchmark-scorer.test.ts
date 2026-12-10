import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GroundTruthDatasetSchema } from '../src/benchmark/ground-truth-schema.js';
import { PrSnapshotSchema } from '../src/schema/index.js';
import { stageAgenticHookWorkspace } from '../src/llm/index.js';
import { analyzePrSnapshot } from '../src/pipeline/index.js';
import { scoreConditionReports } from '../src/benchmark/scorer.js';

describe('Benchmark Ground Truth, Isolation & Upgraded Scorer', () => {
  it('validates all 25 entries (17 inMain17: 6 dev_pilot + 11 eval) and matching snapshot files', () => {
    const gtPath = path.resolve(process.cwd(), 'benchmark', 'ground-truth.json');
    const dataset = GroundTruthDatasetSchema.parse(JSON.parse(fs.readFileSync(gtPath, 'utf8')));
    expect(dataset.entries.length).toBe(25);

    const main17 = dataset.entries.filter((e) => e.inMain17);
    expect(main17.length).toBe(17);
    expect(main17.filter((e) => e.split === 'dev_pilot').length).toBe(6);
    expect(main17.filter((e) => e.split !== 'dev_pilot').length).toBe(11);

    for (const entry of dataset.entries) {
      const snapFile = path.resolve(process.cwd(), 'snapshots', `pr-${entry.prNumber}.json`);
      expect(fs.existsSync(snapFile)).toBe(true);
    }
  });

  it('guarantees staged agentic workspace contains ZERO ground-truth files', () => {
    const snap = PrSnapshotSchema.parse(
      JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'snapshots', 'pr-871.json'), 'utf8')),
    );
    const staged = stageAgenticHookWorkspace(snap);
    try {
      const entries = fs.readdirSync(staged.dir);
      expect(entries).toContain('PR_CONTEXT.md');
      expect(entries).toContain('pr.diff');
      expect(entries).toContain('open-issues');
      expect(entries).not.toContain('ground-truth.json');
      expect(entries).not.toContain('benchmark');
      expect(staged.dir).not.toContain('backlog-guard/benchmark');
    } finally {
      staged.cleanup();
    }
  });

  it('scores DOC_DRIFT separately from Issue metrics and catches PR #677 doc drift at 0 LLM tokens', async () => {
    const gtPath = path.resolve(process.cwd(), 'benchmark', 'ground-truth.json');
    const dataset = GroundTruthDatasetSchema.parse(JSON.parse(fs.readFileSync(gtPath, 'utf8')));
    const entry677 = dataset.entries.find((e) => e.prNumber === 677)!;
    const snap677 = PrSnapshotSchema.parse(
      JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'snapshots', 'pr-677.json'), 'utf8')),
    );

    const report = await analyzePrSnapshot({
      snapshot: snap677,
      phase: 'post-merge',
      condition: 'C3b_hybrid_gate_on',
      provider: null, // deterministic-only: 0 LLM tokens!
    });

    const score = scoreConditionReports(
      'C3b_hybrid_gate_on',
      { ...dataset, entries: [entry677] },
      [report],
    );
    expect(score.docDriftRecall.num).toBe(1);
    expect(score.docDriftRecall.den).toBe(1);
    expect(score.docDriftRecall.rate).toBe(1);
    expect(score.docDriftPrecision.rate).toBe(1);
    expect(score.totalTokens).toBe(0);
  });
});
