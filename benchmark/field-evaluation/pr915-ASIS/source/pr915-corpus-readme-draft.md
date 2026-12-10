# Research skill corpus

Status: draft based on PR #915, merge `6ff3a6f14c49c3890e8ef204adc5366203104ab9`.

## Purpose

Build an offline structural corpus for skill-value research. Group related skill structures before splitting training and evaluation data. This is not a production crafting or pricing path, a replacement for NL evaluation, or a trained value model.

## Run

From the repository root with project dependencies installed, use fresh output paths. The CLI writes directly to the requested output file; it does not create parent directories.

```sh
mkdir -p /tmp/rpg-corpus-915
npx tsx scripts/research/corpus/cli.ts manifest /tmp/rpg-corpus-915/manifest.jsonl
npx tsx scripts/research/corpus/cli.ts split /tmp/rpg-corpus-915/manifest.jsonl 2 /tmp/rpg-corpus-915/folds.jsonl
npx tsx scripts/research/corpus/cli.ts audit-gold /tmp/rpg-corpus-915/manifest.jsonl
```

To audit the newly assigned folds, materialize each fold as a separate JSONL file:

```sh
python3 - <<'PY'
import json
from pathlib import Path
root = Path('/tmp/rpg-corpus-915')
with (root / 'folds.jsonl').open() as src, (root / 'fold-0.jsonl').open('w') as a, (root / 'fold-1.jsonl').open('w') as b:
    for line in src:
        row = json.loads(line)
        assert row['fold'] in (0, 1)
        (a if row['fold'] == 0 else b).write(line)
PY
npx tsx scripts/research/corpus/cli.ts audit /tmp/rpg-corpus-915/fold-0.jsonl /tmp/rpg-corpus-915/fold-1.jsonl
```

Inspect the audit JSON explicitly. Nonzero intersections are reported as data, not automatically as a failing process exit code. Preserve the revision, clean/dirty state, commands, input and output hashes, fold count and audit results alongside any downstream training or evaluation report.

## Data contract

- `schemaVersion`: `skill-corpus-v2`.
- `source`, `originId`: input origin identity; CLI rejects duplicate pairs within an input file.
- `definitionBasis`: `language-pre-solve`, `stored-input`, or null.
- `admission`: compiled or rejected with a reason code. Structural admission does not establish combat viability, production legality, or a value label. Retain rejected rows for coverage analysis; do not train on them as zero-valued skills.
- `definitionSha256`: exact definition identity where available.
- `familyHash`: `skill-family-v2`, typed canonical structural projection with numerical placeholders and normalized binder names.
- `coarseGroupId`: `skill-group-v2`, coarser structural grouping.
- `links`: explicit template, requested skeleton, paraphrase and cross-cast tag relationships as applicable.
- `features`: structural descriptors; requested numeric knobs and effect shares are distinct from stored solver-derived values. Stored numeric features are null where the implementation excludes solved values. `storedCadenceAndCostProvenance` records availability/cost-resource categories, not a value label. Review any downstream feature selection to prevent leakage.
- `fold`, `splitGroupId`: added by the split command. Union-find groups rows transitively across family, exact, coarse and link keys; groups are assigned to the least populated fold without splitting a connected component.

## Reported baseline from #915

| Metric | Reported result |
|---|---:|
| Manifest rows | 8,916 |
| Compiled rows | 7,610 |
| Family groups | 1,858 |
| Coarse groups | 600 |
| Fold sizes | 4,458 / 4,458 |
| Cross-fold family/exact/coarse/link intersections | 0 / 0 / 0 / 0 |
| Original NL AST Gold dev/test shared Family keys | 39 |

These are PR-reported results, not independently rerun here. Balanced row counts do not establish balanced distributions, complete semantic deduplication, or representative combat coverage. Zero intersections guarantee separation only for the implemented keys and supplied data. Reaudit after changing corpus inputs, projection versions, or splitting rules.

## Relationship to NL evaluation and research

Existing NL Gold dev/test remains useful for its intended regression purpose; the 39 shared structural families prevent treating it as a structure-disjoint research split without further work. The audit does not establish that a provider trained on any particular example, nor that all textual near-duplicates have been identified. Track NL generalization and prompt/data leakage in #113. Track the research corpus, runner integration and reproducibility in #146. The corpus does not yet contain validated combat-value targets; derive and validate those independently using suitable scenarios, controllers and metrics.

## References

- PR #915: https://github.com/enu3379/rpg/pull/915
- CLI: https://github.com/enu3379/rpg/blob/6ff3a6f14c49c3890e8ef204adc5366203104ab9/scripts/research/corpus/cli.ts
- Split: https://github.com/enu3379/rpg/blob/6ff3a6f14c49c3890e8ef204adc5366203104ab9/scripts/research/corpus/split.ts
- Manifest: https://github.com/enu3379/rpg/blob/6ff3a6f14c49c3890e8ef204adc5366203104ab9/scripts/research/corpus/manifest.ts
- Tests: https://github.com/enu3379/rpg/blob/6ff3a6f14c49c3890e8ef204adc5366203104ab9/test/research/corpus.test.ts

Draft limitation: commands were checked against the merged CLI source, not executed. Proposed repository destination: `scripts/research/corpus/README.md`.
