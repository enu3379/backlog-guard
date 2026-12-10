# Backlog Guard Report — PR #915 (post-merge)

- **Repository:** `enu3379/rpg`
- **PR Title:** [Research] 구조 Family 해시와 누수 방지 코퍼스 분할
- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 8 files (+967/-0), CI=`GREEN`, testsTouched=true, commentRatio=0.065
- **Retrieval Compression:** 13 candidates selected from 77 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 3/3 verified (0 unverified) | Quotes 5/5 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=40,981 (cached=0), output=1,068, total=42,049, latency=24.1s

> **PR Intent:** PR #915 adds versioned structural Family hashes, a corpus manifest, and tooling that keeps rows connected by Family, exact definition, coarse group, or provenance links in the same fold. The PR reports zero intersections across all four keys in its two-fold partition and 39 shared Families in the original NL Gold dev/test split. Dev CI Gate passed.

## Keep Open — Partial Progress / Remaining Requirements (1)

### `issue:146` — [Refactor][Eval] 던전 비교 실험의 최소 재현성 및 구형 사냥 CI 제거
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** PR #915 delivers leakage-resistant corpus splits for the research foundation. PRs #911, #912, and #914 add run provenance and replay verification, crafted-skill operation and monster policy selection, and a six-arm paired comparison. The legacy class-dominance hunt CI and its candidate promotion integration remain concrete closure work.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "공정한 동일 조건 비교, 재현 가능성, 실패/사망 포함, 근거 보존" — The splitter keeps rows sharing any leakage key together, and the tests cover Family stability under numeric changes. The reported two-fold audit found zero shared keys. The summaries of #911 and #914 establish replay verification and paired comparisons. Coverage of failed runs and player deaths in dungeon comparison evidence is unverified in the supplied excerpts. | Evidence: `scripts/research/corpus/split.ts` (verified), `test/research/corpus.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "같은 질문 내 동일 revision, 실제 정식 제작 스킬/가격 기준, 같은 비처리 입력(던전/seed/초기 성장·장비·숙련·자원·플레이 정책)으로 A/B 비교." — #912 and #914 establish crafted-skill operation and paired comparison at the level of the supplied summaries. PR #915 records authored definitions at the pre-solve stage for structural analysis. The supplied evidence does not establish that a representative dungeon comparison uses official crafting prices and holds every listed control constant. | Evidence: `scripts/research/corpus/manifest.ts` (verified)
  - **NOT_MET** (quote:OK): "현행 제품 완료조건으로 유지하지 않는다." — The issue identifies an active conditional class-dominance evidence workflow and candidate gate hook. All eight files in #915 are corpus tooling or tests, and the supplied prior PR summaries contain no retirement of that workflow.
  - **NOT_MET** (quote:OK): "삭제할 경우 selection output/path matcher/needs/gate/test/문서까지 일관되게 정리하되, 관련 있는 검증을 대체하기 전에 우회하지 않는다." — The supplied changes leave the legacy workflow and its promotion contract untouched. No diff shows replacement coverage wired into promotion or coordinated removal of the legacy hooks.
  - **UNCERTAIN** (quote:OK): "src/experiments/continuous-hunt.ts 및 hero-budget-skills.ts의 실제 소비자(Combat Lab, test, active CLI, scripts, archive)를 전수 조사한다." — The supplied packet contains no consumer inventory for either module. The issue body ends during the experiment invariants, so any later acceptance criteria are unavailable for assessment.
- **Remaining Work:**
  - [ ] Replace the legacy hunt-specific CI checks with the applicable dungeon comparison checks, then remove the legacy workflow and reconcile candidate promotion selection, path matching, dependencies, gate logic, tests, and docs.
  - [ ] Inventory continuous-hunt and hero-budget-skills consumers before removing legacy code, and preserve active consumers.
  - [ ] Provide representative dungeon comparison evidence using official crafting and pricing, the listed matched inputs, and retained failed runs and deaths.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 146 --repo enu3379/rpg --body "PR #915 partially addressed this issue. Remaining: Replace the legacy hunt-specific CI checks with the applicable dungeon comparison checks, then remove the legacy workflow and reconcile candidate promotion selection, path matching"
```
