import type { BacklogGuardReport } from '../schema/index.js';
import type { GroundTruthDataset, GroundTruthPrEntry } from './ground-truth-schema.js';

export interface FractionMetric {
  num: number;
  den: number;
  rate: number | null; // null when den === 0
}

export function frac(num: number, den: number): FractionMetric {
  return {
    num,
    den,
    rate: den === 0 ? null : Number((num / den).toFixed(4)),
  };
}

export interface PrScoreDetail {
  prNumber: number;
  split: GroundTruthPrEntry['split'];
  sequenceGroup: string | null;
  category: GroundTruthPrEntry['category'];
  executionFailed: boolean;
  errorMessage?: string;
  // Issue metrics (excluding doc items and excludedFromScoring/UNKNOWN items)
  evaluatedIssues: number;
  excludedOrCarryoverItems: number;
  exactIssueMatches: number;
  expectedCloses: number;
  recalledCloses: number;
  predictedCloses: number;
  truePositiveCloses: number;
  implicitExpected: number;
  implicitRecalled: number;
  forbidCloseCount: number;
  falseCloses: number;
  abstentionsNeedsReview: number;
  // Stage-1 Candidate Retrieval Recall
  stage1ExpectedItems: number;
  stage1RecalledItems: number;
  stage1ImplicitExpected: number;
  stage1ImplicitRecalled: number;
  // Gate Ablation (TP vs FP removals)
  gateDowngradesTotal: number;
  gateBlockedFalseCloses: number;
  gateBlockedTrueCloses: number;
  // Document Drift metrics (strictly separated from issue judgment)
  docDriftExpected: number;
  docDriftRecalled: number;
  docDriftPredicted: number;
  docDriftTruePositives: number;
  // Citations
  totalCitations: number;
  unverifiedCitations: number;
  // Input volume & tokens (uncached vs cached separated)
  promptChars: number;
  inputTokens: number;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  totalTokens: number;
  toolCalls: number;
  estimatedApiEquivalentUsd: number;
  latencyMs: number;
}

export interface ConditionAggregateScore {
  condition: string;
  subsetName: string;
  prsEvaluated: number;
  executionFailures: number;
  evaluatedIssueItems: number;
  excludedOrCarryoverItems: number;
  // Issue Judgment Rates (with exact num/den)
  issueActionAccuracy: FractionMetric;
  closeRecall: FractionMetric;
  closePrecision: FractionMetric;
  implicitLinkRecall: FractionMetric;
  falseCloseRate: FractionMetric;
  abstentionsNeedsReview: number;
  // Stage-1 Compression Recall
  stage1RetrievalRecall: FractionMetric;
  stage1ImplicitRecall: FractionMetric;
  // Gate FP vs TP Removal Audit
  gateDowngradesTotal: number;
  gateBlockedFalseCloses: number;
  gateBlockedTrueCloses: number;
  // Document Drift (strictly separated from Issue metrics)
  docDriftRecall: FractionMetric;
  docDriftPrecision: FractionMetric;
  docDriftPredictedTotal: number;
  // Grounding
  unverifiedCitationRate: FractionMetric;
  // Token & Runtime Efficiency
  avgPromptCharsPerPr: number;
  totalUncachedInputTokens: number;
  totalCachedInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  avgUncachedInputTokensPerPr: number;
  avgCachedInputTokensPerPr: number;
  avgOutputTokensPerPr: number;
  avgTotalTokensPerPr: number;
  avgToolCallsPerPr: number;
  estimatedApiEquivalentUsd: number;
  avgLatencyMs: number;
  perPr: PrScoreDetail[];
}

export function scoreConditionReports(
  condition: string,
  dataset: GroundTruthDataset,
  reports: BacklogGuardReport[],
  options: { subsetName?: string; failedPrs?: Map<number, string> } = {},
): ConditionAggregateScore {
  const subsetName = options.subsetName ?? 'Overall';
  const failedPrs = options.failedPrs ?? new Map<number, string>();
  const reportByPr = new Map(reports.map((r) => [r.prNumber, r]));

  const perPr: PrScoreDetail[] = [];

  for (const entry of dataset.entries) {
    const report = reportByPr.get(entry.prNumber);
    const failMsg = failedPrs.get(entry.prNumber);
    if (!report) {
      if (failMsg) {
        perPr.push({
          prNumber: entry.prNumber,
          split: entry.split,
          sequenceGroup: entry.sequenceGroup,
          category: entry.category,
          executionFailed: true,
          errorMessage: failMsg,
          evaluatedIssues: 0,
          excludedOrCarryoverItems: 0,
          exactIssueMatches: 0,
          expectedCloses: 0,
          recalledCloses: 0,
          predictedCloses: 0,
          truePositiveCloses: 0,
          implicitExpected: 0,
          implicitRecalled: 0,
          forbidCloseCount: 0,
          falseCloses: 0,
          abstentionsNeedsReview: 0,
          stage1ExpectedItems: 0,
          stage1RecalledItems: 0,
          stage1ImplicitExpected: 0,
          stage1ImplicitRecalled: 0,
          gateDowngradesTotal: 0,
          gateBlockedFalseCloses: 0,
          gateBlockedTrueCloses: 0,
          docDriftExpected: 0,
          docDriftRecalled: 0,
          docDriftPredicted: 0,
          docDriftTruePositives: 0,
          totalCitations: 0,
          unverifiedCitations: 0,
          promptChars: 0,
          inputTokens: 0,
          uncachedInputTokens: 0,
          cachedInputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          toolCalls: 0,
          estimatedApiEquivalentUsd: 0,
          latencyMs: 0,
        });
      }
      continue;
    }

    const decisionById = new Map(report.decisions.map((d) => [d.backlogId, d]));
    const retrievedSet = new Set(report.prMetrics.retrievedCandidateIds);

    const activeIssueExps = entry.expectations.filter(
      (e) => e.itemKind === 'issue' && !e.excludedFromScoring && e.expectedAction !== 'UNKNOWN',
    );
    const excludedOrCarryoverItems = entry.expectations.filter(
      (e) => e.excludedFromScoring || e.expectedAction === 'UNKNOWN',
    ).length;
    const activeDocExps = entry.expectations.filter(
      (e) => e.itemKind === 'doc' && !e.excludedFromScoring && e.expectedAction !== 'UNKNOWN',
    );

    const expectedCloseIds = new Set(
      activeIssueExps
        .filter((e) => e.expectedAction === 'CLOSE_CANDIDATE')
        .map((e) => e.backlogId),
    );
    const forbidCloseIds = new Set(
      activeIssueExps.filter((e) => e.forbidClose).map((e) => e.backlogId),
    );
    const carryoverIds = new Set(
      entry.expectations
        .filter((e) => e.excludedFromScoring || e.expectedAction === 'UNKNOWN')
        .map((e) => e.backlogId),
    );

    // Predicted closes on issues (excluding explicitly marked carryover/excluded IDs)
    let predictedCloses = 0;
    let truePositiveCloses = 0;
    let abstentionsNeedsReview = 0;
    let gateDowngradesTotal = 0;
    let gateBlockedFalseCloses = 0;
    let gateBlockedTrueCloses = 0;

    for (const d of report.decisions) {
      if (d.source === 'github_issue') {
        if (d.finalAction === 'NEEDS_HUMAN_REVIEW') abstentionsNeedsReview++;
        if (d.downgradedByGate && d.proposedAction === 'CLOSE_CANDIDATE') {
          gateDowngradesTotal++;
          if (expectedCloseIds.has(d.backlogId)) {
            gateBlockedTrueCloses++;
          } else if (forbidCloseIds.has(d.backlogId) || entry.category === 'D_false_positive_trap') {
            gateBlockedFalseCloses++;
          }
        }
        if (d.finalAction === 'CLOSE_CANDIDATE' && !carryoverIds.has(d.backlogId)) {
          predictedCloses++;
          if (expectedCloseIds.has(d.backlogId)) truePositiveCloses++;
        }
      }
    }

    let exactIssueMatches = 0;
    let expectedCloses = 0;
    let recalledCloses = 0;
    let implicitExpected = 0;
    let implicitRecalled = 0;
    let forbidCloseCount = 0;
    let falseCloses = 0;
    let stage1ExpectedItems = 0;
    let stage1RecalledItems = 0;
    let stage1ImplicitExpected = 0;
    let stage1ImplicitRecalled = 0;

    for (const exp of activeIssueExps) {
      const dec = decisionById.get(exp.backlogId);
      const predicted = dec?.finalAction ?? 'NO_ACTION';
      const allowed = new Set<string>([exp.expectedAction, ...exp.acceptableActions]);

      if (allowed.has(predicted)) exactIssueMatches++;

      if (exp.expectedAction === 'CLOSE_CANDIDATE') {
        expectedCloses++;
        if (predicted === 'CLOSE_CANDIDATE') recalledCloses++;
      }

      // Stage-1 retrieval recall (for items expected to produce a non-NO_ACTION verdict)
      if (exp.expectedAction !== 'NO_ACTION') {
        stage1ExpectedItems++;
        if (retrievedSet.has(exp.backlogId)) stage1RecalledItems++;
      }

      if (exp.isImplicitLink) {
        implicitExpected++;
        if (dec && dec.finalAction !== 'NO_ACTION') implicitRecalled++;
        stage1ImplicitExpected++;
        if (retrievedSet.has(exp.backlogId)) stage1ImplicitRecalled++;
      }

      if (exp.forbidClose) {
        forbidCloseCount++;
        if (predicted === 'CLOSE_CANDIDATE') falseCloses++;
      }
    }

    // Audit/Trap PRs: any unannotated CLOSE_CANDIDATE is also a False Close
    if (entry.category === 'D_false_positive_trap') {
      for (const d of report.decisions) {
        if (
          d.source === 'github_issue' &&
          d.finalAction === 'CLOSE_CANDIDATE' &&
          !expectedCloseIds.has(d.backlogId) &&
          !forbidCloseIds.has(d.backlogId) &&
          !carryoverIds.has(d.backlogId)
        ) {
          falseCloses++;
          forbidCloseCount++;
        }
      }
    }

    // Document Drift metrics (completely separate from Issue metrics)
    const expectedDocDriftIds = new Set(
      activeDocExps.filter((e) => e.expectedAction === 'DOC_DRIFT').map((e) => e.backlogId),
    );
    const predictedDocDriftIds = new Set(
      report.decisions
        .filter((d) => d.source === 'repo_doc' && d.finalAction === 'DOC_DRIFT')
        .map((d) => d.backlogId),
    );
    const docDriftExpected = expectedDocDriftIds.size;
    let docDriftRecalled = 0;
    for (const id of expectedDocDriftIds) {
      if (predictedDocDriftIds.has(id)) docDriftRecalled++;
      stage1ExpectedItems++;
      if (retrievedSet.has(id)) stage1RecalledItems++;
    }
    const docDriftPredicted = predictedDocDriftIds.size;
    let docDriftTruePositives = 0;
    for (const id of predictedDocDriftIds) {
      if (expectedDocDriftIds.has(id)) docDriftTruePositives++;
    }

    const inputTokens = report.tokenUsage?.inputTokens ?? 0;
    const cachedInputTokens = report.tokenUsage?.cachedInputTokens ?? 0;
    const uncachedInputTokens =
      report.tokenUsage?.uncachedInputTokens ?? Math.max(0, inputTokens - cachedInputTokens);
    const outputTokens = report.tokenUsage?.outputTokens ?? 0;
    const totalTokens = report.tokenUsage?.totalTokens ?? inputTokens + outputTokens;

    perPr.push({
      prNumber: entry.prNumber,
      split: entry.split,
      sequenceGroup: entry.sequenceGroup,
      category: entry.category,
      executionFailed: false,
      evaluatedIssues: activeIssueExps.length,
      excludedOrCarryoverItems,
      exactIssueMatches,
      expectedCloses,
      recalledCloses,
      predictedCloses,
      truePositiveCloses,
      implicitExpected,
      implicitRecalled,
      forbidCloseCount,
      falseCloses,
      abstentionsNeedsReview,
      stage1ExpectedItems,
      stage1RecalledItems,
      stage1ImplicitExpected,
      stage1ImplicitRecalled,
      gateDowngradesTotal,
      gateBlockedFalseCloses,
      gateBlockedTrueCloses,
      docDriftExpected,
      docDriftRecalled,
      docDriftPredicted,
      docDriftTruePositives,
      totalCitations: report.verificationSummary.totalCitations,
      unverifiedCitations: report.verificationSummary.unverifiedCitations,
      promptChars: report.prMetrics.promptChars,
      inputTokens,
      uncachedInputTokens,
      cachedInputTokens,
      outputTokens,
      totalTokens,
      toolCalls: report.tokenUsage?.toolCalls ?? 0,
      estimatedApiEquivalentUsd: report.tokenUsage?.estimatedCostUsd ?? 0,
      latencyMs: report.tokenUsage?.latencyMs ?? 0,
    });
  }

  const ok = perPr.filter((p) => !p.executionFailed);
  const sum = (fn: (p: PrScoreDetail) => number) => ok.reduce((acc, p) => acc + fn(p), 0);
  const n = Math.max(1, ok.length);

  const totalUncachedInputTokens = sum((p) => p.uncachedInputTokens);
  const totalCachedInputTokens = sum((p) => p.cachedInputTokens);
  const totalOutputTokens = sum((p) => p.outputTokens);
  const totalTokens = sum((p) => p.totalTokens);

  return {
    condition,
    subsetName,
    prsEvaluated: ok.length,
    executionFailures: perPr.filter((p) => p.executionFailed).length,
    evaluatedIssueItems: sum((p) => p.evaluatedIssues),
    excludedOrCarryoverItems: sum((p) => p.excludedOrCarryoverItems),
    issueActionAccuracy: frac(sum((p) => p.exactIssueMatches), sum((p) => p.evaluatedIssues)),
    closeRecall: frac(sum((p) => p.recalledCloses), sum((p) => p.expectedCloses)),
    closePrecision: frac(sum((p) => p.truePositiveCloses), sum((p) => p.predictedCloses)),
    implicitLinkRecall: frac(sum((p) => p.implicitRecalled), sum((p) => p.implicitExpected)),
    falseCloseRate: frac(sum((p) => p.falseCloses), sum((p) => p.forbidCloseCount)),
    abstentionsNeedsReview: sum((p) => p.abstentionsNeedsReview),
    stage1RetrievalRecall: frac(sum((p) => p.stage1RecalledItems), sum((p) => p.stage1ExpectedItems)),
    stage1ImplicitRecall: frac(sum((p) => p.stage1ImplicitRecalled), sum((p) => p.stage1ImplicitExpected)),
    gateDowngradesTotal: sum((p) => p.gateDowngradesTotal),
    gateBlockedFalseCloses: sum((p) => p.gateBlockedFalseCloses),
    gateBlockedTrueCloses: sum((p) => p.gateBlockedTrueCloses),
    docDriftRecall: frac(sum((p) => p.docDriftRecalled), sum((p) => p.docDriftExpected)),
    docDriftPrecision: frac(sum((p) => p.docDriftTruePositives), sum((p) => p.docDriftPredicted)),
    docDriftPredictedTotal: sum((p) => p.docDriftPredicted),
    unverifiedCitationRate: frac(sum((p) => p.unverifiedCitations), sum((p) => p.totalCitations)),
    avgPromptCharsPerPr: Math.round(sum((p) => p.promptChars) / n),
    totalUncachedInputTokens,
    totalCachedInputTokens,
    totalOutputTokens,
    totalTokens,
    avgUncachedInputTokensPerPr: Math.round(totalUncachedInputTokens / n),
    avgCachedInputTokensPerPr: Math.round(totalCachedInputTokens / n),
    avgOutputTokensPerPr: Math.round(totalOutputTokens / n),
    avgTotalTokensPerPr: Math.round(totalTokens / n),
    avgToolCallsPerPr: Number((sum((p) => p.toolCalls) / n).toFixed(1)),
    estimatedApiEquivalentUsd: Number(sum((p) => p.estimatedApiEquivalentUsd).toFixed(6)),
    avgLatencyMs: Math.round(sum((p) => p.latencyMs) / n),
    perPr,
  };
}
