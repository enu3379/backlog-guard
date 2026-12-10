import type { BacklogItem, PrSnapshot } from '../schema/index.js';
import type { DeterministicDocDriftFinding } from '../retrieval/doc-drift.js';
import type { RankedCandidate } from '../retrieval/candidate-ranker.js';
import { buildScopedDiff } from '../retrieval/diff-packager.js';
import type { BenchmarkCondition } from './provider.js';

function formatPrSection(
  snapshot: PrSnapshot,
  maxDiffChars: number,
  overrideDiffText?: string,
): string {
  const { pr, recentMergedPrs } = snapshot;
  const filesList = pr.files
    .slice(0, 80)
    .map(
      (f) =>
        `- [${f.status}] ${f.path}${f.previousPath ? ` (from ${f.previousPath})` : ''} (+${f.additions}/-${f.deletions})`,
    )
    .join('\n');

  const recentList = recentMergedPrs
    .slice(-10)
    .map(
      (rp) =>
        `- PR #${rp.number} (${rp.mergedAt?.slice(0, 10) ?? ''}): ${rp.title}${
          rp.mentionedIssues.length ? ` [refs: ${rp.mentionedIssues.map((n) => `#${n}`).join(', ')}]` : ''
        }`,
    )
    .join('\n');

  const diffText =
    overrideDiffText ??
    (pr.diff.length > maxDiffChars
      ? pr.diff.slice(0, maxDiffChars) + `\n... [diff truncated at ${maxDiffChars} chars]`
      : pr.diff);

  return [
    `## Pull Request #${pr.number}`,
    `- Title: ${pr.title}`,
    `- Base <- Head: ${pr.baseRefName} <- ${pr.headRefName}`,
    `- Created: ${pr.createdAt} | Merged: ${pr.mergedAt ?? 'OPEN'}`,
    `- Changed files: ${pr.changedFilesCount} (+${pr.additions}/-${pr.deletions})`,
    `- Explicit issue refs in PR: ${pr.explicitIssueRefs.length ? pr.explicitIssueRefs.map((n) => `#${n}`).join(', ') : '(none)'}`,
    `- CI Checks: ${pr.ciChecks.map((c) => `${c.name}=${c.conclusion}`).join(', ') || 'UNKNOWN'}`,
    `\n### PR Body\n${(pr.body || '(empty)').slice(0, 4000)}`,
    `\n### Changed Files\n${filesList}`,
    `\n### Recent Prior Merged PRs\n${recentList || '(none)'}`,
    `\n### Unified Diff\n\`\`\`diff\n${diffText}\n\`\`\``,
  ].join('\n');
}

function formatBacklogItemFull(item: BacklogItem, maxBodyChars: number): string {
  const body =
    item.body.length > maxBodyChars
      ? item.body.slice(0, maxBodyChars) + '\n... [truncated]'
      : item.body;
  return [
    `### ${item.id} | ${item.title}`,
    `- Source: ${item.source} | State: ${item.state}${item.createdAt ? ` | Created: ${item.createdAt}` : ''}${
      item.labels.length ? ` | Labels: ${item.labels.join(', ')}` : ''
    }`,
    body,
  ].join('\n');
}

/**
 * C1: Ad-hoc Prompt Baseline (simulating standard ChatGPT PR review).
 * Gives full open backlog summary + PR diff with simple natural instructions.
 */
export function buildC1AdhocPrompt(snapshot: PrSnapshot): string {
  const openList = snapshot.openIssuesAtTime
    .map((iss) => formatBacklogItemFull(iss, 700))
    .join('\n\n');
  const docsList = snapshot.repoDocsAtTime
    .map((doc) => formatBacklogItemFull(doc, 900))
    .join('\n\n');

  return [
    `You are reviewing Pull Request #${snapshot.pr.number} for repository ${snapshot.repo}.`,
    `Do NOT execute any shell commands or read external files; answer directly in a single turn using only the context provided below.`,
    `Review the PR and decide which open GitHub issues or repository markdown documents are resolved, partially addressed, duplicated, need follow-up, or drifted.`,
    `Return your answer strictly following the required JSON schema. Use exact backlogId values (e.g. "issue:750" or "doc:docs/README.md"). Only include items that are relevant to this PR.`,
    '',
    formatPrSection(snapshot, 28_000),
    '',
    `## All Open Issues at PR Time (${snapshot.openIssuesAtTime.length})`,
    openList,
    '',
    `## Repository Markdown Docs (${snapshot.repoDocsAtTime.length})`,
    docsList,
  ].join('\n');
}

/**
 * C2: Engineered Prompt / Hook Baseline.
 * Carefully crafted instructions & guardrails purely via prompt engineering (no deterministic pre-filter or code verifier).
 */
export function buildC2EngineeredHookPrompt(snapshot: PrSnapshot): string {
  const openList = snapshot.openIssuesAtTime
    .map((iss) => formatBacklogItemFull(iss, 900))
    .join('\n\n');
  const docsList = snapshot.repoDocsAtTime
    .map((doc) => formatBacklogItemFull(doc, 1200))
    .join('\n\n');

  return [
    `You are a strict Backlog Synchronization Hook running on Pull Request #${snapshot.pr.number} (${snapshot.repo}).`,
    `Do NOT execute any shell commands or read external files; answer directly in a single turn using only the context provided below.`,
    `Follow EVERY rule below rigorously before emitting any action:`,
    `1. **No False Closes**: Never propose CLOSE_CANDIDATE unless EVERY requirement and acceptance criterion of the issue is completely satisfied by this PR (or by this PR completing a prior merged PR sequence). If ANY requirement remains open, propose KEEP_OPEN_PARTIAL and list remainingWork.`,
    `2. **Audit / Comment-Cleanup Trap**: If this PR is primarily a comment audit, lint ratchet, or documentation sweep that *mentions* or *opens* issues (e.g. "review production comments") rather than fixing them, set isAuditOrCommentOnlyPr=true and do NOT propose CLOSE_CANDIDATE for those spawned/mentioned issues.`,
    `3. **Implicit Links**: Do NOT rely only on explicit #issue references in the PR body. Inspect changed files, symbol names, and diff logic to catch open issues that were silently resolved without being mentioned in the PR.`,
    `4. **Mixed PR Separation**: A single PR may fully resolve some referenced issues while only partially advancing others. Judge EACH issue independently at the requirement level.`,
    `5. **Strict Citation Grounding**: For every requirement judgment, quote a real phrase from the issue/doc in requirementQuote and cite an EXACT filePath and verbatim diffSnippet copied from the PR diff above. Never invent file paths or code lines.`,
    `6. **Markdown Doc Drift**: Flag DOC_DRIFT if the PR deletes/renames files cited by docs, changes workflows/contracts documented in docs, or adds docs missing from index files.`,
    `7. **Read-Only Discipline**: Return strictly valid JSON matching the schema. Only include relevant backlog items (omit unrelated issues).`,
    '',
    formatPrSection(snapshot, 36_000),
    '',
    `## All Open Issues at PR Time (${snapshot.openIssuesAtTime.length})`,
    openList,
    '',
    `## Repository Markdown Docs (${snapshot.repoDocsAtTime.length})`,
    docsList,
  ].join('\n');
}

/**
 * C3: Hybrid Backlog Guard Prompt.
 * Receives ONLY deterministically retrieved Top-K candidates + 0-token doc drift alerts -> dramatically fewer tokens + sharper focus!
 */
export function buildC3HybridPrompt(
  snapshot: PrSnapshot,
  candidates: RankedCandidate[],
  deterministicDocDrifts: DeterministicDocDriftFinding[],
): string {
  const candidateSection = candidates
    .map(
      (c, idx) =>
        `### Candidate ${idx + 1}: ${c.item.id} [${c.channel}, score=${c.score}, signals=${c.signals.join('; ')}]\n` +
        formatBacklogItemFull(c.item, 2200),
    )
    .join('\n\n');

  const driftSection =
    deterministicDocDrifts.length > 0
      ? deterministicDocDrifts
          .map((d) => `- ${d.docId} (${d.reasonKind}): ${d.summary}`)
          .join('\n')
      : '(none detected deterministically)';

  const scopedDiff = buildScopedDiff(snapshot, candidates, 34_000);

  return [
    `You are Stage 2 (Structured Proposal Generator) of Backlog Guard analyzing PR #${snapshot.pr.number} (${snapshot.repo}).`,
    `Do NOT execute any shell commands or read external files; answer directly in a single turn using only the context provided below.`,
    `Stage 1 (Deterministic Retriever & Scoped Diff Packager) narrowed ${snapshot.openIssuesAtTime.length} open issues and ${snapshot.repoDocsAtTime.length} docs down to ${candidates.length} high-signal candidates and prioritized ${scopedDiff.includedFiles.length} candidate-relevant implementation & test diffs.`,
    `Stage 3 (Deterministic Verifier) will verify EVERY filePath, diffSnippet, requirementQuote, and completeness invariant in code after you respond.`,
    '',
    `Instructions:`,
    `- Evaluate EACH relevant candidate independently by decomposing its requirements/acceptance criteria.`,
    `- Copy exact substrings from the issue/doc into \`requirementQuote\`, and copy verbatim lines from the Unified Diff into \`diffSnippet\` with the exact \`filePath\`.`,
    `- Propose \`CLOSE_CANDIDATE\` when the PR's implementation diff, regression test evidence (in diff or passing CI summary), and recent prior PRs satisfy all core requirements of the issue without a concrete unimplemented gap. Do NOT hedge with \`KEEP_OPEN_PARTIAL\` purely out of caution when the core defect/task is resolved and CI is green.`,
    `- Propose \`KEEP_OPEN_PARTIAL\` ONLY when there is a specific, concrete unimplemented requirement or remaining step (list it explicitly in \`remainingWork\`).`,
    `- If the PR is a comment/lint audit that opens or references issues without fixing them, set \`isAuditOrCommentOnlyPr: true\` and mark those issues \`NO_ACTION\`.`,
    `- Only include candidates with a meaningful relation to the PR (or explicitly mark irrelevant explicit refs as \`NO_ACTION\`).`,
    '',
    formatPrSection(snapshot, 34_000, scopedDiff.diffText),
    '',
    `## Deterministic Doc Drift Pre-Check (0 LLM tokens)`,
    driftSection,
    '',
    `## Scoped Backlog Candidates (${candidates.length} of ${snapshot.openIssuesAtTime.length + snapshot.repoDocsAtTime.length} total items)`,
    candidateSection || '(no candidates retrieved)',
  ].join('\n');
}

/**
 * C2_agentic_hook: Realistic Pre-PR Worker Session Hook.
 * Instead of stuffing all open issues into the prompt, the agent is placed in a
 * read-only workspace containing PR_CONTEXT.md, pr.diff, open-issues/INDEX.md,
 * open-issues/issue-*.md, and repo-docs/**, and uses shell tools (rg/ls/cat)
 * to search and judge issues—mirroring an AGENTS.md / Pre-PR hook in Codex/Claude.
 */
export function buildC2AgenticHookPrompt(snapshot: PrSnapshot): string {
  return [
    `You are executing a Pre-PR Backlog Hook inside a worker session for Pull Request #${snapshot.pr.number} (${snapshot.repo}).`,
    `Your current read-only workspace contains:`,
    `- \`PR_CONTEXT.md\`: PR title, body, changed files, CI status, and recent merged PRs`,
    `- \`pr.diff\`: Unified diff of this PR`,
    `- \`open-issues/INDEX.md\`: List of all ${snapshot.openIssuesAtTime.length} open issues at this PR's timestamp (equivalent to \`gh issue list --state open\`)`,
    `- \`open-issues/issue-<N>.md\`: Full text of each open issue (equivalent to \`gh issue view <N>\`)`,
    `- \`repo-docs/\`: Repository markdown docs (${snapshot.repoDocsAtTime.length} files)`,
    '',
    `Task (Pre-PR Hook Policy):`,
    `1. Inspect \`PR_CONTEXT.md\` and \`pr.diff\` to understand what this PR actually changed.`,
    `2. Search \`open-issues/INDEX.md\`, relevant \`open-issues/issue-*.md\`, and \`repo-docs/\` using your shell/search tools (\`rg\`, \`cat\`, \`ls\`) to find ALL affected backlog items—including implicitly resolved issues whose numbers are NOT mentioned in the PR.`,
    `3. Propose \`CLOSE_CANDIDATE\` ONLY when EVERY requirement of an issue is completely satisfied. If any requirement remains open (or this is a multi-PR sequence still in progress), propose \`KEEP_OPEN_PARTIAL\` and list \`remainingWork\`.`,
    `4. If this PR is primarily a comment audit or lint cleanup that mentions/opens issues without fixing them, set \`isAuditOrCommentOnlyPr: true\` and do NOT propose \`CLOSE_CANDIDATE\`.`,
    `5. Flag \`DOC_DRIFT\` for any doc in \`repo-docs/\` referencing deleted/renamed files or outdated rules.`,
    `6. For every requirement, include an exact \`requirementQuote\` from the issue/doc and verbatim \`filePath\` + \`diffSnippet\` from \`pr.diff\`.`,
    `7. Return ONLY valid JSON matching the required output schema using exact backlogId values (e.g. "issue:789" or "doc:docs/README.md").`,
  ].join('\n');
}

export function buildPromptForCondition(params: {
  condition: BenchmarkCondition;
  snapshot: PrSnapshot;
  candidates: RankedCandidate[];
  deterministicDocDrifts: DeterministicDocDriftFinding[];
}): string {
  const { condition, snapshot, candidates, deterministicDocDrifts } = params;
  if (condition === 'C1_adhoc') return buildC1AdhocPrompt(snapshot);
  if (condition === 'C2_engineered_hook') return buildC2EngineeredHookPrompt(snapshot);
  if (condition === 'C2_agentic_hook') return buildC2AgenticHookPrompt(snapshot);
  return buildC3HybridPrompt(snapshot, candidates, deterministicDocDrifts);
}
