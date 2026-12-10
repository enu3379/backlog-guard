# Backlog Guard Report — PR #895 (post-merge)

- **Repository:** `enu3379/rpg`
- **PR Title:** Unify final skill validation and prevent unspent share refunds
- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 14 files (+99/-114), CI=`GREEN`, testsTouched=true, commentRatio=0.033
- **Retrieval Compression:** 14 candidates selected from 77 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 25/25 verified (0 unverified) | Quotes 22/22 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=40,141 (cached=17,792), output=4,819, total=44,960, latency=87.1s

> **PR Intent:** PR #895 removes the composite final-legality wrapper that enforced the analytical SVP budget, tests that budget directly as a diagnostic, and connects execution-safety tests to the current cast-safety authority. Appraisal uses the combat cadence resolver for effective reference cooldowns, and inferred effect shares no longer refund unspent power to damage. Dev CI Gate passed. The PR records a remaining dependency of action cadence and mana cost on requested power when realized effects are identical.

## Keep Open — Partial Progress / Remaining Requirements (7)

### `issue:749` — [Refactor][Valuation] M3 이후 가격·합법성·UI 기대값의 이중 권위 제거
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** The PR removes the composite SVP budget gate, aligns appraisal cooldown realization with combat, and fixes inferred-share pricing parity. Identical realized casts still have different action cycles and mana costs at different requested power levels.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "구형 모델을 production에서 써야 할 독립적 의미가 입증되지 않으면 통합/삭제하고, 의도적인 진단 지표만 별도 명명·격리한다." — The composite wrapper is deleted and its budget is exercised as a diagnostic. The issue covers additional valuation consumers, and requested power still affects cadence and mana after effect realization. | Evidence: `src/generation/composite-final-legality.ts` (verified), `test/composite-final-legality.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "M3 모델을 권위로 삼되 합법성/burst/정확한 고정 power 제약을 약화시키지 않는다." — The public appraisal regression checks both the technical cooldown floor and rejection of an effective cooldown 0.001 seconds below price. Orbit coverage exercises feasibility and Burst rejection through cast safety. The broader fixed-power contract remains open where identical realized casts receive different cadence and mana. | Evidence: `test/single-valuation-authority.test.ts` (verified), `test/single-valuation-authority.test.ts` (verified), `test/composite-orbit-pricing.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "가격·저장·실행·요약의 동일 단위/기준 parity" — Appraisal uses the shared cadence resolver. The capped-slow regression checks equal stored stages, costs, and timing for equivalent inferred and explicit shares. The supplied evidence does not establish parity across all summary and generation consumers. | Evidence: `src/skill-api/public.ts` (verified), `src/generation/numeric/effects-in-power.ts` (verified), `test/single-valuation-authority.test.ts` (verified), `test/single-valuation-authority.test.ts` (verified)
  - **MET** (quote:OK): "typecheck/lint/deadcode/Dev Gate" — The PR reports passing typecheck, lint, and deadcode, and the CI summary reports a successful Dev CI Gate.
- **Remaining Work:**
  - [ ] Resolve the concentration-curve dependency documented in the PR. With equal realized damage and 90% slow for 0.5 seconds, requested power 6, 10, and 15 yields action cycles 1, 1.3113, and 1.7561 and mana costs 20.15, 18.45, and 15.89.
  - [ ] Verify any remaining analytical production consumers in open-magnitude fitting, final verification, repricing, and summaries, and complete the issue's parity and cost measurements.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 749 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Resolve the concentration-curve dependency documented in the PR. With equal realized damage and 90% slow for 0.5 seconds, requested power 6, 10, and 15 yields action cycles 1, 1.31"
```

### `issue:748` — [Skill validity] 단일 CastPlan 검증 권위 및 V2/V3 잔여 경로 감사
- **Channel:** `explicit_ref` | **Confidence:** 98%
- **Summary:** Execution-safety tests now use the current cast-safety entry point. The V2/V3 fixture audit and lifecycle validation remain open.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "정당한 독립 요구가 없다면 단일 표현·검증 authority로 수렴하고 호환 wrapper/레거시 타입/이중 변환을 제거한다." — The PR deletes the composite final-legality wrapper and uses cast safety in the orbit gate regression. The V2/V3 representation and adapter audit still requires a decision based on actual consumers and stored data. | Evidence: `src/generation/composite-final-legality.ts` (verified), `test/composite-orbit-production-gate.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "가격/평가 경로가 무검증 플랜을 실행하지 않도록 명시적 경계를 둔다." — The tests separate the analytical budget diagnostic from the execution-safety contract. The supplied diff does not establish the validation boundary for every pricing and measurement entry point. | Evidence: `test/composite-final-legality.test.ts` (verified), `test/composite-orbit-pricing.test.ts` (verified)
  - **NOT_MET** (quote:OK): "242건을 원인별로 분류하고, 테스트 fixture의 의미 오류와 제품 validator 오류를 분리하여 고친다." — The supplied diff and CI summary contain no classification or targeted correction of the reported V3 validation cases.
  - **OUT_OF_SCOPE** (quote:OK): "현행 상태형/전달형 종료의 의미 보존을 검증한다" — The PR explicitly leaves lifecycle and cast-budget work outside its scope.
  - **PARTIALLY_MET** (quote:OK): "타입/런타임 경계 테스트, 올바른 플랜과 거절 플랜 양방향 회귀, 저장/로드/craft/가격/실행 parity, 동일 시드 deterministic 결과." — The current cast-safety path has positive orbit and Burst rejection cases. The broader V2/V3 storage and execution matrix and same-seed results are unverified in the supplied evidence. | Evidence: `test/composite-orbit-pricing.test.ts` (verified), `test/composite-orbit-pricing.test.ts` (verified)
- **Remaining Work:**
  - [ ] Reproduce and classify the 242 reported cases, including element-status mismatches, and correct fixture and validator faults according to their causes.
  - [ ] Trace V2/V3 adapters and measurement consumers, verify their validation boundaries, and use the stored-data audit to decide whether migration or V2 removal is warranted.
  - [ ] Complete lifecycle verification, including END versus EXPIRE, status reapplication, ownership, recursion, and cast budgets. Verify same-seed and storage-to-execution parity for the affected paths.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 748 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Reproduce and classify the 242 reported cases, including element-status mismatches, and correct fixture and validator faults according to their causes.; Trace V2/V3 adapters and me"
```

### `issue:410` — [Refactor][ARCH] 실제 제품 진입점과 내부 API 경계 정리
- **Channel:** `implicit_retrieval` | **Confidence:** 89%
- **Summary:** One internal helper named in the API exposure audit is removed. The public and host entry-point contract remains open.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "#410은 public/host boundary의 실제 호출 계약과 내부 API 노출을 좁히는 작업으로 한정한다." — The removed helper is one of the internal APIs named by the issue. The package-edge test also records the public appraisal dependency on cadence. The supplied diff does not show the root export inventory or resolve the public executeSkill and world-casting contracts. | Evidence: `src/generation/composite-final-legality.ts` (verified), `src/skill-api/public.ts` (verified)
- **Remaining Work:**
  - [ ] Verify actual consumers of the remaining root exports and narrow unnecessary internal solver, validation, and execution exposures.
  - [ ] Establish the supported public execution contract and its relationship to the world caster's scheduler, resource settlement, cooldown, and lifecycle responsibilities.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 410 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Verify actual consumers of the remaining root exports and narrow unnecessary internal solver, validation, and execution exposures.; Establish the supported public execution contrac"
```

### `issue:782` — 위력 비중으로 제작한 감속의 강도·지속시간 정책을 보정한다
- **Channel:** `implicit_retrieval` | **Confidence:** 96%
- **Summary:** The PR adds pricing coverage for inferred and explicit slow shares and for capped realized value. The default duration and strength-to-duration policy still require calibration.
- **Requirements:**
  - **NOT_MET** (quote:OK): "제작 사례와 플레이테스트로 기본 지속시간 및 강도를 지속시간으로 전환하는 기준을 확정합니다." — The solver change removes the damage refund. It does not change the provisional slow policy or supply playtest results. | Evidence: `src/generation/numeric/effects-in-power.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "약한 감속부터 상한에 닿는 감속까지 제작 비용, 최종 적법성, 실제 적용값이 맞는지 확인합니다." — The capped slow regression checks priced cost parity and confirms that realized value falls below the allocated share. It does not compare final legality and runtime application across the weak-to-capped range. | Evidence: `test/single-valuation-authority.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "강도나 지속시간을 직접 명시한 요청과 이미 저장된 스킬의 동작을 검증합니다." — The crafted regression explicitly states a 0.5-second duration. It does not exercise an authored strength or a previously stored definition. | Evidence: `test/single-valuation-authority.test.ts` (verified)
- **Remaining Work:**
  - [ ] Use crafting cases and playtests to decide the default duration and the strength threshold for allocating extra power to duration.
  - [ ] Compare cost, final legality, and runtime slow magnitude from weak through capped cases. Include authored strength and previously stored skills.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 782 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Use crafting cases and playtests to decide the default duration and the strength threshold for allocating extra power to duration.; Compare cost, final legality, and runtime slow m"
```

### `issue:14` — [Design][Skill] 무기 교체 호환성 및 다중 원천 스케일링 일반화
- **Channel:** `implicit_retrieval` | **Confidence:** 93%
- **Summary:** Reference appraisal now shares combat's cadence resolver. Weapon compatibility, multi-source scaling, and combat-value acceptance remain open.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "기존 resolveSkillCadence 및 source snapshot, geometry binding을 우선 재사용한다." — Appraisal reuses the existing resolver with the reference basis. This covers effective cooldown realization in appraisal, one part of the source-binding contract. | Evidence: `src/skill-api/public.ts` (verified)
  - **NOT_MET** (quote:OK): "동일한 투자·성장·장비 품질 수준에서 호환 무기 간 종합 전투 가치가 동등한 수준이어야 한다." — The effective-cooldown regression does not compare compatible weapons at equivalent investment levels.
  - **OUT_OF_SCOPE** (quote:OK): "무기 교체 호환성을 확대하고 물리·마법 복합 스케일링을 공통 스킬 시스템에서 지원하는 방향에 동의했다." — The PR changes reference appraisal and share accounting. Weapon eligibility and physical/magical scaling are outside those changes.
- **Remaining Work:**
  - [ ] Complete weapon-swap compatibility and the common source contract for damage, geometry, cadence, and costs. Carry mixed physical and magical scaling through the follow-on design.
  - [ ] Compare actual combat value across compatible weapons at equivalent investment and use the results to determine acceptable variation.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 14 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Complete weapon-swap compatibility and the common source contract for damage, geometry, cadence, and costs. Carry mixed physical and magical scaling through the follow-on design.; "
```

### `issue:85` — [Design][Skill] 희소한 사용 기회를 대가로 하는 궁극기·특수기 및 공통 Availability
- **Channel:** `implicit_retrieval` | **Confidence:** 89%
- **Summary:** Public appraisal now honors an explicit ordinary cooldown floor. The limited-use and consumable availability slice still requires product decisions and implementation.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "실제 설계에 필요한 cooldown floor와 availability는 명시적인 공통 정책으로 표현한다." — Appraisal honors the existing ordinary cooldown floor through the combat resolver. This verifies the ordinary floor portion of the common contract. | Evidence: `src/skill-api/public.ts` (verified), `test/single-valuation-authority.test.ts` (verified)
  - **NOT_MET** (quote:OK): "최초 vertical slice는 이 세 가지를 최소 범위에서 검증한다." — The supplied regression covers ordinary availability. It does not establish a vertical slice for limited-use and consumable policies.
  - **OUT_OF_SCOPE** (quote:OK): "공통 가치 평가와 던전 플레이테스트로 다시 결정한다." — The PR leaves balance constants outside its scope and presents no dungeon comparison of availability policies.
- **Remaining Work:**
  - [ ] Decide charge counts, recharge boundaries, and consumable entitlement semantics. Verify ordinary, limited-use, and consumable skills through the common storage, execution, and settlement paths.
  - [ ] Compare the three availability modes in representative dungeon play and settle economic caps using those results.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 85 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Decide charge counts, recharge boundaries, and consumable entitlement semantics. Verify ordinary, limited-use, and consumable skills through the common storage, execution, and sett"
```

### `issue:751` — [Refactor][Generation] 제작 스킬과 수집형 스킬북 분리 — 희귀도를 획득 카탈로그 속성으로 재정의
- **Channel:** `implicit_retrieval` | **Confidence:** 91%
- **Summary:** Removing the composite book-budget gate advances the common validation policy. Crafting and collectible acquisition still need a verified policy separation.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "제작 스킬의 공통 generation/legality policy를 SkillBook·희귀도와 분리한다." — The composite final-legality wrapper's budget check is removed, and orbit gate coverage uses cast safety. The test still supplies a SkillBook to Burst inputs, so the diff does not establish complete separation. | Evidence: `src/generation/composite-final-legality.ts` (verified), `test/composite-orbit-production-gate.test.ts` (verified)
  - **UNCERTAIN** (quote:OK): "모든 출처의 스킬은 동일한 canonical representation, 실행·검증·가격 평가 권위를 사용한다." — The supplied evidence covers public appraisal and cast safety, with no acquired-skill path comparison.
  - **OUT_OF_SCOPE** (quote:OK): "플레이어가 직접 제작한 스킬과 획득한 사전제작 스킬을 구분하고, 희귀도는 사전제작 스킬의 카탈로그·드롭·수집 관리를 위한 속성으로 한정한다." — The supplied changes do not touch reward acquisition, collectible catalogs, or crafting entitlements.
- **Remaining Work:**
  - [ ] Inventory active crafting, reward, CLI, and test consumers of rarity, SkillBook budgets, cadence ceilings, and Burst policy. Remove rarity-derived restrictions from crafted-skill policy where they remain active.
  - [ ] Separate crafted skills from acquired catalog entries, confine rarity to acquisition metadata, and verify that both paths use the common validation and valuation contracts.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 751 --repo enu3379/rpg --body "PR #895 partially addressed this issue. Remaining: Inventory active crafting, reward, CLI, and test consumers of rarity, SkillBook budgets, cadence ceilings, and Burst policy. Remove rarity-derived restrictions from crafted-skill p"
```
