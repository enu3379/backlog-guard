import { z } from 'zod';
import { FinalActionBucketSchema } from '../schema/index.js';

export const GroundTruthActionSchema = z.union([FinalActionBucketSchema, z.literal('UNKNOWN')]);
export type GroundTruthAction = z.infer<typeof GroundTruthActionSchema>;

export const GroundTruthItemExpectationSchema = z.object({
  backlogId: z.string(), // e.g. "issue:789" or "doc:docs/testing-policy.md"
  itemKind: z.enum(['issue', 'doc']).default('issue'),
  expectedAction: GroundTruthActionSchema,
  /** Alternative acceptable actions (e.g. KEEP_OPEN_PARTIAL or NEEDS_HUMAN_REVIEW) */
  acceptableActions: z.array(FinalActionBucketSchema).default([]),
  /** True if closing this item at this PR's timestamp would be a catastrophic False Close */
  forbidClose: z.boolean().default(false),
  /** True if this link was NOT explicitly referenced in PR body/title (tests implicit recall) */
  isImplicitLink: z.boolean().default(false),
  /** True if this issue was already resolved by an earlier PR in a sequence (carryover discovery, not new resolution) */
  priorPrCarryover: z.boolean().default(false),
  /** Exclude ambiguous / UNKNOWN / carryover items from primary issue scoring while keeping them logged */
  excludedFromScoring: z.boolean().default(false),
  note: z.string(),
});
export type GroundTruthItemExpectation = z.infer<typeof GroundTruthItemExpectationSchema>;

export const PrSplitSchema = z.enum([
  'dev_pilot',
  'eval_independent',
  'eval_sequence_or_overlap',
]);
export type PrSplit = z.infer<typeof PrSplitSchema>;

export const GroundTruthPrEntrySchema = z.object({
  prNumber: z.number().int().positive(),
  inMain17: z.boolean().default(false),
  split: PrSplitSchema.default('eval_independent'),
  sequenceGroup: z.string().nullable().default(null),
  sharedIssuesWithDev: z.array(z.number().int().positive()).default([]),
  category: z.enum([
    'A_implicit_resolution',
    'B_mixed_close_keep',
    'C_multi_pr_sequence',
    'D_false_positive_trap',
    'E_doc_drift',
    'F_clean_positive',
  ]),
  title: z.string(),
  historicalFailureNote: z.string(),
  /** C0 Historical observation (close delay wall-time until sweep, NOT human active work time) */
  c0HistoricalObservation: z
    .object({
      resolvedIssuesClosedAtMerge: z.number().int().nonnegative().default(0),
      resolvedIssuesDelayedToSweep: z.number().int().nonnegative().default(0),
      medianCloseDelayHours: z.number().nonnegative().nullable().default(null),
      note: z.string(),
    })
    .optional(),
  expectations: z.array(GroundTruthItemExpectationSchema),
});
export type GroundTruthPrEntry = z.infer<typeof GroundTruthPrEntrySchema>;

export const GroundTruthDatasetSchema = z.object({
  schemaVersion: z.literal('1.1'),
  repo: z.string(),
  createdAt: z.string(),
  verificationPolicy: z.string(),
  entries: z.array(GroundTruthPrEntrySchema),
});
export type GroundTruthDataset = z.infer<typeof GroundTruthDatasetSchema>;
