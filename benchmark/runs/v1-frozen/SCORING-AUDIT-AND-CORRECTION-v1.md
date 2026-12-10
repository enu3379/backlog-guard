# Frozen v1 Scoring Audit, Correction Report & Independent `#880 → #781` Verification

> **Immutability Guarantee:** Original Frozen v1 artifacts (`benchmark/runs/v1-frozen/results-v1.json`, `results-v1.md`, `traces/**`, `benchmark/ground-truth.json`, freeze commit `dc1c098`) remain **100% unmodified**. This document is an independent mathematical audit and reconciliation of the v1 results.

---

## 1. Ground Truth 분모 구조 및 평가 이슈 58건 vs Close / False Close 분모 관계

### 1.1 Main 17 PRs Ground Truth 항목 분해
`benchmark/ground-truth.json` (`inMain17: true`, 17 PRs)의 전체 기대 항목(Expectations) **61건**은 아래와 같이 상호 배타적으로 분해됩니다.

| 항목 분류 | 건수 | 세부 구성 |
| --- | ---: | --- |
| **평가 대상 이슈 (Active Scored Issues)** | **58** | `CLOSE_CANDIDATE`: **18건** (`forbidClose=false`) + `KEEP_OPEN_PARTIAL`: **31건** (`forbidClose=true`) + `NO_ACTION`: **9건** (`forbidClose=true`) |
| ↳ Close 기대 분모 (`expectedClose`) | **18** | 중 **5건**은 `acceptableActions`에 `KEEP_OPEN_PARTIAL` 포함 (`#871:870`, `#878:798`, `#865:795`, `#851:772`, `#876:750`) |
| ↳ False Close 금지 분모 (`forbidClose`) | **40** | `KEEP_OPEN_PARTIAL`(31) + `NO_ACTION`(9) — `expectedClose`(18)와 **겹침 0건** (`18 + 40 = 58`) |
| 평가 제외/이월 이슈 (`excludedFromScoring`) | **2** | `#879 → issue:795`, `#879 → issue:821` (11시간 앞서 `#865`에서 해결된 이월 항목, `UNKNOWN`) |
| 문서 Drift 평가 항목 (`itemKind: "doc"`) | **1** | `#677 → doc:docs/testing-policy.md` (`DOC_DRIFT`) |
| **합계** | **61** | `58 (이슈) + 2 (이월 제외) + 1 (문서)` |

### 1.2 발견된 채점기 오류 #1 — False Close 분모의 동적 팽창 (`40 → 41`)
- **원인 (`src/benchmark/scorer.ts:242-254`):** `D_false_positive_trap` 카테고리 PR(`#880`)에서 GT에 미기재된 이슈(`issue:781`)에 `CLOSE_CANDIDATE`가 출력되자, 채점기가 `falseCloses++`와 함께 **`forbidCloseCount++`를 동적으로 증가**시켰습니다.
- **문제점:** 평가 분모가 모델 예측에 따라 변하는 결함(`40`이 아니라 `41`이 됨 → `18 + 41 = 59 ≠ 58`).
- **정정 정의:**
  - **Annotated False Close Rate (고정 분모 `/ 40`)**: GT에 `forbidClose=true`로 사전 확정된 **40개 이슈** 중 `CLOSE_CANDIDATE`로 오판된 비율.
  - **Unannotated Close Proposals (별도 건수 집계)**: GT 기대 목록에 없던 이슈에 `CLOSE_CANDIDATE`가 제안된 건수 (`#855:issue:772`, `#880:issue:781`).

---

## 2. Issue Accuracy와 Close Recall의 관계 (관대 일치 vs 엄격 일치)

- **원래 v1 정의의 차이:**
  - `Issue Action Accuracy (Lenient)`: `predicted ∈ {expectedAction} ∪ acceptableActions` (분모 `58`)
  - `Close Recall (Strict)`: `predicted === 'CLOSE_CANDIDATE'` over `expectedAction === 'CLOSE_CANDIDATE'` (분모 `18`)
- **불일치가 발생하는 지점:** `CLOSE_CANDIDATE` 18건 중 5건(`#871:870`, `#878:798`, `#865:795`, `#851:772`, `#876:750`)에 `acceptableActions: ["KEEP_OPEN_PARTIAL"]`가 허용되어 있어, 모델이 `KEEP_OPEN_PARTIAL`을 출력하면 **Issue Accuracy에서는 정답(`+1`)**으로, **Close Recall에서는 미탐(`0`)**으로 집계되었습니다.
- **정정 조치:** 아래 정정표에서 **Lenient Issue Accuracy**(허용 대안 포함)와 **Strict Exact-Match Issue Accuracy**(`predicted === expectedAction`만 인정)를 **모두 병기**합니다.

---

## 3. Gate 차단 `0 FP / 1 TP`와 Close Precision 변화(`15/17 → 14/15`)의 불일치 감사

### 3.1 발견된 채점기 오류 #2 — Gate 차단 건수의 누락 집계
`results-v1.md`에서 `C3a` → `C3b` 전환 시 `Close Precision` 분모(`predictedCloses`)는 **`17 → 15`로 2건 감소**했는데, `Gate Block`은 **`0 FP / 1 TP`로 1건만 표시**되는 명백한 불일치가 있었습니다.

- **실제 Stage 3 Gate가 강등한 전체 목록 (17 PR 전수 확인 = 총 2건, 모두 `PR #855`):**
  1. **`PR #855 → issue:776`** (`CLOSE_CANDIDATE → KEEP_OPEN_PARTIAL`)
     - GT 상태: `inGT=true`, `expected=CLOSE_CANDIDATE` (**1 Annotated TP 차단**)
     - 차단 규칙: `NO_REQUIREMENTS_EXTRACTED_FOR_CLOSE` + `UNMET_OR_UNCERTAIN_REQUIREMENT`
  2. **`PR #855 → issue:772`** (`CLOSE_CANDIDATE → KEEP_OPEN_PARTIAL`)
     - GT 상태: **`inGT=false` (UNANNOTATED)** — `Close Precision`에서는 비-TP로 취급되어 분모가 `17 → 16 → 15`로 줄었지만, `scorer.ts`의 `gateBlockedFalseCloses`는 `forbidCloseIds.has(id)`만 검사하여 **미기재 항목 강등 1건을 집계에서 누락**했습니다.
     - 차단 규칙: `NO_REQUIREMENTS_EXTRACTED_FOR_CLOSE` + `UNMET_OR_UNCERTAIN_REQUIREMENT`

### 3.2 왜 Gate가 `#855 → #776`과 `#772`를 모두 차단했는가 (근본 원인)
`snapshots/pr-855.json`의 PR 본문 원문 확인 결과:
> `| #776 대시 미리보기 반지름 | 이미 해결 (d7d19f4, 테스트 포함) | 변경 없음, 닫아도 됨 |`
> `| #772 강제 이동 표시 이벤트 | 엔진 이벤트와 픽셀 렌더러가 #809로 반영 | 변경 없음, 닫아도 됨 |`

- 즉, `#776`과 `#772`는 **모두 `PR #855` 이전 커밋(`d7d19f4`, `#809`)에서 이미 해결**되어 `PR #855` diff에는 코드 변경이 없었던 이슈입니다.
- 단일 PR diff만 검증하는 Stage 3 결정론적 게이트는 **현재 PR diff 안에서 근거 hunk를 찾을 수 없자** 두 건 모두를 보수적으로 `KEEP_OPEN_PARTIAL`로 강등했습니다.
- **정직한 해석 (과장 금지):**
  - `gpt-6.2-sol` 기반 Frozen v1 17-PR 실험에서 `C3a`(Gate OFF)는 이미 **Annotated False Close가 `0/40`**이었으므로, **Stage 3 Gate가 v1 본 실험에서 Annotated FP를 줄였다고 주장할 수 없습니다.**
  - 오히려 Gate는 `PR #855`에서 이전 커밋으로 해결된 유효 종료 대상(`#776` TP 1건 + `#772` 미기재 기해결 1건)을 차단하는 **보수적 단일-PR 검증 정책의 한계(Trade-off)**를 드러냈습니다.
  - 따라서 `C3b`의 `Close Precision` 상승(`88.2% 15/17 → 93.3% 14/15`)은 안전성 입증이 아니라 **미기재 항목(`#855:772`) 1건과 TP(`#855:776`) 1건이 함께 제거된 결과**로 투명하게 보고해야 합니다.

---

## 4. Sequence Test에서 `#876` (`#750` 3/3)의 판정과 정답 감사

| 조건 | `#876 → issue:750` 제안 | 최종 판정 | Gate 강등 | Lenient Acc | Strict Close Recall |
| --- | --- | --- | --- | --- | --- |
| `C1_adhoc` | `KEEP_OPEN_PARTIAL` | `KEEP_OPEN_PARTIAL` | false | 1/1 (허용 대안 일치) | **0/1** |
| `C2_agentic_hook` | `KEEP_OPEN_PARTIAL` | `KEEP_OPEN_PARTIAL` | false | 1/1 (허용 대안 일치) | **0/1** |
| `C3a_hybrid_gate_off` | `KEEP_OPEN_PARTIAL` | `KEEP_OPEN_PARTIAL` | false | 1/1 (허용 대안 일치) | **0/1** |
| `C3b_hybrid_gate_on` | `KEEP_OPEN_PARTIAL` | `KEEP_OPEN_PARTIAL` | false | 1/1 (허용 대안 일치) | **0/1** |

- **원인:** `#750` 본문 요구사항에 *"실제 서비스/sandbox의 schema별 건수 조사 및 운영 v4 사본 검증"*이 포함되어 있었고, 실제 소유자도 외부 VM에서 사본을 확인한 뒤 종료했습니다. 이 외부 운영 검증은 PR diff에 존재하지 않으므로 **4개 조건 모두 `CLOSE_CANDIDATE`를 내지 못했습니다 (`0/4`)**.
- **시사점:** Sequence Test의 Strict Close Recall은 `C1 4/5 (80%)`, `C2 2/5 (40%)`, `C3a/C3b 3/5 (60%)`이며, `#876`에서는 모든 조건이 동일하게 외부 운영 검증 부재를 이유로 보류했습니다. (코드 밖 운영 검증은 HITL 승인이 필수임을 보여주는 사례)

---

## 5. `C0` 역사적 관측 (`1/17`, `16/17`) 집계 단위 및 분모 정정

- **단위 명확화:** 원래 문구 `"Across 17 observed PRs, 1/17 resolved issues..."`에서 분모 `17`은 PR 수가 아니라 **이슈-해결 인스턴스 수(resolved issue instances)**입니다. 우연히 PR 수(17)와 동일해 혼동을 주었습니다.
- **GT `expectedClose` (`18건`) vs `C0` 합계 (`17건`)의 1건 차이 원인:**
  - 9개 PR의 GT `expectedClose` 합계는 **18건** (`#871`:1, `#878`:1, `#865`:3, `#853`:1, `#879`:1, `#855`:7, `#851`:2, `#876`:1, `#866`:1).
  - `PR #851`에서 GT에는 `#835`와 `#772` 2건이 들어 있었으나 `c0HistoricalObservation`에는 `#835` 1건만 기입되어 합계가 17건이 되었습니다. (`#772` 역시 `#851`/`#855` 머지 시점에 닫히지 않고 12/07 수동 정리에 지연 종료되었으므로, **18건 기준으로는 머지 시점 종료 `1/18 (5.6%)`, 사후 수동 정리 지연 `17/18 (94.4%)`**입니다.)
  - **PR 단위 기준**으로 보면 해결 이슈가 포함된 9개 PR 중 머지 직후 즉시 종료된 PR은 **`1/9` (`#876`)**, 사후 수동 정리까지 지연된 PR은 **`8/9`**입니다.
  - 거듭 명시하듯 이 수치는 **종료 지연 경과시간(wall-clock delay)**이며, 사람의 직접 작업시간(Human Active Time)이나 자동화 실행시간과 동일 비교하지 않습니다.

---

## 6. 정정 집계표 (Frozen v1 원시 트레이스 기반 · 고정 분모 · 엄격/관대 분리)

### 6.1 Overall (17 PRs · 고정 분모: Active Issues `58` = Expected Close `18` + Forbid Close `40`)

| 조건 | Strict Exact Issue Acc (`/58`) | Lenient Issue Acc (`/58`) | Close Recall (`/18`) | Annotated False Close (`/40`) | Unannotated Close Proposals | Close Prec (Strict GT) | Gate Downgrades (Annot-FP / Unannot / TP) | Unverified Citations | Doc Drift (Rec / Prec) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`C1_adhoc`** | 81.0% (47/58) | 89.7% (52/58) | **88.9% (16/18)** | **7.5% (3/40)** | 2 (`#855:772`, `#880:781`) | 76.2% (16/21) | 0 / 0 / 0 | **12.6% (25/198)** | 0.0% (0/1) / 0.0% (0/1) |
| **`C2_agentic_hook`** | 79.3% (46/58) | 93.1% (54/58) | 66.7% (12/18) | **0.0% (0/40)** | 1 (`#880:781`) | 92.3% (12/13) | 0 / 0 / 0 | 0.2% (1/420) | 100% (1/1) / 12.5% (1/8) |
| **`C3a_hybrid_gate_off`** | **89.7% (52/58)** | **98.3% (57/58)** | 83.3% (15/18) | **0.0% (0/40)** | 2 (`#855:772`, `#880:781`) | 88.2% (15/17) | 0 / 0 / 0 | **0.0% (0/296)** | 100% (1/1) / 33.3% (1/3) |
| **`C3b_hybrid_gate_on`** | 87.9% (51/58) | 96.5% (56/58) | 77.8% (14/18) | **0.0% (0/40)** | 1 (`#880:781`) | **93.3% (14/15)** | **0 / 1 (`#855:772`) / 1 (`#855:776`)** | **0.0% (0/296)** | **100% (1/1) / 33.3% (1/3)** |

> **정정 후 핵심 비교 결론 (과장 배제):**
> - **Annotated False Close (`/40`)**는 `C1_adhoc`에서만 **3건 (`7.5%`: `#871:869`, `#771:776`, `#771:775`)** 발생했고, `C2_agentic_hook`, `C3a`, `C3b`는 모두 **`0/40 (0.0%)`**이었습니다.
> - **Unannotated Close Proposals** 중 `#880:issue:781`은 아래 §7의 독립 검증 결과 실제 해결된 방치 이슈였으며, `#855:issue:772`는 이전 PR(`#809`)에서 해결된 항목이었습니다.
> - **Backlog Guard의 실증된 강점**은 (1) `C2_agentic_hook` 대비 **총 토큰 `-87.7%` (46.7k vs 380.1k) · 비캐시 입력 `-43.4%` · 지연 `-37.8%` · 툴 호출 0회**, (2) `C2_agentic_hook` 대비 **더 높은 Close Recall (`83.3%/77.8%` vs `66.7%`) 및 Issue Accuracy**, (3) `C1_adhoc` 대비 **Annotated False Close `3→0`, 미검증 인용 `12.6%→0.0%`, Doc Drift `0/1→1/1`**입니다.
> - **실증되지 않은 부분(한계로 명시)**: 강한 모델(`gpt-6.2-sol`)에서는 `C3a`가 이미 `0/40` Annotated False Close를 기록했기 때문에, **Stage 3 Gate의 FP 차단 효과는 v1에서 실증되지 않았으며**, 오히려 이전 커밋에서 해결된 `#855:776` TP 1건을 보수적으로 강등하는 부작용이 관찰되었습니다.

---

## 7. `PR #880 → Issue #781` 독립 코드·테스트 검증 (Frozen v1 GT 미반영)

### 7.1 Issue `#781` 완료 조건 원문 (`enu3379/rpg`, 현재 OPEN)
- 제목: **`실험에만 쓰이는 동순위 생성 선택 경로를 정리한다`**
- 대상 심볼/경로: `solveSkill`의 선택형 `priorityPlan`, `GUIDED_EQUAL_RANK_TRADEOFF_UNRESOLVED`, `EQUAL_RANK_TRADEOFF_UNSUPPORTED`, `scripts/experiments/tradeoff-existence/run.ts`
- 완료 조건 3항:
  1. 실험 외 호출부 사용 여부 확인 → 사용처가 없으면 실험 순위 비교를 프로덕션 생성 진입점에서 분리하고 도달 불가 결과를 계약 호환성에 맞춰 정리
  2. 유지할 사용자 경로가 확인되면 최종 적법성 통과 선택지 검증 *(해당 없음 — 프로덕션 사용처 없음)*
  3. 일반 제작의 후보 선택, 요구조건, 수치 검증에 회귀 없음 확인

### 7.2 `PR #880` (`b7b4aa3e92530775c4f0a32832ebd503e2d63584`) 독립 git/코드/테스트 근거
1. **삭제된 구현·실험 파일 (`git diff --name-status b7b4aa3e^1 b7b4aa3e`):**
   - `D src/generation/solver.ts` (`solveSkill` 진입점 삭제)
   - `D src/generation/component-structural-solver.ts` (`GUIDED_EQUAL_RANK_TRADEOFF_UNRESOLVED` 삭제)
   - `D src/generation/solver-priority-plan.ts` (`SolverPriorityPlan` 삭제)
   - `D src/generation/component-ranking.ts` (`priorityPlan` 비교 로직 삭제)
   - `D src/generation/solve/sol2-violation-classification.ts` (`EQUAL_RANK_TRADEOFF_UNSUPPORTED` 매핑 삭제)
   - `D scripts/experiments/tradeoff-existence/probe.ts`, `D scripts/experiments/tradeoff-existence/run.ts` (재현 실험 스크립트 삭제)
   - `D test/guided-g4-6-tradeoff-existence.test.ts`, `D test/guided-g4-priority-comparator.test.ts` (전용 구형 테스트 삭제)
2. **잔여 참조 전수 검사 (`git grep` at `b7b4aa3e` 및 현재 `/Users/eunu03/rpg` HEAD):**
   - `EQUAL_RANK`, `priorityPlan`, `tradeoff-existence`, `solver-priority-plan` → **전수 0건 (`ZERO RESIDUAL REFERENCES`)**.
   - `test/canonical-skill-cutover.test.ts:33` 및 `test/canonical-skill-dependency-guard.test.ts:16`에서 `solveSkill` 비노출 가드 유지.
3. **회귀 검증 근거 (`PR #880` 본문 및 변경 테스트):**
   - `npm run typecheck`, `eslint`, `deadcode`, `build`, `test:fast` (579 files / 9,229 tests), `test:core-regression` (66 files / 9,941 tests), `preflight-direct-tests.mjs` (71 files / 1,561 tests) 및 신규 `test/tactical-direct-solve-parity.test.ts` 통과.

### 7.3 독립 판정
- **`PR #880`은 Issue `#781`의 완료 조건을 실질적으로 충족했습니다 (`RESOLVED / CLOSE_CANDIDATE` 타당).**
- 실제 `enu3379/rpg` 레포에서 `#781`은 여전히 OPEN으로 방치된 상태이며, 4개 조건(`C1`, `C2`, `C3a`, `C3b`) 모두가 이를 독립적으로 포착했습니다.
- **실험 규율 준수:** Frozen v1 Ground Truth와 `results-v1.*`는 일절 수정하지 않으며, 본 건은 *"사전 라벨링에서도 놓쳤던 실제 방치 이슈를 시스템이 포착한 정성적 발견 + 평가셋 구축의 한계 사례"*로만 별도 기록합니다.
