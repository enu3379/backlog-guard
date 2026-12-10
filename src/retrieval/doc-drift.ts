import type { BacklogItem, PrFileChange } from '../schema/index.js';
import type { DiffIndex } from '../verifier/diff-index.js';

export interface DeterministicDocDriftFinding {
  docId: string;
  docPath: string;
  docTitle: string;
  reasonKind: 'broken_deleted_path' | 'broken_renamed_path' | 'unindexed_new_doc';
  affectedPaths: string[];
  summary: string;
}

export function detectDeterministicDocDrift(
  files: PrFileChange[],
  diffIndex: DiffIndex,
  repoDocs: BacklogItem[],
): DeterministicDocDriftFinding[] {
  const findings: DeterministicDocDriftFinding[] = [];
  const prTouchedDocPaths = new Set(files.map((f) => f.path));

  // 1. Deleted or renamed files still cited in existing markdown docs (and the doc itself wasn't updated)
  for (const doc of repoDocs) {
    if (doc.source !== 'repo_doc' || !doc.docPath) continue;
    // Skip historical audit snapshots unless explicitly active
    if (doc.state === 'SNAPSHOT') continue;

    const brokenDeleted: string[] = [];
    const brokenRenamed: string[] = [];

    for (const cited of doc.citedPaths) {
      if (diffIndex.deletedPaths.has(cited)) {
        brokenDeleted.push(cited);
      } else if (diffIndex.renamedPaths.has(cited)) {
        brokenRenamed.push(`${cited} -> ${diffIndex.renamedPaths.get(cited)}`);
      }
    }

    if (brokenDeleted.length > 0 && !prTouchedDocPaths.has(doc.docPath)) {
      findings.push({
        docId: doc.id,
        docPath: doc.docPath,
        docTitle: doc.title,
        reasonKind: 'broken_deleted_path',
        affectedPaths: brokenDeleted,
        summary: `Doc '${doc.docPath}' still references ${brokenDeleted.length} file(s) deleted by this PR: ${brokenDeleted.join(', ')}`,
      });
    }

    if (brokenRenamed.length > 0 && !prTouchedDocPaths.has(doc.docPath)) {
      findings.push({
        docId: doc.id,
        docPath: doc.docPath,
        docTitle: doc.title,
        reasonKind: 'broken_renamed_path',
        affectedPaths: brokenRenamed,
        summary: `Doc '${doc.docPath}' still references ${brokenRenamed.length} renamed file(s): ${brokenRenamed.join(', ')}`,
      });
    }
  }

  // 2. Newly added markdown docs under docs/ not referenced in docs/README.md or AGENTS.md
  const newDocs = files.filter(
    (f) => f.status === 'added' && f.path.startsWith('docs/') && f.path.endsWith('.md'),
  );
  const indexDoc = repoDocs.find((d) => d.docPath === 'docs/README.md');
  if (newDocs.length > 0 && indexDoc && !prTouchedDocPaths.has('docs/README.md')) {
    const unindexed = newDocs
      .map((f) => f.path)
      .filter((p) => {
        const rel = p.replace(/^docs\//, '');
        return !indexDoc.body.includes(rel) && !indexDoc.body.includes(p);
      });
    if (unindexed.length > 0) {
      findings.push({
        docId: indexDoc.id,
        docPath: indexDoc.docPath!,
        docTitle: indexDoc.title,
        reasonKind: 'unindexed_new_doc',
        affectedPaths: unindexed,
        summary: `New documentation file(s) added (${unindexed.join(', ')}) but 'docs/README.md' was not updated to index them.`,
      });
    }
  }

  return findings;
}
