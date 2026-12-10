import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PrSnapshotSchema, type LlmAnalysisProposal } from '../src/schema/index.js';
import { applyDeterministicGate, buildDiffIndex } from '../src/verifier/index.js';
import { detectDeterministicDocDrift, retrieveCandidates } from '../src/retrieval/index.js';

function loadSnapshot(prNumber: number) {
  const filePath = path.resolve(process.cwd(), 'snapshots', `pr-${prNumber}.json`);
  return PrSnapshotSchema.parse(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

describe('Deterministic Verification Gate — 6 Invariant Rules', () => {
  it('Rule 5: blocks false CLOSE_CANDIDATE proposals on comment-audit PR #771 (59 mentioned issues)', () => {
    const snap = loadSnapshot(771);
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const candidates = retrieveCandidates(snap);

    // Simulate a naive LLM trying to close #776 on PR #771
    const naiveProposal: LlmAnalysisProposal = {
      prIntentSummary: 'Cleaned up comments and referenced issues',
      isAuditOrCommentOnlyPr: false, // LLM failed to notice!
      proposals: [
        {
          backlogId: 'issue:776',
          proposedAction: 'CLOSE_CANDIDATE',
          confidence: 0.9,
          summary: 'PR mentions #776 so closing it.',
          requirements: [
            {
              requirementQuote: '자동 대시 미리보기가 실제 몬스터 반지름을 사용하지 않음',
              status: 'met',
              rationale: 'Comment removed',
              citations: [
                {
                  filePath: snap.pr.files[0]!.path,
                  diffSnippet: snap.pr.files[0]!.path,
                  kind: 'code_change',
                },
              ],
            },
          ],
          remainingWork: [],
        },
      ],
      newFollowUps: [],
    };

    const gated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates,
      deterministicDocDrifts: [],
      proposal: naiveProposal,
      gateEnabled: true,
    });

    const d = gated.decisions.find((x) => x.backlogId === 'issue:776')!;
    expect(d.finalAction).toBe('NO_ACTION');
    expect(d.downgradedByGate).toBe(true);
    expect(d.gateViolations.some((v) => v.rule === 'AUDIT_OR_COMMENT_ONLY_PR')).toBe(true);
  });

  it('Rule 4: downgrades CLOSE_CANDIDATE to KEEP_OPEN_PARTIAL when any requirement is unmet/partial (multi-PR #750)', () => {
    const snap = loadSnapshot(873); // First PR of 3-PR sequence for #750
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const candidates = retrieveCandidates(snap);

    const prematureClose: LlmAnalysisProposal = {
      prIntentSummary: 'Drop legacy save migrations (#750 step 1)',
      isAuditOrCommentOnlyPr: false,
      proposals: [
        {
          backlogId: 'issue:750',
          proposedAction: 'CLOSE_CANDIDATE',
          confidence: 0.82,
          summary: 'Removed legacy migrations',
          requirements: [
            {
              requirementQuote: '구형 dungeon journal·스킬 저장 호환 경로의 존치 필요성 감사 및 제거',
              status: 'partially_met',
              rationale: 'AccountStore v4 cutover and cookie cleanup are still remaining.',
              citations: [
                {
                  filePath: snap.pr.files[0]!.path,
                  diffSnippet: snap.pr.diff.split('\n').find((l) => l.startsWith('+') && !l.startsWith('+++') && l.trim().length > 10)?.slice(1) ?? 'export',
                  kind: 'code_change',
                },
              ],
            },
          ],
          remainingWork: ['Make AccountStore v4 the only store', 'Clean up legacy site cookies'],
        },
      ],
      newFollowUps: [],
    };

    // Gate OFF allows premature close (ablation baseline!)
    const ungated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates,
      deterministicDocDrifts: [],
      proposal: prematureClose,
      gateEnabled: false,
    });
    expect(ungated.decisions[0]!.finalAction).toBe('CLOSE_CANDIDATE');

    // Gate ON forces KEEP_OPEN_PARTIAL!
    const gated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates,
      deterministicDocDrifts: [],
      proposal: prematureClose,
      gateEnabled: true,
    });
    expect(gated.decisions[0]!.finalAction).toBe('KEEP_OPEN_PARTIAL');
    expect(gated.decisions[0]!.downgradedByGate).toBe(true);
    expect(gated.decisions[0]!.gateViolations.some((v) => v.rule === 'UNMET_OR_UNCERTAIN_REQUIREMENT')).toBe(true);
  });

  it('Rule 1: blocks CLOSE_CANDIDATE when LLM fabricates a file path or diff snippet', () => {
    const snap = loadSnapshot(853);
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const candidates = retrieveCandidates(snap);

    const hallucinated: LlmAnalysisProposal = {
      prIntentSummary: 'Bound micro-probe CPU time',
      isAuditOrCommentOnlyPr: false,
      proposals: [
        {
          backlogId: 'issue:789',
          proposedAction: 'CLOSE_CANDIDATE',
          confidence: 0.95,
          summary: 'Fixed micro-probe benchmark.',
          requirements: [
            {
              requirementQuote: '마이크로 프로브 시간 기준을 검증하는 재현 가능한 실행 경로를 마련한다',
              status: 'met',
              rationale: 'Updated CPU budget check',
              citations: [
                {
                  filePath: 'src/eval/hallucinated-file.ts',
                  diffSnippet: 'const fakeCpuLimit = 25;',
                  kind: 'code_change',
                },
              ],
            },
          ],
          remainingWork: [],
        },
      ],
      newFollowUps: [],
    };

    const gated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates,
      deterministicDocDrifts: [],
      proposal: hallucinated,
      gateEnabled: true,
    });

    expect(gated.verificationSummary.unverifiedCitations).toBe(1);
    expect(gated.decisions[0]!.finalAction).toBe('NEEDS_HUMAN_REVIEW');
    expect(gated.decisions[0]!.downgradedByGate).toBe(true);
    expect(gated.decisions[0]!.gateViolations.some((v) => v.rule === 'EVIDENCE_PATH_NOT_IN_DIFF')).toBe(true);
  });

  it('Rule 3: blocks CLOSE_CANDIDATE when CI status is FAILED', () => {
    const snap = loadSnapshot(853);
    snap.pr.ciChecks = [{ name: 'Dev CI Gate', conclusion: 'FAILURE' }];
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const candidates = retrieveCandidates(snap);
    const realAddedLine =
      snap.pr.diff
        .split('\n')
        .find((l) => l.startsWith('+') && !l.startsWith('+++') && l.trim().length > 12)
        ?.slice(1) ?? '';

    const validExceptCi: LlmAnalysisProposal = {
      prIntentSummary: 'Bound micro-probe CPU time',
      isAuditOrCommentOnlyPr: false,
      proposals: [
        {
          backlogId: 'issue:789',
          proposedAction: 'CLOSE_CANDIDATE',
          confidence: 0.95,
          summary: 'Uses CPU time for micro-probe bound.',
          requirements: [
            {
              requirementQuote: '마이크로 프로브 시간 기준을 검증하는 재현 가능한 실행 경로를 마련한다',
              status: 'met',
              rationale: 'Switched to process.cpuUsage',
              citations: [
                {
                  filePath: snap.pr.files[0]!.path,
                  diffSnippet: realAddedLine,
                  kind: 'test_change',
                },
              ],
            },
          ],
          remainingWork: [],
        },
      ],
      newFollowUps: [],
    };

    const gated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates,
      deterministicDocDrifts: [],
      proposal: validExceptCi,
      gateEnabled: true,
    });

    expect(gated.decisions[0]!.finalAction).toBe('NEEDS_HUMAN_REVIEW');
    expect(gated.decisions[0]!.gateViolations.some((v) => v.rule === 'CI_NOT_GREEN')).toBe(true);
  });

  it('Rule 6: deterministically injects DOC_DRIFT even when LLM returns empty proposals', () => {
    const snap = loadSnapshot(853);
    // Simulate deleting a file cited by docs/testing-policy.md or AGENTS.md
    const docWithCitedPath = snap.repoDocsAtTime.find((d) => d.citedPaths.length > 0)!;
    const deletedCited = docWithCitedPath.citedPaths[0]!;
    snap.pr.files.push({
      path: deletedCited,
      status: 'deleted',
      additions: 0,
      deletions: 50,
    });
    const diffIndex = buildDiffIndex(snap.pr.files, snap.pr.diff);
    const drifts = detectDeterministicDocDrift(snap.pr.files, diffIndex, snap.repoDocsAtTime);
    expect(drifts.length).toBeGreaterThan(0);

    const gated = applyDeterministicGate({
      snapshot: snap,
      diffIndex,
      candidates: [],
      deterministicDocDrifts: drifts,
      proposal: {
        prIntentSummary: 'Deleted file',
        isAuditOrCommentOnlyPr: false,
        proposals: [],
        newFollowUps: [],
      },
      gateEnabled: true,
    });

    const driftDecision = gated.decisions.find((d) => d.backlogId === docWithCitedPath.id);
    expect(driftDecision).toBeDefined();
    expect(driftDecision?.finalAction).toBe('DOC_DRIFT');
    expect(driftDecision?.retrievalChannel).toBe('deterministic_doc_drift');
  });
});
