import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PrSnapshotSchema } from '../src/schema/index.js';
import { buildScopedDiff, retrieveCandidates } from '../src/retrieval/index.js';

function loadSnapshot(prNumber: number) {
  const filePath = path.resolve(process.cwd(), 'snapshots', `pr-${prNumber}.json`);
  return PrSnapshotSchema.parse(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

describe('Stage 1B: Candidate-Scoped Smart Diff Packager', () => {
  it('preserves regression test diffs for PR #865 within the 34k prompt budget', () => {
    const snap = loadSnapshot(865);
    const candidates = retrieveCandidates(snap);
    const scoped = buildScopedDiff(snap, candidates, 34_000);
    const includedTests = scoped.includedFiles.filter((f) => f.startsWith('test/'));
    expect(includedTests.length).toBeGreaterThanOrEqual(2);
    expect(scoped.diffText.length).toBeLessThanOrEqual(35_500);
  });

  it('preserves regression test diffs for large 59-file PR #878 (including orbit/admission tests)', () => {
    const snap = loadSnapshot(878);
    const candidates = retrieveCandidates(snap);
    const scoped = buildScopedDiff(snap, candidates, 34_000);
    const includedTests = scoped.includedFiles.filter((f) => f.startsWith('test/'));
    expect(includedTests.length).toBeGreaterThanOrEqual(3);
  });
});
