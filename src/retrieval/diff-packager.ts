import type { PrSnapshot } from '../schema/index.js';
import type { RankedCandidate } from './candidate-ranker.js';
import { tokenize } from './candidate-ranker.js';
import { isTestFilePath } from '../verifier/diff-index.js';

interface DiffFileSection {
  path: string;
  raw: string;
  score: number;
  isTest: boolean;
  isNoisy: boolean;
}

function isNoisyFile(filePath: string): boolean {
  return (
    filePath.endsWith('package-lock.json') ||
    filePath.endsWith('debt-baseline.json') ||
    filePath.endsWith('.snap') ||
    filePath.startsWith('testdata/')
  );
}

function extractSymbols(text: string): Set<string> {
  const out = new Set<string>();
  const matches = text.match(/\b[A-Za-z][A-Za-z0-9_]{5,}\b/g) ?? [];
  for (const m of matches) {
    if (/[a-z][A-Z]/.test(m) || m.includes('_')) out.add(m.toLowerCase());
  }
  return out;
}

/**
 * Stage 1B: Candidate-Scoped Smart Diff Packager (0 LLM tokens).
 * Instead of blindly slicing unified diff alphabetically (which starves test/*.test.ts
 * at the tail), ranks each file diff by relevance to the retrieved Top-K candidates,
 * prioritizes both implementation + matching regression tests, and packs hunks within
 * a strict character budget.
 */
export function buildScopedDiff(
  snapshot: PrSnapshot,
  candidates: RankedCandidate[],
  maxTotalChars = 36_000,
): { diffText: string; includedFiles: string[]; omittedFiles: number } {
  const rawSections = snapshot.pr.diff.split(/^diff --git /m).slice(1);
  if (rawSections.length === 0) {
    return { diffText: snapshot.pr.diff.slice(0, maxTotalChars), includedFiles: [], omittedFiles: 0 };
  }

  // Build candidate relevance profile
  const candidateCitedPaths = new Set<string>();
  const candidateTextParts: string[] = [];
  for (const c of candidates) {
    for (const p of c.item.citedPaths) candidateCitedPaths.add(p);
    candidateTextParts.push(`${c.item.title}\n${c.item.body.slice(0, 2000)}`);
  }
  const candidateText = candidateTextParts.join('\n');
  const candidateTextLower = candidateText.toLowerCase();
  const candidateSymbols = extractSymbols(candidateText);
  const candidateTokens = new Set(tokenize(candidateText));

  const sections: DiffFileSection[] = [];
  for (const sec of rawSections) {
    const firstLine = sec.split(/\r?\n/, 1)[0] ?? '';
    const match = firstLine.match(/^a\/(.+?)\s+b\/(.+)$/);
    const filePath = match ? match[2]! : 'unknown';
    const isTest = isTestFilePath(filePath);
    const isNoisy = isNoisyFile(filePath);

    let score = 0;
    if (isNoisy) {
      score -= 30;
    } else {
      if (candidateCitedPaths.has(filePath) || candidateTextLower.includes(filePath.toLowerCase())) {
        score += 35;
      }
      // File path stem tokens
      const pathToks = tokenize(filePath);
      const pathOverlap = pathToks.filter((t) => candidateTokens.has(t)).length;
      score += Math.min(18, pathOverlap * 4);

      // Symbol hits inside the diff hunk itself (huge signal for matching tests & impls)
      const secSymbols = extractSymbols(sec.slice(0, 8000));
      let symHits = 0;
      for (const s of secSymbols) {
        if (candidateSymbols.has(s)) symHits++;
      }
      score += Math.min(30, symHits * 6);

      // Lexical overlap on first 4000 chars of diff
      const secToks = new Set(tokenize(sec.slice(0, 4000)));
      let lexHits = 0;
      for (const t of secToks) {
        if (candidateTokens.has(t)) lexHits++;
      }
      score += Math.min(15, lexHits * 0.8);

      // Boost test files so assertions proving requirements are NOT truncated at tail
      if (isTest) score += 12;
      // Slight preference for compact targeted diffs over massive mechanical refactors
      if (sec.length < 4000) score += 3;
    }

    sections.push({
      path: filePath,
      raw: `diff --git ${sec}`,
      score: Number(score.toFixed(2)),
      isTest,
      isNoisy,
    });
  }

  sections.sort((a, b) => b.score - a.score);

  // Interleave top impl & top test files so neither dominates 100% of the budget
  const topNonNoisy = sections.filter((s) => !s.isNoisy);
  const srcFiles = topNonNoisy.filter((s) => !s.isTest);
  const testFiles = topNonNoisy.filter((s) => s.isTest);
  const noisyFiles = sections.filter((s) => s.isNoisy);

  const ordered: DiffFileSection[] = [];
  let si = 0;
  let ti = 0;
  while (si < srcFiles.length || ti < testFiles.length) {
    // Take 2 src files then 1 test file (both sorted by candidate relevance)
    if (si < srcFiles.length) ordered.push(srcFiles[si++]!);
    if (si < srcFiles.length) ordered.push(srcFiles[si++]!);
    if (ti < testFiles.length) ordered.push(testFiles[ti++]!);
  }
  ordered.push(...noisyFiles);

  const chunks: string[] = [];
  const includedFiles: string[] = [];
  let usedChars = 0;
  let omittedFiles = 0;

  for (const sec of ordered) {
    if (usedChars >= maxTotalChars) {
      omittedFiles++;
      continue;
    }
    const perFileCap = sec.isNoisy
      ? 400
      : sec.score >= 25
        ? 4500
        : sec.isTest
          ? 3200
          : 2400;
    const remaining = maxTotalChars - usedChars;
    const cap = Math.min(perFileCap, remaining);
    if (cap < 250) {
      omittedFiles++;
      continue;
    }

    const slice =
      sec.raw.length > cap
        ? sec.raw.slice(0, cap) + `\n... [hunk truncated at ${cap} chars for ${sec.path}]\n`
        : sec.raw;
    chunks.push(slice);
    includedFiles.push(sec.path);
    usedChars += slice.length;
  }

  if (omittedFiles > 0) {
    chunks.push(
      `\n... [${omittedFiles} lower-relevance file diff(s) omitted from prompt budget; full file list is listed above]\n`,
    );
  }

  return {
    diffText: chunks.join('\n'),
    includedFiles,
    omittedFiles,
  };
}
