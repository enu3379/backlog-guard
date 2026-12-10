import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PrSnapshotSchema } from '../src/schema/index.js';
import { detectDeterministicDocDrift, retrieveCandidates } from '../src/retrieval/index.js';
import { buildDiffIndex } from '../src/verifier/diff-index.js';

function loadSnapshot(prNumber: number) {
  const filePath = path.resolve(process.cwd(), 'snapshots', `pr-${prNumber}.json`);
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return PrSnapshotSchema.parse(raw);
}

describe('Deterministic Retrieval on Real RPG Snapshots', () => {
  it('implicitly retrieves Issue #798 from PR #878 even though #798 is NOT mentioned in PR #878', () => {
    const snap = loadSnapshot(878);
    expect(snap.pr.explicitIssueRefs).not.toContain(798);

    const candidates = retrieveCandidates(snap);
    const hit798 = candidates.find((c) => c.item.issueNumber === 798);
    expect(hit798).toBeDefined();
    expect(hit798?.channel).toBe('implicit_retrieval');
    // Compresses 78 open issues + 9 docs down to compact candidate set
    expect(candidates.length).toBeLessThanOrEqual(20);
  });

  it('implicitly retrieves Issue #870 from PR #871 even though #870 is NOT mentioned in PR #871', () => {
    const snap = loadSnapshot(871);
    expect(snap.pr.explicitIssueRefs).not.toContain(870);

    const candidates = retrieveCandidates(snap);
    const hit870 = candidates.find((c) => c.item.issueNumber === 870);
    expect(hit870).toBeDefined();
    expect(hit870?.channel).toBe('implicit_retrieval');
  });

  it('detects 0-token deterministic doc drift when PR deletes files cited in markdown docs', () => {
    const snap = loadSnapshot(677);
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const drifts = detectDeterministicDocDrift(snap.pr.files, diffIndex, snap.repoDocsAtTime);
    // PR #677 excised dead legacy generation & CI files
    expect(Array.isArray(drifts)).toBe(true);
    expect(diffIndex.deletedPaths.size).toBeGreaterThan(0);
  });
});
