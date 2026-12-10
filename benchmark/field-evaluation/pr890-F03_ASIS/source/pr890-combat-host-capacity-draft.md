# 전투 호스트 용량 계측 가이드

**상태:** 초안 / 측정 도구 사용 안내 (안전 용량 승인 문서 아님)

**권장 경로:** `docs/operations/combat-host-capacity.md`

근거: [PR #890](https://github.com/enu3379/rpg/pull/890), merge `4b132bfc6807813c1a4bae6a5118cdc291e5b7d0`, [기계 판독 증거](combat-host-capacity-evidence.json). 소유 이슈: #881. 성능 최적화: #408, #377.

## 목적 및 범위

- 기존 제품 Node 던전 호스트와 Chrome Sandbox/로컬 던전 Worker를 사용하여 실제 workload의 지연, 수명 회수 및 replay를 측정한다.
- 20Hz 시뮬레이션의 1틱 예산은 50ms이나, 이 도구의 순차 구동 결과는 실시간 페이싱/운영 SLA를 증명하지 않는다.
- 제품 전투 규칙, 가격 및 안전 상한을 변경하지 않는다. 운영 Linux, 실제 네트워크·프록시, 영속 계정/보상, 제작 큐 동시 부하 및 중저사양 기기는 후속 검증 대상이다.

## 실행

저장소 루트에서 실행한다. PR 본문의 재현 명령을 옮겼으며 이 초안 작성 시 독립 실행은 하지 않았다. 로컬 Node/Chrome 환경과 revision을 기록한다.

```sh
npm ci
npm run build
OUT="$(mktemp -d)"
node --import tsx scripts/combat-host-capacity.mjs scenario mixed 882 800 > "$OUT/scenario.json"
RPG_COMBAT_CAPACITY_FIXTURE="$OUT/scenario.json" node --import tsx scripts/combat-host-capacity.mjs dungeon-max-engaged mixed 882 800 --assert-clean > "$OUT/host.json"
RPG_COMBAT_CAPACITY_FIXTURE="$OUT/scenario.json" node --import tsx scripts/combat-host-capacity.mjs dungeon-max-engaged mixed 882 800 --assert-clean --timing-only > "$OUT/host-timing.json"
node scripts/combat-worker-capacity.mjs "$OUT/scenario.json" sandbox --verify > "$OUT/sandbox.json"
node scripts/combat-worker-capacity.mjs "$OUT/scenario.json" dungeon --verify > "$OUT/dungeon.json"
node scripts/combat-worker-capacity.mjs "$OUT/scenario.json" sandbox --timing-only > "$OUT/sandbox-timing.json"
```

800틱 요청은 100틱 워밍업과 700틱 측정을 포함한다. 별도 500틱 drain 및 --verify replay는 측정 밖이다. 상세/기본 계측은 같은 fixture에서 비교하고 반복 순서를 교대하여 순서 효과를 줄인다. 정상 완료와 종료 코드를 확인한다. 벽 재현은 저장 스킬 fixture를 이용한다.

```sh
env -u RPG_COMBAT_CAPACITY_FIXTURE node --import tsx scripts/combat-host-capacity.mjs single-wall zone 881 200 --assert-clean
env -u RPG_COMBAT_CAPACITY_FIXTURE node --import tsx scripts/combat-host-capacity.mjs dungeon-max-engaged saved-mixed 882 12000 --assert-clean
```

기존 #884 수정 전에는 위 두 재현에서 drain 뒤 root 1/576개가 남고 exit 1이었다. #894 이후 재검증에서는 모두 root 0, exit 0이었다. 이전 기록을 최신 결과로 덮어쓰지 않는다.

## 결과 해석

- `COMPLETE`: 요청 틱·활성 월드 수·교전 등 fixture 기준을 충족한 측정. 전체 서비스 안전 인증과 다르다.
- `INCOMPLETE`: 조기 종료, 교전/적 수 기준 미충족, drain/replay 불충족 또는 기록 절단 등. 완료된 성능 표본으로 집계하지 않는다.
- `UNOBSERVED`: 관측할 수 없는 값. 0이나 성공으로 대체하지 않는다. Chrome 내부 root·guard·스케줄러 등은 현재 제품 Worker 프로토콜에서 직접 관측되지 않는다.
- `--timing-only`: 상세 프로파일/카운터의 영향을 줄여 latency를 비교한다. 상세와 기본 측정의 목적 및 비용은 구별한다.
- latency의 p50/p95/p99/max 및 50ms 초과 수, guard drops, 활성 공격·예약·root, 실제 drain 틱, CPU/wall, RSS/GC를 함께 보고한다. Node peak RSS는 프로세스 생애 최고치이고 Chrome CPU/RSS는 Chrome 프로세스 합이므로 Worker 단독 자원으로 해석하지 않는다. Chrome RSS는 공유 페이지 중복 가능성이 있다.
- 동일 fixture, 코드 SHA/번들 SHA256, 환경, 요청/실제 틱, 실행 옵션, 원시 결과를 보존한다. PR의 증거 JSON은 최초 측정과 `devRevalidation`을 분리한다.

## 최신 저장 증거 예시

재검증 checkout `e72c15d38fa28a8d048bbbf0af42f4000ba5c4c0`, M4 Pro/macOS, Node v25.9.0, Chrome 158.0.8127.108. 아래는 병합된 JSON의 기록이지 이 문서 작성 시 새로 측정한 값이 아니다.

| 경로 | p99(ms) | max(ms) | 50ms 초과 | 관측 결과 |
|---|---:|---:|---:|---|
| Node 던전 8런 상세 | 22.590 | 125.724 | 2 | 700틱, guard 0, drain root 0 |
| Node 던전 8런 기본 | 23.286 | 120.143 | 2 | 700틱, guard 0, drain root 0 |
| Node 벽 장기 재현 | 19.831 | 125.454 | 3 | 11,900 측정틱, 종료 root 8 → drain 0 |
| Chrome Sandbox | 1.9 | 4.8 | 0 | 1,300틱 replay, 내부 root/guard 미관측 |
| Chrome 로컬 던전 | 3.5 | 18.5 | 0 | 1,300틱 replay, 내부 root/guard 미관측 |

Chrome의 위 값은 최신 재검증 값으로 최초 제출의 반복 범위와 구분한다. 장기 replay 4,500틱 중 4,096틱까지만 기록된 예제는 INCOMPLETE이다. 던전 CLI seed는 경로/맵 선택에 사용되고 월드 RNG seed는 현행 호스트에서 1로 고정되어 있으므로 밸런스 연구의 독립 난수 표본으로 간주하지 않는다.

## 후속 검증 및 의사결정

- #881: 운영 Linux 및 실제 20Hz timer debt/event-loop, 네트워크·제작·동시 세션을 포함한 부하, 정상 gameplay 절단 여부를 검증하고 안전 기술 프로필을 확정한다.
- #408: 실제 교전 profile의 지형/접촉 inclusive 41.5%, obstacle-contact leaf 25.0%를 출발점으로 삼되 query별 비용 및 규모별 before/after 확인. Inclusive 비중은 중첩된다.
- #377: TS 최적화 먼저 검토하고 Rust/WASM은 잔여 병목의 전체 기여·경계 비용·결정성 parity가 입증된 경우에만 검토한다.

## 연결 문서 변경안 (별도 적용)

`docs/operations/README.md` 목록에 추가:

```md
- [전투 호스트 용량 계측](combat-host-capacity.md) — Node/Chrome 반복 부하 측정, drain·replay 검증 및 운영 안전성 판단 범위 (#881)
```

`demo/combat-sandbox/README.md`의 성능 검증 안내에 추가:

```md
Worker 전투 부하의 반복 측정·replay 검증은 [전투 호스트 용량 계측](../../docs/operations/combat-host-capacity.md)을 참조한다. 이는 렌더 FPS, 공개 서비스 안전 용량 또는 전체 게임 parity의 승인 근거가 아니다.
```

기존 `combat-host-capacity-evidence.json`은 수정하지 않는다. 문서 반영 전 명령을 실제 실행하고 최신 문서 위치와 링크를 검증한다.
