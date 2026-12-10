import type {
  BacklogItem,
  FinalActionBucket,
  GateCheckRecord,
  LlmAnalysisProposal,
  PrSnapshot,
  VerifiedCitation,
  VerifiedItemDecision,
  VerifiedRequirement,
} from '../schema/index.js';
import type { DeterministicDocDriftFinding } from '../retrieval/doc-drift.js';
import type { RankedCandidate } from '../retrieval/candidate-ranker.js';
import { type DiffIndex, verifyCitationAgainstDiff } from './diff-index.js';

function normalizeForQuoteMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~#>[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Verify whether LLM's extracted requirement quote actually appears in the issue/doc text */
export function verifyQuoteInSource(quote: string, item: BacklogItem): boolean {
  const sourceNorm = normalizeForQuoteMatch(`${item.title}\n${item.body}`);
  const quoteNorm = normalizeForQuoteMatch(quote);
  if (!quoteNorm || quoteNorm.length < 4) return false;
  if (sourceNorm.includes(quoteNorm)) return true;

  // Token overlap fallback (>= 65% of meaningful tokens in quote must appear in source)
  const quoteTokens = quoteNorm
    .split(' ')
    .filter((t) => t.length >= 2);
  if (quoteTokens.length === 0) return false;
  const matched = quoteTokens.filter((t) => sourceNorm.includes(t)).length;
  return matched / quoteTokens.length >= 0.65;
}

export function computeCiStatus(
  snapshot: PrSnapshot,
): 'GREEN' | 'FAILED' | 'PENDING' | 'UNKNOWN' {
  const checks = snapshot.pr.ciChecks;
  if (checks.length === 0) return 'UNKNOWN';
  if (checks.some((c) => c.conclusion === 'FAILURE' || c.conclusion === 'CANCELLED')) {
    return 'FAILED';
  }
  if (checks.some((c) => c.conclusion === 'PENDING')) {
    return 'PENDING';
  }
  if (checks.some((c) => c.conclusion === 'SUCCESS')) {
    return 'GREEN';
  }
  return 'UNKNOWN';
}

export function isAuditOrCommentPrHeuristic(snapshot: PrSnapshot, diffIndex: DiffIndex): boolean {
  const titleLower = snapshot.pr.title.toLowerCase();
  const titleLooksLikeAudit =
    /\bcomment audit\b|\breview production comments\b|\bcomment limits?\b|\blint:\s*debt\b/.test(
      titleLower,
    );
  const massiveUnfocusedRefs = snapshot.pr.explicitIssueRefs.length >= 20;
  const commentHeavyDiff = diffIndex.commentOnlyRatio >= 0.72 && snapshot.pr.changedFilesCount >= 15;
  return titleLooksLikeAudit || massiveUnfocusedRefs || commentHeavyDiff;
}

function isIssueConcurrentWithPr(item: BacklogItem, snapshot: PrSnapshot): boolean {
  if (item.source !== 'github_issue' || !item.createdAt) return false;
  const issueCreated = new Date(item.createdAt).getTime();
  const prCreated = new Date(snapshot.pr.createdAt).getTime();
  const prMerged = snapshot.pr.mergedAt ? new Date(snapshot.pr.mergedAt).getTime() : prCreated;
  // Issue opened during PR's lifetime (between PR open and +15m after PR merge) — typical of audit PRs spawning follow-up issues!
  return issueCreated >= prCreated - 10 * 60 * 1000 && issueCreated <= prMerged + 15 * 60 * 1000;
}

function buildSuggestedCommands(
  repo: string,
  decision: Pick<
    VerifiedItemDecision,
    'source' | 'issueNumber' | 'docPath' | 'finalAction' | 'remainingWork' | 'summary'
  >,
  prNumber: number,
): string[] {
  if (decision.source === 'github_issue' && decision.issueNumber) {
    const n = decision.issueNumber;
    if (decision.finalAction === 'CLOSE_CANDIDATE') {
      const msg = `Resolved by PR #${prNumber}: ${decision.summary}`.replace(/"/g, "'").slice(0, 220);
      return [`gh issue close ${n} --repo ${repo} --comment "${msg}"`];
    }
    if (decision.finalAction === 'KEEP_OPEN_PARTIAL') {
      const rem = decision.remainingWork.slice(0, 2).join('; ').replace(/"/g, "'").slice(0, 180);
      return [
        `gh issue comment ${n} --repo ${repo} --body "PR #${prNumber} partially addressed this issue. Remaining: ${rem || 'see report'}"`,
      ];
    }
    if (decision.finalAction === 'DUPLICATE_OR_SUPERSEDED') {
      return [
        `gh issue close ${n} --repo ${repo} --reason "not planned" --comment "Superseded/duplicated (detected via PR #${prNumber})"`,
      ];
    }
  }
  if (decision.source === 'repo_doc' && decision.docPath && decision.finalAction === 'DOC_DRIFT') {
    return [`# Review and update stale references in ${decision.docPath}`];
  }
  return [];
}

export interface GateRunResult {
  decisions: VerifiedItemDecision[];
  newFollowUps: Array<{
    title: string;
    reason: string;
    relatedBacklogIds: string[];
    citations: VerifiedCitation[];
  }>;
  verificationSummary: {
    totalCitations: number;
    verifiedCitations: number;
    unverifiedCitations: number;
    totalRequirements: number;
    verifiedQuotes: number;
    downgradedCloseProposals: number;
  };
}

export function applyDeterministicGate(params: {
  snapshot: PrSnapshot;
  diffIndex: DiffIndex;
  candidates: RankedCandidate[];
  deterministicDocDrifts: DeterministicDocDriftFinding[];
  proposal: LlmAnalysisProposal;
  gateEnabled: boolean;
}): GateRunResult {
  const { snapshot, diffIndex, candidates, deterministicDocDrifts, proposal, gateEnabled } = params;

  const itemById = new Map<string, BacklogItem>();
  for (const item of [...snapshot.openIssuesAtTime, ...snapshot.repoDocsAtTime]) {
    itemById.set(item.id, item);
  }
  const channelById = new Map<string, 'explicit_ref' | 'implicit_retrieval'>();
  for (const c of candidates) {
    channelById.set(c.item.id, c.channel);
  }

  const ciStatus = computeCiStatus(snapshot);
  const prIsAuditOrComment =
    proposal.isAuditOrCommentOnlyPr || isAuditOrCommentPrHeuristic(snapshot, diffIndex);

  let totalCitations = 0;
  let verifiedCitations = 0;
  let unverifiedCitations = 0;
  let totalRequirements = 0;
  let verifiedQuotes = 0;
  let downgradedCloseProposals = 0;

  const decisions: VerifiedItemDecision[] = [];
  const handledIds = new Set<string>();

  for (const itemProp of proposal.proposals) {
    const item = itemById.get(itemProp.backlogId);
    if (!item) {
      // Unknown / hallucinated backlog ID — drop or record as unverified
      continue;
    }
    handledIds.add(item.id);

    const violations: GateCheckRecord[] = [];
    const verifiedReqs: VerifiedRequirement[] = [];
    let itemUnverifiedCitations = 0;
    let itemVerifiedCitations = 0;

    for (const req of itemProp.requirements) {
      totalRequirements++;
      const quoteOk = verifyQuoteInSource(req.requirementQuote, item);
      if (quoteOk) verifiedQuotes++;
      else {
        violations.push({
          rule: 'REQUIREMENT_QUOTE_NOT_IN_SOURCE',
          severity: 'warn',
          detail: `Requirement quote not grounded in ${item.id}: "${req.requirementQuote.slice(0, 80)}"`,
        });
      }

      const vCites: VerifiedCitation[] = [];
      for (const cite of req.citations) {
        totalCitations++;
        const check = verifyCitationAgainstDiff(diffIndex, cite.filePath, cite.diffSnippet);
        if (check.verified) {
          verifiedCitations++;
          itemVerifiedCitations++;
        } else {
          unverifiedCitations++;
          itemUnverifiedCitations++;
          violations.push({
            rule: check.code ?? 'EVIDENCE_SNIPPET_NOT_IN_DIFF',
            severity: 'block_close',
            detail: check.reason,
          });
        }
        vCites.push({
          ...cite,
          verified: check.verified,
          verificationNote: check.reason,
        });
      }

      verifiedReqs.push({
        ...req,
        quoteVerified: quoteOk,
        citations: vCites,
      });
    }

    // Rule 3: CI & test evidence checks
    if (ciStatus === 'FAILED' || ciStatus === 'PENDING') {
      violations.push({
        rule: 'CI_NOT_GREEN',
        severity: 'block_close',
        detail: `PR CI status is ${ciStatus}; cannot propose closing issues until CI is green.`,
      });
    }
    const isBugIssue =
      item.labels.some((l) => /bug/i.test(l)) || /\[bug\]/i.test(item.title);
    if (isBugIssue && !diffIndex.hasTestChanges && itemProp.proposedAction === 'CLOSE_CANDIDATE') {
      violations.push({
        rule: 'NO_TEST_EVIDENCE_FOR_BUGFIX',
        severity: 'warn',
        detail: `Bug issue ${item.id} proposed for close without any test file changes in PR.`,
      });
    }

    // Rule 4: Strict Completeness Gate (NO_UNMET_FOR_CLOSE)
    const hasUnmetReq = verifiedReqs.some(
      (r) => r.status === 'not_met' || r.status === 'partially_met' || r.status === 'uncertain',
    );
    const hasRemainingText = itemProp.remainingWork.length > 0;
    const hasUncheckedChecklistWithPartial =
      item.checklist.length >= 2 && verifiedReqs.filter((r) => r.status === 'met').length < item.checklist.length;

    if (itemProp.proposedAction === 'CLOSE_CANDIDATE') {
      if (verifiedReqs.length === 0 || itemVerifiedCitations === 0) {
        violations.push({
          rule: 'NO_REQUIREMENTS_EXTRACTED_FOR_CLOSE',
          severity: 'block_close',
          detail: `Close proposal for ${item.id} lacks verified requirement/diff citations.`,
        });
      }
      if (hasUnmetReq || hasRemainingText || hasUncheckedChecklistWithPartial) {
        violations.push({
          rule: 'UNMET_OR_UNCERTAIN_REQUIREMENT',
          severity: 'block_close',
          detail: `Unmet, partial, or uncertain requirements remain on ${item.id}; closing is blocked.`,
        });
      }
      if (itemUnverifiedCitations > 0) {
        violations.push({
          rule: 'UNVERIFIED_CITATION_BLOCKS_CLOSE',
          severity: 'block_close',
          detail: `${itemUnverifiedCitations} citation(s) failed diff verification for ${item.id}.`,
        });
      }
    }

    // Rule 5: Audit / Comment-only PR Guard & Concurrent Issue Creation Guard
    if (prIsAuditOrComment && itemProp.proposedAction === 'CLOSE_CANDIDATE') {
      violations.push({
        rule: 'AUDIT_OR_COMMENT_ONLY_PR',
        severity: 'block_close',
        detail: `PR #${snapshot.pr.number} is flagged as an audit/comment-cleanup PR (commentRatio=${diffIndex.commentOnlyRatio}, refs=${snapshot.pr.explicitIssueRefs.length}); auto-close proposals blocked.`,
      });
    }
    if (
      isIssueConcurrentWithPr(item, snapshot) &&
      itemProp.proposedAction === 'CLOSE_CANDIDATE' &&
      !snapshot.pr.closingKeywordRefs.includes(item.issueNumber ?? -1)
    ) {
      violations.push({
        rule: 'ISSUE_CREATED_CONCURRENT_WITH_PR',
        severity: 'block_close',
        detail: `Issue #${item.issueNumber} was created concurrently with PR #${snapshot.pr.number} (likely spawned as a follow-up/audit issue, not resolved by it).`,
      });
    }

    // Determine Final Action
    let finalAction: FinalActionBucket = itemProp.proposedAction;
    let downgradedByGate = false;

    if (gateEnabled && itemProp.proposedAction === 'CLOSE_CANDIDATE') {
      const blocking = violations.filter((v) => v.severity === 'block_close');
      if (blocking.length > 0) {
        downgradedByGate = true;
        downgradedCloseProposals++;
        const isAuditBlock = blocking.some(
          (b) => b.rule === 'AUDIT_OR_COMMENT_ONLY_PR' || b.rule === 'ISSUE_CREATED_CONCURRENT_WITH_PR',
        );
        const isPartialBlock = blocking.some((b) => b.rule === 'UNMET_OR_UNCERTAIN_REQUIREMENT');
        if (isAuditBlock) {
          finalAction = 'NO_ACTION';
        } else if (isPartialBlock) {
          finalAction = 'KEEP_OPEN_PARTIAL';
        } else {
          finalAction = 'NEEDS_HUMAN_REVIEW';
        }
      }
    }

    const baseDecision = {
      backlogId: item.id,
      source: item.source,
      issueNumber: item.issueNumber,
      docPath: item.docPath,
      title: item.title,
      retrievalChannel: channelById.get(item.id) ?? 'implicit_retrieval',
      proposedAction: itemProp.proposedAction,
      finalAction,
      downgradedByGate,
      gateViolations: violations,
      confidence: itemProp.confidence,
      summary: itemProp.summary,
      requirements: verifiedReqs,
      remainingWork: itemProp.remainingWork,
      duplicateOfId: itemProp.duplicateOfId,
    };

    decisions.push({
      ...baseDecision,
      suggestedCommands: buildSuggestedCommands(snapshot.repo, baseDecision, snapshot.pr.number),
    });
  }

  // Rule 6: Inject 0-token Deterministic Doc Path Drift findings (even if LLM missed them!)
  if (gateEnabled) {
    for (const drift of deterministicDocDrifts) {
      if (handledIds.has(drift.docId)) {
        // Ensure existing decision reflects DOC_DRIFT if LLM said NO_ACTION
        const existing = decisions.find((d) => d.backlogId === drift.docId);
        if (existing && existing.finalAction === 'NO_ACTION') {
          existing.finalAction = 'DOC_DRIFT';
          existing.summary = `${drift.summary} | ${existing.summary}`;
          existing.suggestedCommands = buildSuggestedCommands(
            snapshot.repo,
            existing,
            snapshot.pr.number,
          );
        }
        continue;
      }
      const docDecision: VerifiedItemDecision = {
        backlogId: drift.docId,
        source: 'repo_doc',
        docPath: drift.docPath,
        title: drift.docTitle,
        retrievalChannel: 'deterministic_doc_drift',
        proposedAction: 'DOC_DRIFT',
        finalAction: 'DOC_DRIFT',
        downgradedByGate: false,
        gateViolations: [],
        confidence: 1.0,
        summary: drift.summary,
        requirements: [],
        remainingWork: drift.affectedPaths.map((p) => `Update or remove stale reference: ${p}`),
        suggestedCommands: [`# Review and update stale references in ${drift.docPath}`],
      };
      decisions.push(docDecision);
      handledIds.add(drift.docId);
    }
  }

  // Verify citations on new follow-up proposals as well
  const verifiedFollowUps = proposal.newFollowUps.map((fu) => ({
    title: fu.title,
    reason: fu.reason,
    relatedBacklogIds: fu.relatedBacklogIds,
    citations: fu.citations.map((c) => {
      totalCitations++;
      const check = verifyCitationAgainstDiff(diffIndex, c.filePath, c.diffSnippet);
      if (check.verified) verifiedCitations++;
      else unverifiedCitations++;
      return {
        ...c,
        verified: check.verified,
        verificationNote: check.reason,
      };
    }),
  }));

  return {
    decisions,
    newFollowUps: verifiedFollowUps,
    verificationSummary: {
      totalCitations,
      verifiedCitations,
      unverifiedCitations,
      totalRequirements,
      verifiedQuotes,
      downgradedCloseProposals,
    },
  };
}
