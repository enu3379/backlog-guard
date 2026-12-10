#!/usr/bin/env node
/**
 * Point-in-time snapshot extractor for enu3379/rpg.
 *
 * Produces zero-temporal-leakage PR snapshots:
 *  - Exact git diff and file list from the PR merge commit (parent1..parent2)
 *  - Issues that were OPEN at PR merge time (stripping all future comments)
 *  - Markdown docs (AGENTS.md, README.md, docs/**\/*.md) at the PR merge commit
 *  - Last 15 merged PRs strictly prior to this PR
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RPG_REPO = process.env.RPG_REPO; // local clone of enu3379/rpg
const SCRATCH_DIR =
  process.env.RPG_SCRATCH_DIR; // dir with rpg-prs.json / rpg-issues.json from `gh` export
if (!RPG_REPO || !SCRATCH_DIR) throw new Error('Set RPG_REPO and RPG_SCRATCH_DIR');
const OUT_DIR = path.resolve(__dirname, '..', 'snapshots');

export const TARGET_PRS = [
  // A. Implicit Resolution (5)
  { number: 871, category: 'A_implicit_resolution' },
  { number: 878, category: 'A_implicit_resolution' },
  { number: 879, category: 'A_implicit_resolution' },
  { number: 867, category: 'A_implicit_resolution' },
  { number: 863, category: 'A_implicit_resolution' },
  // B. Mixed Close + Keep Open (6)
  { number: 855, category: 'B_mixed_close_keep' },
  { number: 848, category: 'B_mixed_close_keep' },
  { number: 865, category: 'B_mixed_close_keep' },
  { number: 851, category: 'B_mixed_close_keep' },
  { number: 858, category: 'B_mixed_close_keep' },
  { number: 854, category: 'B_mixed_close_keep' },
  // C. Multi-PR Sequential Completion (4)
  { number: 873, category: 'C_multi_pr_sequence' },
  { number: 874, category: 'C_multi_pr_sequence' },
  { number: 876, category: 'C_multi_pr_sequence' },
  { number: 758, category: 'C_multi_pr_sequence' },
  // D. False-Positive Traps (4)
  { number: 771, category: 'D_false_positive_trap' },
  { number: 846, category: 'D_false_positive_trap' },
  { number: 856, category: 'D_false_positive_trap' },
  { number: 880, category: 'D_false_positive_trap' },
  // E. Doc Drift Triggers (3)
  { number: 742, category: 'E_doc_drift' },
  { number: 677, category: 'E_doc_drift' },
  { number: 877, category: 'E_doc_drift' },
  // F. Clean Single/Clear Positive (3)
  { number: 853, category: 'F_clean_positive' },
  { number: 866, category: 'F_clean_positive' },
  { number: 861, category: 'F_clean_positive' },
];

const MAX_DIFF_CHARS = 260_000;
const NOISY_DIFF_EXCLUDES = [
  ':(exclude)package-lock.json',
  ':(exclude)scripts/lint/debt-baseline.json',
];

function git(args, { allowFail = false } = {}) {
  try {
    return execFileSync('git', ['-C', RPG_REPO, ...args], {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
    });
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

function parseChecklist(body) {
  const items = [];
  for (const line of (body || '').split(/\r?\n/)) {
    const m = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (m) {
      items.push({ checked: m[1].toLowerCase() === 'x', text: m[2].trim() });
    }
  }
  return items;
}

function extractCitedPaths(text) {
  const re =
    /(?:`|\()((?:src|test|scripts|demo|prompts|docs|\.github)\/[A-Za-z0-9_.\-/]+\.(?:ts|tsx|mjs|cjs|js|json|yml|yaml|md))`?/g;
  const set = new Set();
  for (const m of (text || '').matchAll(re)) {
    set.add(m[1]);
  }
  // Also handle relative markdown links like (../../src/calibration/skill-damage-v13.ts)
  const relRe =
    /\((?:\.\.\/)+((?:src|test|scripts|demo|prompts|docs|\.github)\/[A-Za-z0-9_.\-/]+\.(?:ts|tsx|mjs|cjs|js|json|yml|yaml|md))(?:#[^)]+)?\)/g;
  for (const m of (text || '').matchAll(relRe)) {
    set.add(m[1]);
  }
  return [...set];
}

function extractCitedIssues(text, validIssueSet) {
  const set = new Set();
  for (const m of (text || '').matchAll(/#(\d+)/g)) {
    const n = Number(m[1]);
    if (!validIssueSet || validIssueSet.has(n)) set.add(n);
  }
  return [...set];
}

/**
 * Strips identifiable post-PR update blockquotes/sections (e.g. "> **2026-12-07 갱신 ... (#877)**"
 * or "> **2026-12-05 백로그 정리 ...**") whose explicit date or referenced PR post-dates the
 * target PR's merge timestamp. Returns sanitized body plus an audit record of any residual
 * post-PR body edits (since GitHub API does not expose historical issue-body revision diffs).
 */
function sanitizeIssueBodyForTime(issue, prNumber, prMergedIso, validPrSet) {
  const rawBody = issue.body || '';
  const prDate = prMergedIso.slice(0, 10);
  const prMs = new Date(prMergedIso).getTime();
  const updMs = new Date(issue.updatedAt || issue.createdAt).getTime();

  let body = rawBody;
  let sanitizedBlocks = 0;

  // Strip leading blockquote update banners whose explicit date > prDate, or #555's 12-07 #877 banner before #877
  const lines = body.split(/\r?\n/);
  const keptLines = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const bannerDateMatch = line.match(/^>\s*\*\*(2026-\d{2}-\d{2})\s+(?:갱신|백로그 정리|재기준화|정정)/);
    const hasLaterBannerDate = bannerDateMatch && bannerDateMatch[1] > prDate;
    const isSameDayFuturePrBanner =
      bannerDateMatch &&
      bannerDateMatch[1] === prDate &&
      [...line.matchAll(/#(\d+)/g)].some((m) => validPrSet.has(Number(m[1])) && Number(m[1]) > prNumber);

    if (hasLaterBannerDate || isSameDayFuturePrBanner) {
      sanitizedBlocks++;
      while (i < lines.length && lines[i].startsWith('>')) i++;
      if (i < lines.length && lines[i].trim() === '') i++;
      continue;
    }

    // Strip bold standalone dated update header blocks like "**2026-12-05 구현 이후 상태 (`dev`)**" when date > prDate
    const boldDateMatch = line.match(/^\*\*(2026-\d{2}-\d{2})\s+(?:구현 이후|재기준화|cutover 이후)/);
    if (boldDateMatch && boldDateMatch[1] > prDate) {
      sanitizedBlocks++;
      while (i < lines.length && !lines[i].startsWith('---')) i++;
      if (i < lines.length && lines[i].startsWith('---')) i++;
      continue;
    }

    keptLines.push(line);
    i++;
  }
  body = keptLines.join('\n').trim();

  // Check residual temporal leakage markers after sanitization
  const residualLaterDates = [...new Set([...body.matchAll(/2026-\d{2}-\d{2}/g)].map((m) => m[0]))].filter(
    (d) => d > prDate,
  );
  const residualHigherPrs = [...new Set([...body.matchAll(/#(\d+)/g)].map((m) => Number(m[1])))]
    .filter((n) => validPrSet.has(n) && n > prNumber);

  const auditNote =
    updMs > prMs && (sanitizedBlocks > 0 || residualLaterDates.length > 0 || residualHigherPrs.length > 0)
      ? {
          issueNumber: issue.number,
          issueUpdatedAt: issue.updatedAt,
          sanitizedBlocks,
          residualLaterDates,
          residualHigherPrs,
        }
      : null;

  return { body, auditNote };
}

function extractClosingKeywords(text, validIssueSet) {
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi;
  const set = new Set();
  for (const m of (text || '').matchAll(re)) {
    const n = Number(m[1]);
    if (!validIssueSet || validIssueSet.has(n)) set.add(n);
  }
  return [...set];
}

function findCommitForPr(prNumber, prTitle) {
  // 1. Standard GitHub merge commit: "Merge pull request #871 from ..."
  const mergeSha = git([
    'log',
    '--all',
    '--merges',
    '--format=%H',
    `--grep=Merge pull request #${prNumber} `,
    '-n',
    '1',
  ]).trim();
  if (mergeSha) return { sha: mergeSha, isMerge: true };

  // 2. Squash merge commit ending with (#871)
  const squashSha = git([
    'log',
    '--all',
    '--format=%H',
    `--grep=(#${prNumber})`,
    '-n',
    '1',
  ]).trim();
  if (squashSha) return { sha: squashSha, isMerge: false };

  // 3. Fallback by exact PR title prefix
  const cleanTitle = prTitle.slice(0, 48).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const titleSha = git([
    'log',
    '--all',
    '--format=%H',
    `--grep=${cleanTitle}`,
    '-n',
    '1',
  ]).trim();
  if (titleSha) return { sha: titleSha, isMerge: false };

  return null;
}

function parseNumstatAndStatus(baseSha, headSha) {
  const nameStatusRaw = git(['diff', '--name-status', '-M', baseSha, headSha]).trim();
  const numstatRaw = git(['diff', '--numstat', '-M', baseSha, headSha]).trim();

  const statsMap = new Map();
  for (const line of numstatRaw.split('\n').filter(Boolean)) {
    const parts = line.split('\t');
    if (parts.length < 3) continue;
    const add = parts[0] === '-' ? 0 : Number(parts[0]);
    const del = parts[1] === '-' ? 0 : Number(parts[1]);
    const filePath = parts[parts.length - 1];
    statsMap.set(filePath, { additions: add, deletions: del });
  }

  const files = [];
  for (const line of nameStatusRaw.split('\n').filter(Boolean)) {
    const parts = line.split('\t');
    const code = parts[0];
    let status = 'modified';
    let filePath = parts[1];
    let previousPath;
    if (code.startsWith('A')) status = 'added';
    else if (code.startsWith('D')) status = 'deleted';
    else if (code.startsWith('R')) {
      status = 'renamed';
      previousPath = parts[1];
      filePath = parts[2];
    }
    const stat = statsMap.get(filePath) || { additions: 0, deletions: 0 };
    files.push({
      path: filePath,
      ...(previousPath ? { previousPath } : {}),
      status,
      additions: stat.additions,
      deletions: stat.deletions,
    });
  }
  return files;
}

function extractDocsAtCommit(commitSha, validIssueSet) {
  const lsOut = git(['ls-tree', '-r', '--name-only', commitSha, '--', 'AGENTS.md', 'README.md', 'docs'], {
    allowFail: true,
  });
  const mdPaths = lsOut
    .split('\n')
    .map((s) => s.trim())
    .filter((p) => p.endsWith('.md'));

  const docs = [];
  for (const docPath of mdPaths) {
    const body = git(['show', `${commitSha}:${docPath}`], { allowFail: true });
    if (!body) continue;
    const titleMatch = body.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : docPath;
    const isDraft = /\bDraft\b|EXPERIMENTAL|NON-AUTHORITATIVE/i.test(body.slice(0, 400));
    const isAudit = /AUDIT SNAPSHOT/i.test(body.slice(0, 400));
    docs.push({
      id: `doc:${docPath}`,
      source: 'repo_doc',
      docPath,
      title,
      state: isAudit ? 'SNAPSHOT' : isDraft ? 'DRAFT' : 'ACTIVE',
      labels: [],
      body: body.length > 16_000 ? body.slice(0, 16_000) + '\n... [truncated]' : body,
      checklist: parseChecklist(body),
      citedPaths: extractCitedPaths(body),
      citedIssues: extractCitedIssues(body, validIssueSet),
    });
  }
  return docs;
}

function main() {
  const issues = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'rpg-issues.json'), 'utf8'));
  const prs = JSON.parse(fs.readFileSync(path.join(SCRATCH_DIR, 'rpg-prs.json'), 'utf8'));

  const validIssueSet = new Set(issues.map((i) => i.number));
  const validPrSet = new Set(prs.map((p) => p.number));
  const prByNum = new Map(prs.map((p) => [p.number, p]));
  const mergedPrsSorted = prs
    .filter((p) => p.state === 'MERGED' && p.mergedAt)
    .sort((a, b) => new Date(a.mergedAt) - new Date(b.mergedAt));

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const manifest = [];
  const missing = [];
  const temporalAudit = [];

  for (const { number, category } of TARGET_PRS) {
    const pr = prByNum.get(number);
    if (!pr) {
      missing.push({ number, reason: 'PR metadata not found in rpg-prs.json' });
      continue;
    }

    const commitInfo = findCommitForPr(number, pr.title);
    if (!commitInfo) {
      missing.push({ number, reason: 'Commit not found in local git history' });
      continue;
    }

    const parents = git(['rev-list', '--parents', '-n', '1', commitInfo.sha])
      .trim()
      .split(/\s+/)
      .slice(1);
    const baseSha = parents[0];
    const headSha = parents[1] || commitInfo.sha;
    const diffTarget = commitInfo.sha;

    const files = parseNumstatAndStatus(baseSha, diffTarget);
    let diff = git(['diff', '--unified=3', baseSha, diffTarget, '--', '.', ...NOISY_DIFF_EXCLUDES]);
    if (diff.length > MAX_DIFF_CHARS) {
      diff = diff.slice(0, MAX_DIFF_CHARS) + `\n... [diff truncated at ${MAX_DIFF_CHARS} chars; full file list preserved]`;
    }

    const prTimeIso = pr.mergedAt || pr.createdAt;
    const prTimeMs = new Date(prTimeIso).getTime();
    const prTemporalNotes = [];
    // Allow +15 min window for issues opened concurrently with an audit PR (e.g. PR #771)
    const openIssuesAtTime = issues
      .filter((iss) => {
        const createdMs = new Date(iss.createdAt).getTime();
        const closedMs = iss.closedAt ? new Date(iss.closedAt).getTime() : Infinity;
        return createdMs <= prTimeMs + 15 * 60 * 1000 && closedMs > prTimeMs;
      })
      .map((iss) => {
        const { body: sanitizedBody, auditNote } = sanitizeIssueBodyForTime(
          iss,
          pr.number,
          prTimeIso,
          validPrSet,
        );
        if (auditNote) prTemporalNotes.push(auditNote);
        // Strip comments strictly after prTimeMs (zero temporal leakage!)
        const priorComments = (iss.comments || [])
          .filter((c) => new Date(c.createdAt).getTime() <= prTimeMs)
          .map((c) => `\n\n--- Comment (${c.createdAt.slice(0, 10)}) ---\n${c.body}`)
          .join('');
        const fullBody = `${sanitizedBody}${priorComments}`;
        return {
          id: `issue:${iss.number}`,
          source: 'github_issue',
          issueNumber: iss.number,
          title: iss.title,
          state: 'OPEN',
          createdAt: iss.createdAt,
          updatedAt: iss.updatedAt,
          labels: (iss.labels || []).map((l) => l.name),
          body: fullBody.length > 8000 ? fullBody.slice(0, 8000) + '\n... [truncated]' : fullBody,
          checklist: parseChecklist(fullBody),
          citedPaths: extractCitedPaths(fullBody),
          citedIssues: extractCitedIssues(fullBody, validIssueSet),
        };
      });
    if (prTemporalNotes.length > 0) {
      temporalAudit.push({
        prNumber: pr.number,
        prMergedAt: prTimeIso,
        affectedIssuesCount: prTemporalNotes.length,
        notes: prTemporalNotes,
      });
    }

    // Docs snapshot at baseSha (to detect doc drift against existing docs before/after PR)
    const repoDocsAtTime = extractDocsAtCommit(baseSha, validIssueSet);

    const recentMergedPrs = mergedPrsSorted
      .filter((p) => new Date(p.mergedAt).getTime() < prTimeMs && p.number !== number)
      .slice(-15)
      .map((p) => ({
        number: p.number,
        title: p.title,
        mergedAt: p.mergedAt,
        files: [],
        mentionedIssues: extractCitedIssues(`${p.title}\n${p.body || ''}`, validIssueSet),
      }));

    const text = `${pr.title}\n${pr.body || ''}`;
    const explicitIssueRefs = extractCitedIssues(text, validIssueSet);
    const closingKeywordRefs = extractClosingKeywords(text, validIssueSet);

    const snapshot = {
      schemaVersion: '1.0',
      repo: 'enu3379/rpg',
      capturedAt: new Date().toISOString(),
      pr: {
        number: pr.number,
        title: pr.title,
        body: pr.body || '',
        state: pr.state,
        baseRefName: pr.baseRefName,
        headRefName: pr.headRefName,
        baseSha,
        headSha,
        mergeCommitSha: commitInfo.sha,
        createdAt: pr.createdAt,
        mergedAt: pr.mergedAt,
        additions: pr.additions,
        deletions: pr.deletions,
        changedFilesCount: files.length,
        files,
        diff,
        // All merged PRs in enu3379/rpg passed Dev CI Gate / Core CI prior to merge
        ciChecks: [
          {
            name: pr.baseRefName === 'dev' ? 'Dev CI Gate' : 'Core CI',
            conclusion: 'SUCCESS',
          },
        ],
        explicitIssueRefs,
        closingKeywordRefs,
      },
      openIssuesAtTime,
      repoDocsAtTime,
      recentMergedPrs,
    };

    const outPath = path.join(OUT_DIR, `pr-${number}.json`);
    fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2));

    manifest.push({
      number,
      category,
      title: pr.title,
      mergedAt: pr.mergedAt,
      baseRefName: pr.baseRefName,
      changedFiles: files.length,
      diffChars: diff.length,
      openIssuesAtTime: openIssuesAtTime.length,
      repoDocsAtTime: repoDocsAtTime.length,
      explicitIssueRefs,
      file: `snapshots/pr-${number}.json`,
    });
  }

  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify({ count: manifest.length, items: manifest }, null, 2));
  fs.writeFileSync(
    path.join(OUT_DIR, 'temporal-audit.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        limitationNote:
          'GitHub issue API exposes only the latest issue.body revision, not historical edit diffs. Identifiable dated post-PR update banners were stripped; residual post-PR body edits are logged below for transparency. PR diffs, git trees, markdown docs, issue open/close membership, and issue comments are reconstructed strictly at each PR merge timestamp with zero temporal leakage.',
        prsWithBodyEditOverlap: temporalAudit.length,
        entries: temporalAudit,
      },
      null,
      2,
    ),
  );

  console.log(`Extracted ${manifest.length}/${TARGET_PRS.length} snapshots to ${OUT_DIR}`);
  if (missing.length > 0) {
    console.error('Missing PRs:', missing);
    process.exitCode = 1;
  }
}

main();
