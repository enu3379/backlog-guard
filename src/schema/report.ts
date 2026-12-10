import { z } from 'zod';
import {
  EvidenceCitationSchema,
  ProposedActionBucketSchema,
  RequirementJudgmentSchema,
} from './proposal.js';

export const FinalActionBucketSchema = z.enum([
  'CLOSE_CANDIDATE',
  'KEEP_OPEN_PARTIAL',
  'DUPLICATE_OR_SUPERSEDED',
  'FOLLOW_UP_NEEDED',
  'DOC_DRIFT',
  'NEEDS_HUMAN_REVIEW',
  'NO_ACTION',
]);
export type FinalActionBucket = z.infer<typeof FinalActionBucketSchema>;

export const GateViolationCodeSchema = z.enum([
  'EVIDENCE_PATH_NOT_IN_DIFF',
  'EVIDENCE_SNIPPET_NOT_IN_DIFF',
  'REQUIREMENT_QUOTE_NOT_IN_SOURCE',
  'CI_NOT_GREEN',
  'NO_TEST_EVIDENCE_FOR_BUGFIX',
  'UNMET_OR_UNCERTAIN_REQUIREMENT',
  'UNVERIFIED_CITATION_BLOCKS_CLOSE',
  'NO_REQUIREMENTS_EXTRACTED_FOR_CLOSE',
  'AUDIT_OR_COMMENT_ONLY_PR',
  'ISSUE_CREATED_CONCURRENT_WITH_PR',
  'UNKNOWN_BACKLOG_ID',
]);
export type GateViolationCode = z.infer<typeof GateViolationCodeSchema>;

export const GateCheckRecordSchema = z.object({
  rule: GateViolationCodeSchema,
  severity: z.enum(['block_close', 'warn']),
  detail: z.string(),
});
export type GateCheckRecord = z.infer<typeof GateCheckRecordSchema>;

export const VerifiedCitationSchema = EvidenceCitationSchema.extend({
  verified: z.boolean(),
  verificationNote: z.string(),
});
export type VerifiedCitation = z.infer<typeof VerifiedCitationSchema>;

export const VerifiedRequirementSchema = RequirementJudgmentSchema.extend({
  quoteVerified: z.boolean(),
  citations: z.array(VerifiedCitationSchema),
});
export type VerifiedRequirement = z.infer<typeof VerifiedRequirementSchema>;

export const VerifiedItemDecisionSchema = z.object({
  backlogId: z.string(),
  source: z.enum(['github_issue', 'repo_doc']),
  issueNumber: z.number().int().positive().optional(),
  docPath: z.string().optional(),
  title: z.string(),
  retrievalChannel: z.enum(['explicit_ref', 'implicit_retrieval', 'deterministic_doc_drift']),
  proposedAction: ProposedActionBucketSchema,
  finalAction: FinalActionBucketSchema,
  downgradedByGate: z.boolean(),
  gateViolations: z.array(GateCheckRecordSchema),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
  requirements: z.array(VerifiedRequirementSchema),
  remainingWork: z.array(z.string()),
  duplicateOfId: z.string().optional(),
  suggestedCommands: z.array(z.string()).default([]),
});
export type VerifiedItemDecision = z.infer<typeof VerifiedItemDecisionSchema>;

export const TokenUsageSchema = z.object({
  inputTokens: z.number().int().nonnegative(),
  uncachedInputTokens: z.number().int().nonnegative().default(0),
  cachedInputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  toolCalls: z.number().int().nonnegative().default(0),
  turns: z.number().int().nonnegative().default(1),
  estimatedCostUsd: z.number().nonnegative().optional(),
  latencyMs: z.number().nonnegative(),
  provider: z.string(),
  model: z.string(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const BacklogGuardReportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  generatedAt: z.string(),
  repo: z.string(),
  prNumber: z.number().int().positive(),
  prTitle: z.string(),
  phase: z.enum(['pre-merge', 'post-merge']),
  condition: z.enum([
    'C1_adhoc',
    'C2_engineered_hook',
    'C2_agentic_hook',
    'C3a_hybrid_gate_off',
    'C3b_hybrid_gate_on',
  ]),
  gateEnabled: z.boolean(),
  prIntentSummary: z.string(),
  prMetrics: z.object({
    changedFiles: z.number().int().nonnegative(),
    additions: z.number().int().nonnegative(),
    deletions: z.number().int().nonnegative(),
    commentOnlyRatio: z.number().min(0).max(1),
    hasTestChanges: z.boolean(),
    ciStatus: z.enum(['GREEN', 'FAILED', 'PENDING', 'UNKNOWN']),
    totalOpenIssuesConsidered: z.number().int().nonnegative(),
    candidatesRetrieved: z.number().int().nonnegative(),
    retrievedCandidateIds: z.array(z.string()).default([]),
    promptChars: z.number().int().nonnegative().default(0),
    deterministicDocDrifts: z.number().int().nonnegative(),
  }),
  decisions: z.array(VerifiedItemDecisionSchema),
  newFollowUps: z.array(
    z.object({
      title: z.string(),
      reason: z.string(),
      relatedBacklogIds: z.array(z.string()),
      citations: z.array(VerifiedCitationSchema),
    }),
  ),
  verificationSummary: z.object({
    totalCitations: z.number().int().nonnegative(),
    verifiedCitations: z.number().int().nonnegative(),
    unverifiedCitations: z.number().int().nonnegative(),
    totalRequirements: z.number().int().nonnegative(),
    verifiedQuotes: z.number().int().nonnegative(),
    downgradedCloseProposals: z.number().int().nonnegative(),
  }),
  tokenUsage: TokenUsageSchema.optional(),
});
export type BacklogGuardReport = z.infer<typeof BacklogGuardReportSchema>;
