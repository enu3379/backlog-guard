import { z } from 'zod';

export const RequirementStatusSchema = z.enum([
  'met',
  'partially_met',
  'not_met',
  'out_of_scope',
  'uncertain',
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const ProposedActionBucketSchema = z.enum([
  'CLOSE_CANDIDATE',
  'KEEP_OPEN_PARTIAL',
  'DUPLICATE_OR_SUPERSEDED',
  'FOLLOW_UP_NEEDED',
  'DOC_DRIFT',
  'NO_ACTION',
]);
export type ProposedActionBucket = z.infer<typeof ProposedActionBucketSchema>;

export const EvidenceCitationSchema = z.object({
  filePath: z.string(),
  diffSnippet: z.string(),
  lineHint: z.number().int().positive().optional(),
  kind: z.enum(['code_change', 'test_change', 'doc_change', 'config_change']).default('code_change'),
});
export type EvidenceCitation = z.infer<typeof EvidenceCitationSchema>;

export const RequirementJudgmentSchema = z.object({
  requirementQuote: z.string(),
  status: RequirementStatusSchema,
  rationale: z.string(),
  citations: z.array(EvidenceCitationSchema).default([]),
});
export type RequirementJudgment = z.infer<typeof RequirementJudgmentSchema>;

export const ItemProposalSchema = z.object({
  backlogId: z.string(), // must match BacklogItem.id e.g. "issue:750" or "doc:docs/..."
  proposedAction: ProposedActionBucketSchema,
  confidence: z.number().min(0).max(1),
  summary: z.string(),
  requirements: z.array(RequirementJudgmentSchema).default([]),
  remainingWork: z.array(z.string()).default([]),
  duplicateOfId: z.string().optional(),
  suggestedFollowUpTitle: z.string().optional(),
  suggestedFollowUpReason: z.string().optional(),
});
export type ItemProposal = z.infer<typeof ItemProposalSchema>;

export const LlmAnalysisProposalSchema = z.object({
  prIntentSummary: z.string(),
  isAuditOrCommentOnlyPr: z.boolean().default(false),
  proposals: z.array(ItemProposalSchema),
  newFollowUps: z
    .array(
      z.object({
        title: z.string(),
        reason: z.string(),
        relatedBacklogIds: z.array(z.string()).default([]),
        citations: z.array(EvidenceCitationSchema).default([]),
      }),
    )
    .default([]),
});
export type LlmAnalysisProposal = z.infer<typeof LlmAnalysisProposalSchema>;
