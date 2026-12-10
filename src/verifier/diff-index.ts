import type { PrFileChange } from '../schema/index.js';

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: string[];
  addedLines: string[];
  removedLines: string[];
}

export interface FileDiffRecord {
  path: string;
  previousPath?: string;
  status: PrFileChange['status'];
  hunks: DiffHunk[];
  addedLines: string[];
  removedLines: string[];
  rawText: string;
}

export interface DiffIndex {
  filesByPath: Map<string, FileDiffRecord>;
  allPaths: Set<string>;
  deletedPaths: Set<string>;
  renamedPaths: Map<string, string>; // oldPath -> newPath
  addedPaths: Set<string>;
  commentOnlyRatio: number;
  hasTestChanges: boolean;
  isDiffTruncated: boolean;
}

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function isCommentOrBlankLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('*/')) return true;
  if (trimmed.startsWith('#') && !trimmed.startsWith('#include')) return true;
  return false;
}

export function isTestFilePath(filePath: string): boolean {
  return (
    /(?:^|\/)(?:test|tests|__tests__)\//i.test(filePath) ||
    /\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(filePath)
  );
}

export function buildDiffIndex(files: PrFileChange[], unifiedDiff: string): DiffIndex {
  const filesByPath = new Map<string, FileDiffRecord>();
  const allPaths = new Set<string>();
  const deletedPaths = new Set<string>();
  const renamedPaths = new Map<string, string>();
  const addedPaths = new Set<string>();

  for (const f of files) {
    allPaths.add(f.path);
    if (f.previousPath) {
      allPaths.add(f.previousPath);
      if (f.status === 'renamed') {
        renamedPaths.set(f.previousPath, f.path);
      }
    }
    if (f.status === 'deleted') deletedPaths.add(f.path);
    if (f.status === 'added') addedPaths.add(f.path);

    filesByPath.set(f.path, {
      path: f.path,
      previousPath: f.previousPath,
      status: f.status,
      hunks: [],
      addedLines: [],
      removedLines: [],
      rawText: '',
    });
  }

  const isDiffTruncated = unifiedDiff.includes('... [diff truncated at');
  const sections = unifiedDiff.split(/^diff --git /m).slice(1);

  let totalChangedLines = 0;
  let commentOrBlankChangedLines = 0;

  for (const sec of sections) {
    const lines = sec.split(/\r?\n/);
    const header = lines[0] ?? '';
    const match = header.match(/^a\/(.+?)\s+b\/(.+)$/);
    if (!match) continue;
    const oldPath = match[1]!;
    const newPath = match[2]!;
    const keyPath = filesByPath.has(newPath)
      ? newPath
      : filesByPath.has(oldPath)
        ? oldPath
        : newPath;

    let rec = filesByPath.get(keyPath);
    if (!rec) {
      rec = {
        path: keyPath,
        status: 'modified',
        hunks: [],
        addedLines: [],
        removedLines: [],
        rawText: '',
      };
      filesByPath.set(keyPath, rec);
      allPaths.add(keyPath);
    }
    rec.rawText = sec;

    let currentHunk: DiffHunk | null = null;
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]!;
      const hunkMatch = line.match(/^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@/);
      if (hunkMatch) {
        currentHunk = {
          oldStart: Number(hunkMatch[1]),
          oldLines: hunkMatch[2] ? Number(hunkMatch[2]) : 1,
          newStart: Number(hunkMatch[3]),
          newLines: hunkMatch[4] ? Number(hunkMatch[4]) : 1,
          lines: [],
          addedLines: [],
          removedLines: [],
        };
        rec.hunks.push(currentHunk);
        continue;
      }
      if (!currentHunk) continue;
      if (line.startsWith('+++') || line.startsWith('---')) continue;

      currentHunk.lines.push(line);
      if (line.startsWith('+')) {
        const content = line.slice(1);
        currentHunk.addedLines.push(content);
        rec.addedLines.push(content);
        if (!keyPath.endsWith('.json') && !keyPath.endsWith('.md')) {
          totalChangedLines++;
          if (isCommentOrBlankLine(content)) commentOrBlankChangedLines++;
        }
      } else if (line.startsWith('-')) {
        const content = line.slice(1);
        currentHunk.removedLines.push(content);
        rec.removedLines.push(content);
        if (!keyPath.endsWith('.json') && !keyPath.endsWith('.md')) {
          totalChangedLines++;
          if (isCommentOrBlankLine(content)) commentOrBlankChangedLines++;
        }
      }
    }
  }

  const commentOnlyRatio =
    totalChangedLines === 0 ? 0 : Number((commentOrBlankChangedLines / totalChangedLines).toFixed(3));
  const hasTestChanges = files.some((f) => isTestFilePath(f.path));

  return {
    filesByPath,
    allPaths,
    deletedPaths,
    renamedPaths,
    addedPaths,
    commentOnlyRatio,
    hasTestChanges,
    isDiffTruncated,
  };
}

export interface CitationVerificationResult {
  verified: boolean;
  reason: string;
  code?: 'EVIDENCE_PATH_NOT_IN_DIFF' | 'EVIDENCE_SNIPPET_NOT_IN_DIFF';
}

export function verifyCitationAgainstDiff(
  index: DiffIndex,
  filePath: string,
  diffSnippet: string,
): CitationVerificationResult {
  const cleanPath = filePath.replace(/^\.?\//, '').replace(/^[ab]\//, '').trim();
  if (!index.allPaths.has(cleanPath)) {
    return {
      verified: false,
      code: 'EVIDENCE_PATH_NOT_IN_DIFF',
      reason: `Cited file '${cleanPath}' is not in this PR's changed file list.`,
    };
  }

  const rec = index.filesByPath.get(cleanPath);
  const snippetNorm = normalizeWhitespace(diffSnippet.replace(/^[+-]\s*/gm, ''));
  if (!snippetNorm || snippetNorm.length < 3) {
    return {
      verified: false,
      code: 'EVIDENCE_SNIPPET_NOT_IN_DIFF',
      reason: `Cited snippet for '${cleanPath}' is empty or too short to verify.`,
    };
  }

  // If the file is in the PR file list, check raw hunk text
  if (rec && rec.rawText) {
    const rawNoPrefix = normalizeWhitespace(
      rec.rawText
        .split(/\r?\n/)
        .map((l) => (l.startsWith('+') || l.startsWith('-') || l.startsWith(' ') ? l.slice(1) : l))
        .join('\n'),
    );
    if (rawNoPrefix.includes(snippetNorm)) {
      return { verified: true, reason: `Verified exact hunk match in '${cleanPath}'.` };
    }

    // Token-subsequence check for multi-line snippets with ellipses
    const segments = snippetNorm
      .split(/\.\.\.|…/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6);
    if (segments.length > 0 && segments.every((seg) => rawNoPrefix.includes(seg))) {
      return { verified: true, reason: `Verified segmented hunk match in '${cleanPath}'.` };
    }

    // Check individual meaningful lines (at least 70% of lines must match)
    const snippetLines = diffSnippet
      .split(/\r?\n/)
      .map((l) => normalizeWhitespace(l.replace(/^[+-]\s*/, '')))
      .filter((l) => l.length >= 6);
    if (snippetLines.length > 0) {
      const matched = snippetLines.filter((l) => rawNoPrefix.includes(l)).length;
      if (matched / snippetLines.length >= 0.7) {
        return {
          verified: true,
          reason: `Verified ${matched}/${snippetLines.length} lines in '${cleanPath}'.`,
        };
      }
    }

    return {
      verified: false,
      code: 'EVIDENCE_SNIPPET_NOT_IN_DIFF',
      reason: `Snippet not found in diff hunks of '${cleanPath}'.`,
    };
  }

  // File existed in PR file list, but diff was truncated or excluded (lockfile / debt-baseline)
  if (
    index.isDiffTruncated ||
    cleanPath.endsWith('package-lock.json') ||
    cleanPath.endsWith('debt-baseline.json')
  ) {
    return {
      verified: true,
      reason: `File '${cleanPath}' confirmed in PR file list (hunk omitted due to diff budget/exclusion).`,
    };
  }

  return {
    verified: false,
    code: 'EVIDENCE_SNIPPET_NOT_IN_DIFF',
    reason: `No diff hunk content available to verify snippet in '${cleanPath}'.`,
  };
}
