# PR #890 병합 후 이슈 갱신안

- 기준: `enu3379/rpg`, dev merge `4b132bfc6807813c1a4bae6a5118cdc291e5b7d0` (2026-12-10 23:56:20 KST)
- [PR #890](https://github.com/enu3379/rpg/pull/890) · [측정 증거](https://github.com/enu3379/rpg/blob/4b132bfc6807813c1a4bae6a5118cdc291e5b7d0/docs/operations/combat-host-capacity-evidence.json)
- 정적 검토 및 PR 보고 기준. 계측/CI를 독립적으로 재실행하지 않음. 이슈 본문·댓글 변경은 미실행.

## #881 — KEEP_OPEN_PARTIAL

댓글 초안: #890 병합으로 실제 던전 8런, 60적 훈련 및 Chrome Worker의 반복 계측·회수·replay 도구와 결과를 확보했다. 최신 저장 증거에서 Node 8런 700틱 측정 p99 22.590ms(상세)/23.286ms(기본), 최대 125.724/120.143ms, 각각 50ms 초과 2회, guard drop 0, 500틱 drain 뒤 root 0을 관측했다. Worker 내부 root·guard는 UNOBSERVED다. 운영 Linux, 실제 20Hz 페이싱, 다중 사용자/네트워크/제작 부하, 기술 프로필 확정 및 잠정 허용 정책 갱신은 남았다. 이슈는 유지한다.

본문 추가 체크리스트 제안:
- [ ] 운영 환경 및 실시간 페이싱에서 동시 던전·제작·네트워크 부하 검증, 정상 게임플레이 절단 여부 확인.
- [ ] 실측에 기반한 composite workload 기술 프로필과 잠정 허용 정책 확정(별도 오너 결정).
- [ ] `docs/operations/combat-host-capacity.md` 작성·명령 확인 및 운영 인덱스/샌드박스 README 연결. 원본 JSON 증거는 변경하지 않는다.

## #408 — KEEP_OPEN_PARTIAL

댓글 초안: #890의 기존 실제 던전 8런 CPU profile에서 지형/접촉 inclusive 41.5%, AI 37.9%, 기존 SpatialIndex 0.8%, obstacle-contact.ts leaf 25.0%가 관측됐다. Inclusive 비중은 중첩된다. 우선 벽 접촉/LOS의 실제 호출과 중복 계산 비용을 조사하고, 범위 질의 규모별 before/after 및 micro-probe 측정은 유지한다. 인덱스 확대 여부는 실측으로 결정하며 현행 결정적 순서·충돌·LOS 의미를 보존한다. #881의 계측 도구를 재사용한다.

## #377 — KEEP_OPEN_PARTIAL

댓글 초안: #890은 현재 제품 workload의 M4 Pro Node 및 Chrome 기준선과 계측 오버헤드 근거를 제공한다. 지형/접촉 및 AI가 주요 후보이며 단일 Rust/WASM 커널의 전체 가속 효과는 아직 입증되지 않았다. TS 병목 분석을 먼저 진행하고 운영 Linux, 제작/CI 및 브라우저 전송 비용을 추가 검증한다. P2 유지. Rust 도입 승인이나 성능 개선 완료를 뜻하지 않는다.

## #899 — KEEP_OPEN_PARTIAL

댓글 초안: #900(기능 watchdog 및 성능 측정 분리, 가상 시계, thread CPU 측정)과 #902(WebSocket 기능 fixture의 시간 경계 분리 및 종료 시 대기 취소)가 병합됐고 #890 재검증도 통과했다고 보고됐다. 구현과 회귀 검증에는 진전이 있다. 다만 본문이 요구한 동일 Linux runner·Node·dev SHA의 단독/병행 통제 비교는 확인하지 못했다. #900의 통제 비교는 macOS이며 Linux CI 성공과 동일한 증거가 아니다. 이 완료 조건을 충족하거나 오너가 명시적으로 재정의하기 전까지 OPEN 유지. 추가 구현을 임의로 요구하지 않는다.

## #421 — KEEP_OPEN_PARTIAL

댓글 초안: #890의 Chrome Sandbox/로컬 던전 Worker 계측에서 각각 700틱 측정 및 500틱 drain, 1,300틱 replay의 관측 가능한 검증을 통과했다. 조기 종료·기록 절단 사례는 INCOMPLETE로 분류한다. Worker 내부 스케줄러/root/guard는 UNOBSERVED다. 공개 사용자 격리·쿼터·실제 사용자 흐름과 운영 부하, 전체 제품 수용 조건은 별도 유지한다. #881 계측 문서를 참조한다.

## #146 — KEEP_OPEN_PARTIAL

댓글 초안: #890이 실제 던전 호스트/Worker의 fixture 기반 반복 계측·digest replay 증거를 추가했다. 다만 호스트 계측 CLI의 seed는 경로/맵 선택용이며 월드 RNG seed는 1로 고정된다는 기존 제한을 보고한다. 공정한 던전 밸런스 실험의 seed 주입·CRN(#913)·계측·레거시 정리 조건은 미완료다. 성능용 stress fixture를 대표 밸런스 데이터로 해석하지 않는다.

## 이미 종료된 이슈 — NO_ACTION

- #884: #894로 종료된 장판 root 잔류 결함을 동일 fixture 단일/장기 반복에서 재검증했다. 재개할 근거 없음.
- #883: #887로 종료된 상태 훅 잔류 결함. 새 재개 근거 없음.

**최종 조치:** CLOSE 0, KEEP_OPEN_PARTIAL 6, NO_ACTION 2, 신규 이슈 0. 댓글/체크리스트는 초안이며 기존 이슈 본문과 과거 증거를 보존한다.
