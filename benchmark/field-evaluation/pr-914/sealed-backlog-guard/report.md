# Backlog Guard Report — PR #914 (post-merge)

- **Repository:** `enu3379/rpg`
- **PR Title:** [Research] 오프라인 연구 러너와 6-arm 짝 비교 E2E
- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 13 files (+2657/-8), CI=`GREEN`, testsTouched=true, commentRatio=0.082
- **Retrieval Compression:** 14 candidates selected from 77 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 16/16 verified (0 unverified) | Quotes 9/9 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=42,424 (cached=0), output=2,710, total=45,134, latency=35.3s

> **PR Intent:** PR #914 adds an offline Combat Lab runner for unpriced canonical V3 skill arms, with paired seeds, rejection classification, versioned run records, replay artifacts, and paired analysis. The six-arm E2E reproduced all 520 rows across two runs. Dev CI Gate passed. The CRN diagnostic measured 29 basic-attack critical-hit mismatches across 353 comparisons.

## Keep Open — Partial Progress / Remaining Requirements (2)

### `issue:146` — [Refactor][Eval] 던전 비교 실험의 최소 재현성 및 구형 사냥 CI 제거
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** PRs #911 and #912 supply Combat Lab provenance, replay verification, HERO skill operation, and selectable monster attacks. PR #914 uses those capabilities for a reproducible, same-condition comparison with preserved evidence and death outcomes. The experiment uses unpriced V3 arms, and the legacy tooling cleanup remains outstanding.
- **Requirements:**
  - **MET** (quote:OK): "공정한 동일 조건 비교, 재현 가능성, 실패/사망 포함, 근거 보존" — Within each pilot, the E2E paired eligible runs by seed and reported zero non-treatment hash mismatches. It retained 220 deaths and 80 rejected rows, reproduced all 520 rows, and matched the replay digest. The CLI persists row, scenario, and manifest evidence. | Evidence: `scripts/research/runner/run.ts` (verified), `scripts/research/runner/run.ts` (verified), `scripts/research/runner/cli.ts` (verified), `scripts/research/runner/cli.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "같은 질문 내 동일 revision, 실제 정식 제작 스킬/가격 기준, 같은 비처리 입력(던전/seed/초기 성장·장비·숙련·자원·플레이 정책)으로 A/B 비교." — The runner captures source revision and uses a shared scenario, character, and seed list for its arms. The reported E2E deliberately bypasses production crafting and pricing and does not establish the comparison in a representative dungeon. | Evidence: `scripts/research/runner/cli.ts` (verified), `scripts/research/runner/spec.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "유효한 무결성/paired 비교 계약과 사냥 전용 스키마를 분리한다." — The new runner provides paired evidence under a separate research schema. The changed-file list contains no removal of the old class-dominance scripts or production promotion dependencies. The supplied #685 comment reports earlier dev-side workflow removal in #852 and describes the remaining promotion dependency. | Evidence: `scripts/research/runner/run.ts` (verified), `package.json` (verified)
- **Remaining Work:**
  - [ ] Run and preserve a same-condition comparison in a representative dungeon using actual production-crafted skills and the production price basis.
  - [ ] Complete the legacy class-dominance CLI and verifier cleanup after the promotion dependency is cleared, preserving applicable integrity checks and aligning gate wiring, tests, and docs with the retired path.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 146 --repo enu3379/rpg --body "PR #914 partially addressed this issue. Remaining: Run and preserve a same-condition comparison in a representative dungeon using actual production-crafted skills and the production price basis.; Complete the legacy class-dominance"
```

### `issue:421` — [Product][Sandbox] 공개 스킬 제작·전투 체험판 및 로컬 Headless 실험 경로
- **Channel:** `implicit_retrieval` | **Confidence:** 97%
- **Summary:** The new CLI advances the local headless experiment path with canonical skill execution, metrics and reproducibility artifacts. It accepts authored definitions and leaves the public sandbox flow and shared production crafting and pricing contract outstanding.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "개발자·AI 에이전트가 브라우저/HTTP/DOM 없이 로컬에서 정식 스킬을 만들고 전투를 실행·측정·재현할 수 있는 경로를 유지·정리한다." — The CLI exposes local run, analyze, and compare commands and accepts canonical V3 definitions. This PR verifies execution, measurement, and repeatability, while the new runner starts after skill creation. | Evidence: `scripts/research/runner/cli.ts` (verified), `scripts/research/runner/spec.ts` (verified)
  - **PARTIALLY_MET** (quote:OK): "세 환경은 같은 canonical 제작/가격/검증/전투 의미를 공유하며 UI·실험 편의를 위해 두 번째 엔진을 만들지 않는다." — The runner reuses the Combat Lab batch engine and canonical skill adapter. Its E2E bypasses production pricing, so cross-environment crafting and pricing parity remains unverified. | Evidence: `scripts/research/runner/run.ts` (verified), `scripts/research/runner/run.ts` (verified)
  - **NOT_MET** (quote:OK): "기존 sandbox 모드에서 첫 화면→빠른 스킬 제작(직접 입력/폼 및 자연어)→읽어볼 수 있는 스킬 설명·위력/쿨/마나→장착→직접 전투의 짧은 흐름." — The PR changes the offline research path and Lab internals. The public sandbox flow and multi-user isolation are outside the changed files.
- **Remaining Work:**
  - [ ] Verify that the local headless authoring-to-combat flow uses the same canonical crafting, pricing, and validation semantics as the product paths.
  - [ ] Complete and verify the public sandbox craft-to-equip-to-combat flow, including session and visitor data isolation before public access.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 421 --repo enu3379/rpg --body "PR #914 partially addressed this issue. Remaining: Verify that the local headless authoring-to-combat flow uses the same canonical crafting, pricing, and validation semantics as the product paths.; Complete and verify the public sa"
```

## Mentioned Only / No Backlog Action (1)

### `issue:913` — [Eval][Sim] 월드 RNG 단일 스트림이라 같은 seed 짝 비교에 공통 난수가 성립하지 않는다
- **Channel:** `explicit_ref` | **Confidence:** 100%
- **Summary:** The runner adds CRN diagnostics and measures the existing divergence. The world RNG behavior that causes the defect is unchanged.
- **Requirements:**
  - **NOT_MET** (quote:OK): "목적별 스트림을 분리합니다(치명타, 조준, 타깃, WIL, 체인, 반응). 또는 sigma가 0이면 gaussian을 소비하지 않는 등, 처치가 무관한 추첨 순서를 바꾸지 않는 계약을 정합니다." — The analysis records mismatches between arms. The reported dummy-arm result still shows 29 mismatches across 353 basic-attack hit comparisons. | Evidence: `scripts/research/runner/analyze.ts` (verified)
  - **NOT_MET** (quote:OK): "위 재현 1에서 통제와 처치의 기본공격 치명타 패턴이 같아짐을 테스트로 고정합니다." — The E2E config compares a zero-effect arm and a shield arm against the control. The evidence demonstrates divergence and does not establish the required equality regression for reproduction 1. | Evidence: `scripts/research/runner/specs/e2e-six-arms.analysis.json` (verified)
  - **NOT_MET** (quote:OK): "결정성 digest와 골든 테스트를 갱신하는 범위를 명시합니다." — The replay digest result verifies repeatability with the current RNG behavior. The supplied evidence contains no digest or golden-test migration scope for an RNG contract change.
- **Remaining Work:**
  - [ ] Choose and implement a world RNG contract that preserves unrelated draws across arms.
  - [ ] Add the basic-attack critical-hit pattern equality regression for reproduction 1 and specify the digest and golden-test update scope.

## Suggested New Follow-Up Issues (1)

- **Make the CAST_NEAREST cooldown variant observable in the six-arm E2E** — The analysis plan includes a cooldown variant, but the reported CAST_NEAREST run never cast it a second time. Use a scenario and variant that produce repeated casts, then verify the realized cast interval and the one-parameter check.
