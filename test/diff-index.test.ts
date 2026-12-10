import { describe, expect, it } from 'vitest';
import { buildDiffIndex, verifyCitationAgainstDiff } from '../src/verifier/diff-index.js';

const SAMPLE_DIFF = `diff --git a/src/sim/combat.ts b/src/sim/combat.ts
index 1111111..2222222 100644
--- a/src/sim/combat.ts
+++ b/src/sim/combat.ts
@@ -10,4 +10,6 @@ export function resolveBasicAttack(ctx: CombatCtx) {
   const target = ctx.target;
-  return applyDamage(target, ctx.damage);
+  if (!hasLineOfEffect(ctx.world, ctx.origin, target.pos)) {
+    return null;
+  }
+  return applyDamage(target, ctx.damage);
 }
diff --git a/test/combat-line-of-effect.test.ts b/test/combat-line-of-effect.test.ts
new file mode 100644
index 0000000..3333333
--- /dev/null
+++ b/test/combat-line-of-effect.test.ts
@@ -0,0 +1,4 @@
+import { expect, test } from 'vitest';
+test('blocks melee through wall', () => {
+  expect(resolveBasicAttack(blockedCtx)).toBeNull();
+});
`;

describe('DiffIndex & Citation Verification', () => {
  const index = buildDiffIndex(
    [
      { path: 'src/sim/combat.ts', status: 'modified', additions: 4, deletions: 1 },
      { path: 'test/combat-line-of-effect.test.ts', status: 'added', additions: 4, deletions: 0 },
    ],
    SAMPLE_DIFF,
  );

  it('verifies real diff hunks and test presence', () => {
    expect(index.hasTestChanges).toBe(true);
    expect(index.commentOnlyRatio).toBe(0);

    const ok = verifyCitationAgainstDiff(
      index,
      'src/sim/combat.ts',
      'if (!hasLineOfEffect(ctx.world, ctx.origin, target.pos))',
    );
    expect(ok.verified).toBe(true);
  });

  it('rejects fabricated file paths', () => {
    const bad = verifyCitationAgainstDiff(index, 'src/sim/nonexistent.ts', 'hasLineOfEffect');
    expect(bad.verified).toBe(false);
    expect(bad.code).toBe('EVIDENCE_PATH_NOT_IN_DIFF');
  });

  it('rejects fabricated code snippets inside a real changed file', () => {
    const bad = verifyCitationAgainstDiff(
      index,
      'src/sim/combat.ts',
      'export function inventedShieldBypass() { return 42; }',
    );
    expect(bad.verified).toBe(false);
    expect(bad.code).toBe('EVIDENCE_SNIPPET_NOT_IN_DIFF');
  });

  it('computes high commentOnlyRatio on comment-cleanup diffs', () => {
    const commentDiff = `diff --git a/src/foo.ts b/src/foo.ts
@@ -1,5 +1,1 @@
-// Old stopgap comment explaining workaround
-// Another comment line
-/* block comment */
-// Fourth comment
 export const x = 1;
`;
    const idx = buildDiffIndex(
      [{ path: 'src/foo.ts', status: 'modified', additions: 0, deletions: 4 }],
      commentDiff,
    );
    expect(idx.commentOnlyRatio).toBe(1);
    expect(idx.hasTestChanges).toBe(false);
  });
});
