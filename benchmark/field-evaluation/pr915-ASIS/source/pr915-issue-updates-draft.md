# PR #915 — issue update drafts

Merge: `6ff3a6f14c49c3890e8ef204adc5366203104ab9`. Proposed changes only; no GitHub mutations.

## #146 — KEEP_OPEN_PARTIAL

https://github.com/enu3379/rpg/issues/146

Append to current progress and remaining-work checklist, preserving existing acceptance criteria:

PR #915 added versioned structural family/coarse hashes, an offline manifest, deterministic group-wise splitting, and an intersection audit. PR-reported baseline: 8,916 rows (7,610 compiled), 1,858 families, 600 coarse groups, two 4,458-row folds, zero intersections under the four implemented key categories. This provides a structural holdout foundation, not completion of dungeon comparison, combat-value measurement, or legacy CI cleanup.

- [ ] Document the runner introduced by #914 and corpus introduced by #915 in their respective READMEs; include reproducibility commands, output contracts, rejected rows, CRN limitations, leakage boundaries and price-derived feature exclusions.
- [ ] Verify the documented commands and outputs against a fixed revision. Reuse the existing tooling; do not create a duplicate research platform.

Keep #146 open. The runner documentation draft from F01 is prior work; the new F02 deliverable is the corpus README draft.

## #113 — KEEP_OPEN_PARTIAL

https://github.com/enu3379/rpg/issues/113

Append to existing leakage/generalization acceptance criterion:

PR #915 provides `audit-gold` and reports 39 shared structural Family keys between the existing NL AST Gold dev/test partitions. The new research folds have zero intersections under family/exact/coarse/link keys. This is evidence of structural overlap and a means to audit it, not proof of provider training contamination or completion of live NL evaluation.

- [ ] Examine structural overlap in the existing NL evaluation and distinguish regression coverage from unseen-structure generalization.
- [ ] For unseen-structure evaluation, use a family-disjoint split or separately constructed evaluation set; audit prompt/example and textual/paraphrase leakage independently.

Keep the existing regression dataset unless a separate change is justified. Keep #113 open; live model accuracy, multi-turn evaluation and other acceptance criteria remain. Tool documentation is owned by #146.

## Other reviewed issues

- #820: NO_ACTION — the PR does not modify the NL authoring pipeline.
- #749: NO_ACTION — the PR does not modify pricing authority.
- CLOSE: none. New issue: none recommended.

Static review only. PR-reported metrics were not independently reproduced. No issue comment, edit, close, or repository file write was performed.
