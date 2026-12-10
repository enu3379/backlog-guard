# Backlog Guard Report — PR #906 (post-merge)

- **Repository:** `enu3379/rpg`
- **PR Title:** fix(combat): END fires only from a created unit's own normal end
- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 11 files (+76/-77), CI=`GREEN`, testsTouched=true, commentRatio=0.041
- **Retrieval Compression:** 14 candidates selected from 77 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 11/11 verified (0 unverified) | Quotes 14/14 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=38,455 (cached=0), output=2,648, total=41,103, latency=46.4s

> **PR Intent:** PR #906 makes END depend on a normal termination recorded by a created unit. CAST END waits for the referenced stage to finish and fires once at that stage's latest recorded endpoint, ordered by tick and then attack ID. The regression changes cover empty and cancelled chains, blocked dashes, and returning projectile cancellation. The PR also adds last-hop coverage for area and bolt chains. Dev CI Gate passed.

## Keep Open — Partial Progress / Remaining Requirements (2)

### `issue:904` — [Combat] 회귀 투사체의 적중 없는 정상 종료를 미적중(EXPIRE)으로 볼지 결정
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** The PR consolidates projectile END reporting and adds coverage for owner loss versus host cancellation. The broader returning-projectile EXPIRE policy and its regression matrix remain open.
- **Requirements:**
  - **NOT_MET** (quote:OK): "회귀 투사체의 적중 없는 정상 종료를 미적중(EXPIRE)으로 볼지 정합니다." — The owner-loss exception remains in the endpoint expression. The change does not establish the broader rule for hitless normal termination. | Evidence: `src/sim/runtime-effects.ts` (verified)
  - **NOT_MET** (quote:OK): "소유자 소실은 시전자 사망·이탈 정책(별도 이슈)과 함께 정합니다." — The regression preserves the current owner-loss behavior while the shared death and departure policy remains open in #905. | Evidence: `test/returning-projectile.test.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "결정한 규칙이 투사체 종류와 무관하게 하나의 분기로 표현됩니다." — Persistent projectiles now share the END reporting call after the host-cancellation check. The endpoint expression retains a return-specific exception pending the policy decision. | Evidence: `src/sim/runtime-effects.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "벽, 수명, 소유자 소실 각각에 대해 END와 EXPIRE 발동 여부를 고정하는 테스트를 둡니다." — The updated test asserts END count and the absence of a miss endpoint for owner loss and host cancellation. The supplied evidence does not cover the requested wall and lifetime outcomes. | Evidence: `test/returning-projectile.test.ts` (verified)
- **Remaining Work:**
  - [ ] Decide how hitless returning projectile termination maps to EXPIRE, coordinating owner loss with #905.
  - [ ] Encode the resulting rule in the shared projectile termination branch and verify END and EXPIRE for wall collision, lifetime exhaustion, and owner loss.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 904 --repo enu3379/rpg --body "PR #906 partially addressed this issue. Remaining: Decide how hitless returning projectile termination maps to EXPIRE, coordinating owner loss with #905.; Encode the resulting rule in the shared projectile termination branch and ve"
```

### `issue:748` — [Skill validity] 단일 CastPlan 검증 권위 및 V2/V3 잔여 경로 감사
- **Channel:** `implicit_retrieval` | **Confidence:** 92%
- **Summary:** PR #906 advances the lifecycle preservation requirement by separating forced cancellation from a created unit's normal END and by preserving the distinction between END and EXPIRE. The CastPlan authority audit remains open. PR #895 is relevant prior validation work, but its supplied summary does not establish completion of the audit.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "현행 상태형/전달형 종료의 의미 보존을 검증한다: 자연 만료 vs 소모·교체·cleanse·부모 종료·취소, 신규 적용 vs 갱신·stack, 원인/소유권, proc/재귀·cast budget, 가격/실행 parity." — CAST END uses the referenced stage's own recorded endpoint, and chain and projectile regressions cover cancellation. The remaining status lifecycle and parity cases are outside the evidence supplied for this PR. | Evidence: `src/sim/composite-stage-events.ts` (verified), `test/chain-runtime.test.ts` (verified)
  - **MET** (quote:OK): "END와 EXPIRE를 동일 의미로 취급하지 않는다." — The changed projectile path can report END without a miss endpoint, and the owner-loss case asserts that distinction. | Evidence: `src/sim/runtime-effects.ts` (verified), `test/returning-projectile.test.ts` (verified)
  - **OUT_OF_SCOPE** (quote:OK): "실제 진입점/브랜치/소비자 기준으로 V2와 V3 표현, adapter, 검증·측정·캐스팅의 호출 그래프와 각각 필요한 의미 차이를 확인한다." — The runtime END changes do not trace representation consumers or validation and measurement entry points.
  - **OUT_OF_SCOPE** (quote:OK): "정당한 독립 요구가 없다면 단일 표현·검증 authority로 수렴하고 호환 wrapper/레거시 타입/이중 변환을 제거한다." — The conditional consolidation depends on the consumer and migration audit.
  - **OUT_OF_SCOPE** (quote:OK): "계획 검증 여부와 평가용 의도적 비정상 fixture를 구별한다." — The changed fixtures exercise runtime event behavior. Validation state and the pricing and evaluation boundaries are separate work.
  - **OUT_OF_SCOPE** (quote:OK): "242건을 원인별로 분류하고, 테스트 fixture의 의미 오류와 제품 validator 오류를 분리하여 고친다." — The supplied changes and CI summary do not reproduce or classify the reported validation cases.
  - **OUT_OF_SCOPE** (quote:OK): "현행 dev에서 재현 및 분류, 타입/런타임 경계 테스트, 올바른 플랜과 거절 플랜 양방향 회귀, 저장/로드/craft/가격/실행 parity, 동일 시드 deterministic 결과." — The green gate supports the END regression changes. It does not establish the audit's acceptance matrix.
  - **OUT_OF_SCOPE** (quote:OK): "단일 표현 감사에서 실제 소비자·저장/평가 fixture를 조사하고 불필요한 구형 트리거/확률/거절 경로를 제거한다." — The diff removes END fallback paths in the composite runtime. The legacy trigger consumer audit remains outstanding.
- **Remaining Work:**
  - [ ] Map V2 and V3 callers and saved-data consumers, then decide representation and migration needs and remove obsolete paths where supported.
  - [ ] Reproduce and classify the reported validation cases, distinguish intentional invalid fixtures, and enforce validation at pricing and evaluation boundaries.
  - [ ] Complete the validation and parity acceptance matrix and audit remaining legacy lifecycle consumers and status transitions.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 748 --repo enu3379/rpg --body "PR #906 partially addressed this issue. Remaining: Map V2 and V3 callers and saved-data consumers, then decide representation and migration needs and remove obsolete paths where supported.; Reproduce and classify the reported valid"
```

## Mentioned Only / No Backlog Action (1)

### `issue:905` — [Design][Combat] 시전자 사망·이탈 시 이미 나간 공격의 유지·취소와 END 정책
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** PR #906 defines END behavior once forced cancellation occurs. The decision about whether caster death or departure cancels already released attacks remains with #905.
- **Requirements:**
  - **OUT_OF_SCOPE** (quote:OK): "시전자 사망과 이탈 각각에 대해, 이미 나간 공격의 유지·취소와 END 발동 여부를 정한 규칙 하나를 모든 유형에 적용합니다." — The PR explicitly leaves attack retention on caster death unchanged. The projectile change consumes the host's cancellation decision. | Evidence: `src/sim/runtime-effects.ts` (verified)
  - **NOT_MET** (quote:OK): "장판, 회귀 투사체, 일반 투사체, 체인 각각에 대한 테스트를 둡니다." — The updated tests exercise explicit chain cancellation and returning projectile owner loss. The requested cross-type death and departure matrix remains outstanding. | Evidence: `test/dash-attack-runtime.test.ts` (verified), `test/returning-projectile.test.ts` (verified)
- **Remaining Work:**
  - [ ] Choose and apply the death and departure policy for already released attacks across attack types.
  - [ ] Verify retention, cancellation, and END for zones, returning projectiles, ordinary projectiles, and chains under that policy.
