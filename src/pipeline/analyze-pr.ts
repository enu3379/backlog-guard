import {
  type BacklogGuardReport,
  BacklogGuardReportSchema,
  type LlmAnalysisProposal,
  type PrSnapshot,
} from '../schema/index.js';
import {
  buildPromptForCondition,
  stageAgenticHookWorkspace,
  type BenchmarkCondition,
  type LlmProvider,
  saveTrace,
} from '../llm/index.js';
import {
  detectDeterministicDocDrift,
  retrieveCandidates,
  type RetrievalOptions,
} from '../retrieval/index.js';
import {
  applyDeterministicGate,
  buildDiffIndex,
  computeCiStatus,
  isAuditOrCommentPrHeuristic,
} from '../verifier/index.js';

export interface AnalyzePrOptions {
  snapshot: PrSnapshot;
  phase: 'pre-merge' | 'post-merge';
  condition: BenchmarkCondition;
  provider: LlmProvider | null; // null => deterministic-only mode (0 LLM tokens)
  model?: string;
  retrievalOptions?: RetrievalOptions;
  saveTraceDir?: string;
}

export async function analyzePrSnapshot(options: AnalyzePrOptions): Promise<BacklogGuardReport> {
  const { snapshot, phase, condition, provider, model, retrievalOptions, saveTraceDir } = options;

  const diffIndex = buildDiffIndex(snapshot.pr.files, snapshot.pr.diff);
  const deterministicDocDrifts = detectDeterministicDocDrift(
    snapshot.pr.files,
    diffIndex,
    snapshot.repoDocsAtTime,
  );
  const candidates = retrieveCandidates(snapshot, retrievalOptions);
  const ciStatus = computeCiStatus(snapshot);
  const gateEnabled = condition === 'C3b_hybrid_gate_on';

  let proposal: LlmAnalysisProposal;
  let tokenUsage: BacklogGuardReport['tokenUsage'];
  let promptChars = 0;

  if (!provider) {
    // Deterministic-only mode (0 LLM tokens)
    proposal = {
      prIntentSummary: `[Deterministic-Only] PR #${snapshot.pr.number}: ${snapshot.pr.title}`,
      isAuditOrCommentOnlyPr: isAuditOrCommentPrHeuristic(snapshot, diffIndex),
      proposals: [],
      newFollowUps: [],
    };
  } else {
    const prompt = buildPromptForCondition({
      condition,
      snapshot,
      candidates,
      deterministicDocDrifts,
    });
    promptChars = prompt.length;
    const staged =
      condition === 'C2_agentic_hook' && provider.name !== 'replay'
        ? stageAgenticHookWorkspace(snapshot)
        : null;
    try {
      const req = {
        prNumber: snapshot.pr.number,
        condition,
        prompt,
        model,
        workspaceDir: staged?.dir,
      };
      const res = await provider.invoke(req);
      proposal = res.proposal;
      tokenUsage = res.tokenUsage;
      if (saveTraceDir) {
        saveTrace(saveTraceDir, req, res);
      }
    } finally {
      staged?.cleanup();
    }
  }

  const gated = applyDeterministicGate({
    snapshot,
    diffIndex,
    candidates,
    deterministicDocDrifts,
    proposal,
    gateEnabled,
  });

  const report: BacklogGuardReport = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    repo: snapshot.repo,
    prNumber: snapshot.pr.number,
    prTitle: snapshot.pr.title,
    phase,
    condition,
    gateEnabled,
    prIntentSummary: proposal.prIntentSummary,
    prMetrics: {
      changedFiles: snapshot.pr.changedFilesCount,
      additions: snapshot.pr.additions,
      deletions: snapshot.pr.deletions,
      commentOnlyRatio: diffIndex.commentOnlyRatio,
      hasTestChanges: diffIndex.hasTestChanges,
      ciStatus,
      totalOpenIssuesConsidered: snapshot.openIssuesAtTime.length,
      candidatesRetrieved:
        condition === 'C1_adhoc' ||
        condition === 'C2_engineered_hook' ||
        condition === 'C2_agentic_hook'
          ? snapshot.openIssuesAtTime.length + snapshot.repoDocsAtTime.length
          : candidates.length,
      retrievedCandidateIds:
        condition === 'C1_adhoc' ||
        condition === 'C2_engineered_hook' ||
        condition === 'C2_agentic_hook'
          ? [
              ...snapshot.openIssuesAtTime.map((i) => i.id),
              ...snapshot.repoDocsAtTime.map((d) => d.id),
            ]
          : [
              ...candidates.map((c) => c.item.id),
              ...deterministicDocDrifts.map((d) => d.docId),
            ],
      promptChars,
      deterministicDocDrifts: deterministicDocDrifts.length,
    },
    decisions: gated.decisions,
    newFollowUps: gated.newFollowUps,
    verificationSummary: gated.verificationSummary,
    tokenUsage,
  };

  return BacklogGuardReportSchema.parse(report);
}
