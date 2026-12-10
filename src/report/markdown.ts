import type { BacklogGuardReport, FinalActionBucket } from '../schema/index.js';

const BUCKET_LABELS: Record<FinalActionBucket, string> = {
  CLOSE_CANDIDATE: 'Close Candidates (Verified)',
  KEEP_OPEN_PARTIAL: 'Keep Open — Partial Progress / Remaining Requirements',
  DUPLICATE_OR_SUPERSEDED: 'Duplicate / Superseded Candidates',
  FOLLOW_UP_NEEDED: 'Follow-Up Needed',
  DOC_DRIFT: 'Markdown Documentation Drift',
  NEEDS_HUMAN_REVIEW: 'Needs Human Review (Downgraded by Deterministic Gate)',
  NO_ACTION: 'Mentioned Only / No Backlog Action',
};

const BUCKET_ORDER: FinalActionBucket[] = [
  'CLOSE_CANDIDATE',
  'KEEP_OPEN_PARTIAL',
  'DOC_DRIFT',
  'NEEDS_HUMAN_REVIEW',
  'DUPLICATE_OR_SUPERSEDED',
  'FOLLOW_UP_NEEDED',
  'NO_ACTION',
];

export function renderMarkdownReport(report: BacklogGuardReport): string {
  const lines: string[] = [];

  lines.push(`# Backlog Guard Report — PR #${report.prNumber} (${report.phase})`);
  lines.push('');
  lines.push(`- **Repository:** \`${report.repo}\``);
  lines.push(`- **PR Title:** ${report.prTitle}`);
  lines.push(`- **Condition:** \`${report.condition}\` (Deterministic Gate: **${report.gateEnabled ? 'ON' : 'OFF'}**)`);
  lines.push(
    `- **PR Stats:** ${report.prMetrics.changedFiles} files (+${report.prMetrics.additions}/-${report.prMetrics.deletions}), CI=\`${report.prMetrics.ciStatus}\`, testsTouched=${report.prMetrics.hasTestChanges}, commentRatio=${report.prMetrics.commentOnlyRatio}`,
  );
  lines.push(
    `- **Retrieval Compression:** ${report.prMetrics.candidatesRetrieved} candidates selected from ${report.prMetrics.totalOpenIssuesConsidered} open issues + docs (0-token doc drifts: ${report.prMetrics.deterministicDocDrifts})`,
  );
  lines.push(
    `- **Verification Summary:** Citations ${report.verificationSummary.verifiedCitations}/${report.verificationSummary.totalCitations} verified (${report.verificationSummary.unverifiedCitations} unverified) | Quotes ${report.verificationSummary.verifiedQuotes}/${report.verificationSummary.totalRequirements} grounded | Gate downgrades: **${report.verificationSummary.downgradedCloseProposals}**`,
  );
  if (report.tokenUsage) {
    lines.push(
      `- **Token Usage (${report.tokenUsage.provider} / ${report.tokenUsage.model}):** input=${report.tokenUsage.inputTokens.toLocaleString()} (cached=${report.tokenUsage.cachedInputTokens.toLocaleString()}), output=${report.tokenUsage.outputTokens.toLocaleString()}, total=${report.tokenUsage.totalTokens.toLocaleString()}, latency=${(report.tokenUsage.latencyMs / 1000).toFixed(1)}s`,
    );
  }
  lines.push('');
  lines.push(`> **PR Intent:** ${report.prIntentSummary}`);
  lines.push('');

  for (const bucket of BUCKET_ORDER) {
    const items = report.decisions.filter((d) => d.finalAction === bucket);
    if (items.length === 0) continue;

    lines.push(`## ${BUCKET_LABELS[bucket]} (${items.length})`);
    lines.push('');
    for (const d of items) {
      const tag = d.downgradedByGate
        ? ` [DOWNGRADED from \`${d.proposedAction}\`]`
        : '';
      lines.push(`### \`${d.backlogId}\` — ${d.title}${tag}`);
      lines.push(
        `- **Channel:** \`${d.retrievalChannel}\` | **Confidence:** ${(d.confidence * 100).toFixed(0)}%`,
      );
      lines.push(`- **Summary:** ${d.summary}`);

      if (d.gateViolations.length > 0) {
        lines.push(`- **Gate Checks:**`);
        for (const v of d.gateViolations) {
          lines.push(`  - [${v.severity.toUpperCase()}] \`${v.rule}\`: ${v.detail}`);
        }
      }

      if (d.requirements.length > 0) {
        lines.push(`- **Requirements:**`);
        for (const r of d.requirements) {
          const qBadge = r.quoteVerified ? 'quote:OK' : 'quote:UNVERIFIED';
          const cSummary = r.citations
            .map((c) => `\`${c.filePath}\` (${c.verified ? 'verified' : 'UNVERIFIED'})`)
            .join(', ');
          lines.push(
            `  - **${r.status.toUpperCase()}** (${qBadge}): "${r.requirementQuote}" — ${r.rationale}${cSummary ? ` | Evidence: ${cSummary}` : ''}`,
          );
        }
      }

      if (d.remainingWork.length > 0) {
        lines.push(`- **Remaining Work:**`);
        for (const rw of d.remainingWork) {
          lines.push(`  - [ ] ${rw}`);
        }
      }

      if (d.suggestedCommands.length > 0) {
        lines.push(`- **Human-Approved Action (Read-Only Suggestion):**`);
        lines.push('```bash');
        for (const cmd of d.suggestedCommands) lines.push(cmd);
        lines.push('```');
      }
      lines.push('');
    }
  }

  if (report.newFollowUps.length > 0) {
    lines.push(`## Suggested New Follow-Up Issues (${report.newFollowUps.length})`);
    lines.push('');
    for (const fu of report.newFollowUps) {
      lines.push(`- **${fu.title}** — ${fu.reason}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
