import fs from 'node:fs';
import path from 'node:path';
import { PrSnapshotSchema, type BacklogGuardReport } from '../schema/index.js';
import type { BenchmarkCondition, LlmProvider } from '../llm/index.js';
import { analyzePrSnapshot } from './analyze-pr.js';

export interface HistoryAuditSummary {
  condition: BenchmarkCondition;
  prsAnalyzed: number;
  totals: {
    closeCandidates: number;
    keepOpenPartial: number;
    docDrifts: number;
    needsHumanReview: number;
    noAction: number;
    downgradedCloseProposals: number;
    totalCitations: number;
    verifiedCitations: number;
    unverifiedCitations: number;
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    totalTokens: number;
    estimatedCostUsd: number;
    avgLatencyMs: number;
  };
  reports: BacklogGuardReport[];
}

export async function auditHistorySnapshots(params: {
  snapshotFiles: string[];
  condition: BenchmarkCondition;
  provider: LlmProvider | null;
  model?: string;
  saveTraceDir?: string;
}): Promise<HistoryAuditSummary> {
  const { snapshotFiles, condition, provider, model, saveTraceDir } = params;
  const reports: BacklogGuardReport[] = [];

  for (const file of snapshotFiles) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
    const snapshot = PrSnapshotSchema.parse(raw);
    const report = await analyzePrSnapshot({
      snapshot,
      phase: 'post-merge',
      condition,
      provider,
      model,
      saveTraceDir,
    });
    reports.push(report);
  }

  const totals = {
    closeCandidates: 0,
    keepOpenPartial: 0,
    docDrifts: 0,
    needsHumanReview: 0,
    noAction: 0,
    downgradedCloseProposals: 0,
    totalCitations: 0,
    verifiedCitations: 0,
    unverifiedCitations: 0,
    inputTokens: 0,
    cachedInputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    avgLatencyMs: 0,
  };

  let latencySum = 0;
  for (const r of reports) {
    for (const d of r.decisions) {
      if (d.finalAction === 'CLOSE_CANDIDATE') totals.closeCandidates++;
      else if (d.finalAction === 'KEEP_OPEN_PARTIAL') totals.keepOpenPartial++;
      else if (d.finalAction === 'DOC_DRIFT') totals.docDrifts++;
      else if (d.finalAction === 'NEEDS_HUMAN_REVIEW') totals.needsHumanReview++;
      else if (d.finalAction === 'NO_ACTION') totals.noAction++;
    }
    totals.downgradedCloseProposals += r.verificationSummary.downgradedCloseProposals;
    totals.totalCitations += r.verificationSummary.totalCitations;
    totals.verifiedCitations += r.verificationSummary.verifiedCitations;
    totals.unverifiedCitations += r.verificationSummary.unverifiedCitations;
    if (r.tokenUsage) {
      totals.inputTokens += r.tokenUsage.inputTokens;
      totals.cachedInputTokens += r.tokenUsage.cachedInputTokens;
      totals.outputTokens += r.tokenUsage.outputTokens;
      totals.totalTokens += r.tokenUsage.totalTokens;
      totals.estimatedCostUsd += r.tokenUsage.estimatedCostUsd ?? 0;
      latencySum += r.tokenUsage.latencyMs;
    }
  }
  totals.estimatedCostUsd = Number(totals.estimatedCostUsd.toFixed(6));
  totals.avgLatencyMs = reports.length > 0 ? Math.round(latencySum / reports.length) : 0;

  return {
    condition,
    prsAnalyzed: reports.length,
    totals,
    reports,
  };
}
