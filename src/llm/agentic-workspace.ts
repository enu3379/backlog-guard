import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PrSnapshot } from '../schema/index.js';

export interface StagedAgenticWorkspace {
  dir: string;
  cleanup: () => void;
}

/**
 * Materializes a clean, read-only snapshot directory that mimics what a coding agent
 * sees during a Pre-PR Hook inside an implementation session:
 *  - PR_CONTEXT.md (title, body, changed files, CI, recent merged PRs)
 *  - pr.diff (the PR's unified diff)
 *  - open-issues/INDEX.md (equivalent to `gh issue list --state open`)
 *  - open-issues/issue-<N>.md (equivalent to `gh issue view <N>`)
 *  - docs/<path> (repository markdown docs at PR time)
 */
export function stageAgenticHookWorkspace(snapshot: PrSnapshot): StagedAgenticWorkspace {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `backlog-guard-hook-pr${snapshot.pr.number}-`));

  const { pr, openIssuesAtTime, repoDocsAtTime, recentMergedPrs } = snapshot;

  const filesList = pr.files
    .map(
      (f) =>
        `- [${f.status}] ${f.path}${f.previousPath ? ` (from ${f.previousPath})` : ''} (+${f.additions}/-${f.deletions})`,
    )
    .join('\n');

  const recentList = recentMergedPrs
    .slice(-15)
    .map(
      (rp) =>
        `- PR #${rp.number} (${rp.mergedAt?.slice(0, 10) ?? ''}): ${rp.title}${
          rp.mentionedIssues.length
            ? ` [refs: ${rp.mentionedIssues.map((n) => `#${n}`).join(', ')}]`
            : ''
        }`,
    )
    .join('\n');

  const prContext = [
    `# Pull Request #${pr.number} (${snapshot.repo})`,
    `- Title: ${pr.title}`,
    `- Base <- Head: ${pr.baseRefName} <- ${pr.headRefName}`,
    `- Created: ${pr.createdAt} | Merged: ${pr.mergedAt ?? 'OPEN'}`,
    `- Changed files: ${pr.changedFilesCount} (+${pr.additions}/-${pr.deletions})`,
    `- Explicit issue refs: ${pr.explicitIssueRefs.length ? pr.explicitIssueRefs.map((n) => `#${n}`).join(', ') : '(none)'}`,
    `- CI Checks: ${pr.ciChecks.map((c) => `${c.name}=${c.conclusion}`).join(', ') || 'UNKNOWN'}`,
    '',
    '## PR Body',
    pr.body || '(empty)',
    '',
    '## Changed Files',
    filesList,
    '',
    '## Recent Prior Merged PRs',
    recentList || '(none)',
  ].join('\n');

  fs.writeFileSync(path.join(dir, 'PR_CONTEXT.md'), prContext);
  fs.writeFileSync(path.join(dir, 'pr.diff'), pr.diff);

  const issuesDir = path.join(dir, 'open-issues');
  fs.mkdirSync(issuesDir, { recursive: true });

  const indexRows = [
    `# Open Issues at PR #${pr.number} Time (${openIssuesAtTime.length} total)`,
    '',
    '| Issue | Created | Labels | Title |',
    '| --- | --- | --- | --- |',
    ...openIssuesAtTime.map(
      (iss) =>
        `| #${iss.issueNumber} (\`open-issues/issue-${iss.issueNumber}.md\`) | ${iss.createdAt?.slice(0, 10) ?? ''} | ${iss.labels.join(', ')} | ${iss.title.replace(/\|/g, '\\|')} |`,
    ),
  ].join('\n');
  fs.writeFileSync(path.join(issuesDir, 'INDEX.md'), indexRows);

  for (const iss of openIssuesAtTime) {
    if (!iss.issueNumber) continue;
    const content = [
      `# Issue #${iss.issueNumber}: ${iss.title}`,
      `- ID: ${iss.id}`,
      `- State: ${iss.state} | Created: ${iss.createdAt ?? ''}`,
      `- Labels: ${iss.labels.join(', ') || '(none)'}`,
      '',
      iss.body,
    ].join('\n');
    fs.writeFileSync(path.join(issuesDir, `issue-${iss.issueNumber}.md`), content);
  }

  for (const doc of repoDocsAtTime) {
    if (!doc.docPath) continue;
    const outPath = path.join(dir, 'repo-docs', doc.docPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, doc.body);
  }

  return {
    dir,
    cleanup: () => {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
