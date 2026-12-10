# Backlog Guard Report — PR #890 (post-merge)

- **Repository:** `enu3379/rpg`
- **PR Title:** Measure combat host capacity and reproduce cast root retention
- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 5 files (+1343/-0), CI=`GREEN`, testsTouched=false, commentRatio=0.007
- **Retrieval Compression:** 16 candidates selected from 77 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 11/11 verified (0 unverified) | Quotes 13/13 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=41,359 (cached=0), output=3,015, total=44,374, latency=38.9s

> **PR Intent:** PR #890 adds reproducible Node and Chrome combat benchmarks, a saved wall-blocked zone fixture, and paired timing evidence. The reported revalidation confirms cast-root cleanup after #894 and a passing Dev CI Gate after #900 and #902. Production capacity limits and workload policy remain open. The supplied backlog excerpts omit the acceptance criteria for explicit references #884 and #883.

## Keep Open — Partial Progress / Remaining Requirements (5)

### `issue:881` — [Perf][Safety] 시전·호스트 전체 안전 용량 실측 및 composite workload 기술 프로필 확정 (공개 서비스 전)
- **Channel:** `explicit_ref` | **Confidence:** 99%
- **Summary:** The PR delivers reproducible local measurements and cleanup checks. The production capacity decision still requires paced, multi-user measurements.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "위 대상을 측정하고 그 근거를 기록한다." — The recorded Node runs exercised eight engaged dungeon worlds for all 700 measurement ticks, and the PR reports Chrome Sandbox and local dungeon Worker checks. The PR explicitly leaves production 20 Hz pacing and multi-user validation open. Chrome's internal root, scheduler, and guard metrics are unobserved. | Evidence: `docs/operations/combat-host-capacity-evidence.json` (verified), `scripts/combat-worker-capacity.mjs` (verified)
  - **NOT_MET** (quote:OK): "측정을 근거로 composite workload 기술 프로필(시전 전체·호스트 전체 상한, 또는 상한이 필요 없다는 판단)을 확정한다." — The PR states that it leaves the safe capacity decision open.
  - **NOT_MET** (quote:OK): "프로필이 확정되면 `COMPOSITE_WORKLOAD_PROFILE_UNAVAILABLE`의 잠정 허용을 확정 정책으로 바꾼다." — The PR leaves the workload policy pending profile approval.
  - **PARTIALLY_MET** (quote:OK): "방어용 런타임 가드가 정상 게임플레이를 조용히 절단하지 않는다는 것을 확인한다." — The PR reports zero guard drops in the measured Node workload and adds strict completion checks. Browser internal guard counters and representative paced multi-user behavior remain unverified. | Evidence: `scripts/combat-host-capacity.mjs` (verified)
- **Remaining Work:**
  - [ ] Measure representative production hosts at 20 Hz with concurrent players and sustained casts, and complete the required maximum-load measurements for dungeon, Sandbox, and practice.
  - [ ] Capture or cross-check internal workload counters where browser measurements report UNOBSERVED, and verify that guards preserve normal play under the remaining workloads.
  - [ ] Approve the cast-wide and host-wide capacity profile and replace the provisional allowance with the approved policy.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 881 --repo enu3379/rpg --body "PR #890 partially addressed this issue. Remaining: Measure representative production hosts at 20 Hz with concurrent players and sustained casts, and complete the required maximum-load measurements for dungeon, Sandbox, and practice"
```

### `issue:408` — [Perf][SIM] 실측 기반 공간 질의 최적화 및 기존 공통 SpatialIndex 활용
- **Channel:** `explicit_ref` | **Confidence:** 94%
- **Summary:** The host benchmarks provide representative dungeon inputs and tick baselines for the spatial-query investigation.
- **Requirements:**
  - **NOT_MET** (quote:OK): "규모별 break-even 및 최악 밀집·큰 반경을 포함한다." — The PR provides dense and spread workload modes. The supplied results do not establish spatial-query break-even across populations and radii. | Evidence: `scripts/combat-host-capacity.mjs` (verified)
  - **PARTIALLY_MET** (quote:OK): "query 종류/호출수/전체와 후보 수/LOS/거리·sort·allocation/GC/index build/update/전체 tick p50/p95/p99·craft wall/CPU/RSS를 측정." — The benchmark records whole-tick latency for representative combat. The supplied evidence lacks per-query candidate counts, line-of-effect and sorting costs, index maintenance costs, and craft measurements. | Evidence: `scripts/combat-host-capacity.mjs` (verified)
- **Remaining Work:**
  - [ ] Profile query costs in representative dungeon, micro-probe, and CI workloads. Establish break-even by population and radius, then optimize only the paths justified by those measurements.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 408 --repo enu3379/rpg --body "PR #890 partially addressed this issue. Remaining: Profile query costs in representative dungeon, micro-probe, and CI workloads. Establish break-even by population and radius, then optimize only the paths justified by those measure"
```

### `issue:899` — CI 시간 의존성 전수 감사 및 검증 계약 정비
- **Channel:** `explicit_ref` | **Confidence:** 91%
- **Summary:** Merged fixes #900 and #902 address the timing failures encountered by #890, and the final Dev Gate passed. The supplied record still lacks the controlled runner comparison requested by the issue.
- **Requirements:**
  - **NOT_MET** (quote:OK): "같은 Linux 러너·Node·dev SHA에서 기존 500시드와 제작 Worker 요청을 단독/정상 병행 조건으로 반복한다." — The supplied runs compare different revisions or execution environments. They do not document a matched Linux runner experiment under both standalone and normal concurrent load.
  - **PARTIALLY_MET** (quote:OK): "CI의 기능 결과가 러너 속도로 바뀌지 않도록 시간 의존성을 전수 감사한다." — #900 separates runner timing from functional checks, and #902 isolates the beam loopback from the operational ACK clock and cancels pending waits on teardown. The final Gate reports 301 Integration tests and 234 execution-budget differential tests passing. The supplied material does not establish that the full audit is complete.
  - **UNCERTAIN** (quote:OK): "성능 판정은 통제된 실행에서 thread CPU를 기준으로 수행하고 process CPU, wall time, GC, peak RSS를 함께 보고한다." — The reported Gate confirms regression coverage. The supplied package contains no matched performance report with the requested counters.
- **Remaining Work:**
  - [ ] Record the same-runner, same-Node, same-SHA comparison for the existing 500-seed and crafting Worker workloads in standalone and normal concurrent conditions, including thread CPU, process CPU, wall time, GC, peak RSS, and host load.
  - [ ] Complete the audit record for host clocks, timers, and timing assertions across test and src.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 899 --repo enu3379/rpg --body "PR #890 partially addressed this issue. Remaining: Record the same-runner, same-Node, same-SHA comparison for the existing 500-seed and crafting Worker workloads in standalone and normal concurrent conditions, including thread CPU,"
```

### `issue:377` — [Perf][Engine] 실측 기반 병목 최적화 및 선택적 Rust/WASM 커널 가속 검토
- **Channel:** `explicit_ref` | **Confidence:** 96%
- **Summary:** Paired local Node and Chrome runs advance baseline measurement for engine profiling.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "현재 대표 제품 workload에서 M4 Pro Node 및 브라우저 Worker, 필요한 Linux ARM64 self-hosted/운영 대상의 cold/warm 측정." — The PR adds warm local measurements on M4 Pro and exercises product Worker bundles. The supplied evidence does not cover cold starts or the Linux ARM64 and operating targets. | Evidence: `docs/operations/combat-host-capacity-evidence.json` (verified), `scripts/combat-worker-capacity.mjs` (verified)
  - **PARTIALLY_MET** (quote:OK): "profiler 실행의 오버헤드와 실제 baseline 비교." — The paired detailed and timing-only runs compare instrumentation overhead for the sampled combat workloads. Crafting and CI workload comparisons remain open. | Evidence: `docs/operations/combat-host-capacity-evidence.json` (verified)
- **Remaining Work:**
  - [ ] Complete cold and warm baselines on the relevant Linux ARM64 and operating targets, and profile crafting and CI workloads with allocation, cache, serialization, and Worker transfer costs separated.
  - [ ] Use those profiles to select TypeScript optimizations and determine whether any remaining numeric kernel warrants a Rust/WASM comparison.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 377 --repo enu3379/rpg --body "PR #890 partially addressed this issue. Remaining: Complete cold and warm baselines on the relevant Linux ARM64 and operating targets, and profile crafting and CI workloads with allocation, cache, serialization, and Worker transfer"
```

### `issue:146` — [Refactor][Eval] 던전 비교 실험의 최소 재현성 및 구형 사냥 CI 제거
- **Channel:** `implicit_retrieval` | **Confidence:** 92%
- **Summary:** The capacity tooling provides reusable fixture provenance and verifies dungeon replay through the existing product path. The representative balance comparison and legacy hunting CI cleanup remain open in the supplied evidence.
- **Requirements:**
  - **PARTIALLY_MET** (quote:OK): "공정한 동일 조건 비교, 재현 가능성, 실패/사망 포함, 근거 보존" — Paired runs use shared inputs with fixture hashes, and the Chrome dungeon verification uses replayLocalDungeon. These runs compare instrumentation modes and do not establish a balance comparison that retains deaths and failed trials. | Evidence: `scripts/combat-worker-capacity.mjs` (verified), `scripts/combat-worker-capacity.mjs` (verified)
  - **OUT_OF_SCOPE** (quote:OK): "구형 사냥 CI 정리" — The PR adds two Knip entry points. It does not change the legacy hunting workflow or its promotion wiring. | Evidence: `knip.jsonc` (verified)
- **Remaining Work:**
  - [ ] Verify the representative dungeon balance comparison with matched inputs and retained deaths and failed trials against the recent research PRs.
  - [ ] Complete the legacy hunting CI and promotion cleanup while preserving applicable evidence checks.
- **Human-Approved Action (Read-Only Suggestion):**
```bash
gh issue comment 146 --repo enu3379/rpg --body "PR #890 partially addressed this issue. Remaining: Verify the representative dungeon balance comparison with matched inputs and retained deaths and failed trials against the recent research PRs.; Complete the legacy hunting CI and "
```
