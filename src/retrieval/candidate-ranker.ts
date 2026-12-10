import type { BacklogItem, PrSnapshot } from '../schema/index.js';

export interface RankedCandidate {
  item: BacklogItem;
  channel: 'explicit_ref' | 'implicit_retrieval';
  score: number;
  signals: string[];
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'when',
  'only',
  'not',
  'are',
  'was',
  'were',
  'have',
  'has',
  'been',
  'will',
  'should',
  'must',
  'can',
  'src',
  'test',
  'tests',
  'index',
  'types',
  'utils',
  'spec',
  'feat',
  'fix',
  'refactor',
  'chore',
  'docs',
  'perf',
  'impl',
  'pr',
  'issue',
  'dev',
  'master',
  'true',
  'false',
  'const',
  'return',
  'import',
  'export',
  'function',
]);

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  // Split camelCase / PascalCase / snake_case / kebab-case + keep Korean words
  const expanded = text.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  const raw = expanded.toLowerCase().match(/[a-z0-9]+|[가-힣]{2,}/g) ?? [];
  for (const tok of raw) {
    if (tok.length < 2) continue;
    if (/^\d+$/.test(tok)) continue;
    if (STOPWORDS.has(tok)) continue;
    tokens.push(tok);
  }
  return tokens;
}

/** Extract high-signal code identifiers (camelCase/PascalCase/snake_case >= 6 chars) */
function extractCodeSymbols(text: string): Set<string> {
  const symbols = new Set<string>();
  const matches = text.match(/\b[A-Za-z][A-Za-z0-9_]{5,}\b/g) ?? [];
  for (const m of matches) {
    const hasCamel = /[a-z][A-Z]/.test(m);
    const hasUnderscore = m.includes('_');
    if (hasCamel || hasUnderscore) {
      symbols.add(m.toLowerCase());
    }
  }
  return symbols;
}

function extractPathStems(paths: string[]): Set<string> {
  const stems = new Set<string>();
  for (const p of paths) {
    const parts = p.split('/').filter(Boolean);
    for (const part of parts) {
      const clean = part.replace(/\.(?:ts|tsx|mjs|cjs|js|json|md|yml|yaml)$/, '').toLowerCase();
      if (clean.length >= 3 && !STOPWORDS.has(clean)) {
        stems.add(clean);
      }
    }
  }
  return stems;
}

export interface RetrievalOptions {
  maxImplicitIssues?: number;
  maxExplicitIssues?: number;
  maxDocs?: number;
  minImplicitScore?: number;
}

export function retrieveCandidates(
  snapshot: PrSnapshot,
  options: RetrievalOptions = {},
): RankedCandidate[] {
  const maxImplicitIssues = options.maxImplicitIssues ?? 8;
  const maxExplicitIssues = options.maxExplicitIssues ?? 16;
  const maxDocs = options.maxDocs ?? 4;
  const minImplicitScore = options.minImplicitScore ?? 3.5;

  const { pr, openIssuesAtTime, repoDocsAtTime, recentMergedPrs } = snapshot;

  const prFiles = pr.files.map((f) => f.path);
  const prFileSet = new Set(prFiles);
  const prPathStems = extractPathStems(prFiles);
  const prHeaderText = `${pr.title}\n${pr.body}\n${prFiles.join(' ')}`;
  // Include diff headers & added/removed symbols (capped for speed)
  const diffSample = pr.diff.slice(0, 35_000);
  const prSymbols = extractCodeSymbols(`${prHeaderText}\n${diffSample}`);
  const prTokens = new Set(tokenize(`${prHeaderText}\n${diffSample.slice(0, 12_000)}`));
  const prTitleTokens = new Set(tokenize(pr.title));
  const explicitSet = new Set(pr.explicitIssueRefs);

  // Recent sibling PRs that touched the same issues
  const recentIssueCounts = new Map<number, number>();
  for (const rp of recentMergedPrs) {
    for (const num of rp.mentionedIssues) {
      recentIssueCounts.set(num, (recentIssueCounts.get(num) ?? 0) + 1);
    }
  }

  // Document frequency for IDF weighting across all open issues + docs
  const allItems = [...openIssuesAtTime, ...repoDocsAtTime];
  const docFreq = new Map<string, number>();
  const itemTokenSets = new Map<string, Set<string>>();
  for (const item of allItems) {
    const toks = new Set(tokenize(`${item.title}\n${item.body.slice(0, 3000)}`));
    itemTokenSets.set(item.id, toks);
    for (const t of toks) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  }
  const N = Math.max(1, allItems.length);

  const explicitCandidates: RankedCandidate[] = [];
  const implicitIssueCandidates: RankedCandidate[] = [];
  const docCandidates: RankedCandidate[] = [];

  for (const item of allItems) {
    const signals: string[] = [];
    let score = 0;

    const isExplicit =
      item.source === 'github_issue' &&
      item.issueNumber !== undefined &&
      explicitSet.has(item.issueNumber);

    // 1. Exact file path overlap
    let exactPathHits = 0;
    for (const cp of item.citedPaths) {
      if (prFileSet.has(cp)) exactPathHits++;
    }
    // Also check if PR file basename appears in item body
    const itemBodyLower = `${item.title}\n${item.body}`.toLowerCase();
    for (const pf of prFiles) {
      if (itemBodyLower.includes(pf.toLowerCase())) exactPathHits++;
    }
    if (exactPathHits > 0) {
      const pts = Math.min(18, exactPathHits * 6);
      score += pts;
      signals.push(`exact_path_hits=${exactPathHits}`);
    }

    // 2. Code symbol overlap (huge signal for implicit bug/refactor links like OrbitMeasurementGrant, lineOfEffect)
    const itemSymbols = extractCodeSymbols(`${item.title}\n${item.body.slice(0, 4000)}`);
    const symbolHits: string[] = [];
    for (const sym of itemSymbols) {
      if (prSymbols.has(sym)) symbolHits.push(sym);
    }
    if (symbolHits.length > 0) {
      const pts = Math.min(20, symbolHits.length * 7);
      score += pts;
      signals.push(`symbol_hits=${symbolHits.slice(0, 3).join(',')}`);
    }

    // 3. Directory/file stem overlap
    const itemStems = extractPathStems(item.citedPaths);
    let stemHits = 0;
    for (const st of itemStems) {
      if (prPathStems.has(st)) stemHits++;
    }
    if (stemHits > 0) {
      score += Math.min(8, stemHits * 2);
      signals.push(`path_stems=${stemHits}`);
    }

    // 4. IDF-weighted lexical overlap (title boosted 2.2x)
    const itemTokens = itemTokenSets.get(item.id) ?? new Set<string>();
    const itemTitleTokens = new Set(tokenize(item.title));
    let idfScore = 0;
    let titleMatches = 0;
    for (const tok of itemTokens) {
      if (!prTokens.has(tok)) continue;
      const df = docFreq.get(tok) ?? 1;
      const idf = Math.log(1 + N / (1 + df));
      const inBothTitles = prTitleTokens.has(tok) && itemTitleTokens.has(tok);
      if (inBothTitles) titleMatches++;
      idfScore += inBothTitles ? idf * 2.4 : itemTitleTokens.has(tok) ? idf * 1.5 : idf * 0.45;
    }
    if (idfScore > 0) {
      score += Math.min(18, idfScore);
      signals.push(`lexical=${idfScore.toFixed(1)}`);
    }
    if (titleMatches >= 2) {
      score += 3;
      signals.push(`title_overlap=${titleMatches}`);
    }

    // 5. Recent PR affinity (only minor boost)
    if (item.source === 'github_issue' && item.issueNumber && recentIssueCounts.has(item.issueNumber)) {
      score += 1.2;
      signals.push('recent_pr_activity');
    }

    if (item.source === 'repo_doc') {
      if (item.docPath && prFileSet.has(item.docPath)) {
        score += 15;
        signals.push('doc_modified_in_pr');
      }
      if (score >= minImplicitScore) {
        docCandidates.push({
          item,
          channel: 'implicit_retrieval',
          score: Number(score.toFixed(2)),
          signals,
        });
      }
      continue;
    }

    if (isExplicit) {
      explicitCandidates.push({
        item,
        channel: 'explicit_ref',
        score: Number((score + 100).toFixed(2)),
        signals: ['explicit_pr_ref', ...signals],
      });
    } else if (score >= minImplicitScore) {
      implicitIssueCandidates.push({
        item,
        channel: 'implicit_retrieval',
        score: Number(score.toFixed(2)),
        signals,
      });
    }
  }

  explicitCandidates.sort((a, b) => b.score - a.score);
  implicitIssueCandidates.sort((a, b) => b.score - a.score);
  docCandidates.sort((a, b) => b.score - a.score);

  return [
    ...explicitCandidates.slice(0, maxExplicitIssues),
    ...implicitIssueCandidates.slice(0, maxImplicitIssues),
    ...docCandidates.slice(0, maxDocs),
  ];
}
