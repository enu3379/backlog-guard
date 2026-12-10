import { z } from 'zod';

export const BacklogSourceSchema = z.enum(['github_issue', 'repo_doc']);
export type BacklogSource = z.infer<typeof BacklogSourceSchema>;

export const ChecklistItemSchema = z.object({
  text: z.string(),
  checked: z.boolean(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const BacklogItemSchema = z.object({
  id: z.string(), // e.g. "issue:750" or "doc:docs/review/11-migration-roadmap.md#stage-m1"
  source: BacklogSourceSchema,
  issueNumber: z.number().int().positive().optional(),
  docPath: z.string().optional(),
  sectionHeading: z.string().optional(),
  title: z.string(),
  state: z.enum(['OPEN', 'CLOSED', 'ACTIVE', 'DRAFT', 'SNAPSHOT']),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  labels: z.array(z.string()).default([]),
  body: z.string(),
  checklist: z.array(ChecklistItemSchema).default([]),
  citedPaths: z.array(z.string()).default([]),
  citedIssues: z.array(z.number().int().positive()).default([]),
});
export type BacklogItem = z.infer<typeof BacklogItemSchema>;

export const CiCheckSchema = z.object({
  name: z.string(),
  conclusion: z.enum(['SUCCESS', 'FAILURE', 'CANCELLED', 'SKIPPED', 'PENDING', 'UNKNOWN']),
});
export type CiCheck = z.infer<typeof CiCheckSchema>;

export const PrFileChangeSchema = z.object({
  path: z.string(),
  previousPath: z.string().optional(),
  status: z.enum(['added', 'modified', 'deleted', 'renamed']),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
});
export type PrFileChange = z.infer<typeof PrFileChangeSchema>;

export const RelatedPrSummarySchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  mergedAt: z.string().optional(),
  files: z.array(z.string()).default([]),
  mentionedIssues: z.array(z.number().int().positive()).default([]),
});
export type RelatedPrSummary = z.infer<typeof RelatedPrSummarySchema>;

export const PrSnapshotSchema = z.object({
  schemaVersion: z.literal('1.0'),
  repo: z.string(), // e.g. "enu3379/rpg"
  capturedAt: z.string(),
  pr: z.object({
    number: z.number().int().positive(),
    title: z.string(),
    body: z.string(),
    state: z.enum(['OPEN', 'MERGED', 'CLOSED']),
    baseRefName: z.string(),
    headRefName: z.string(),
    baseSha: z.string(),
    headSha: z.string(),
    mergeCommitSha: z.string().optional(),
    createdAt: z.string(),
    mergedAt: z.string().optional(),
    additions: z.number().int().nonnegative(),
    deletions: z.number().int().nonnegative(),
    changedFilesCount: z.number().int().nonnegative(),
    files: z.array(PrFileChangeSchema),
    diff: z.string(),
    ciChecks: z.array(CiCheckSchema).default([]),
    explicitIssueRefs: z.array(z.number().int().positive()).default([]),
    closingKeywordRefs: z.array(z.number().int().positive()).default([]),
  }),
  /** Open issues at the exact point in time just before/at this PR's merge */
  openIssuesAtTime: z.array(BacklogItemSchema),
  /** Markdown backlog/design/ops docs at this PR's base/head snapshot */
  repoDocsAtTime: z.array(BacklogItemSchema),
  /** Recent PRs merged before this PR (for overlap & multi-PR sequence awareness) */
  recentMergedPrs: z.array(RelatedPrSummarySchema).default([]),
});
export type PrSnapshot = z.infer<typeof PrSnapshotSchema>;
