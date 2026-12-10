# Field Evaluation — Backlog Guard (실제 업무 적용)

Frozen v1(`benchmark/runs/v1-frozen/`)과 별개입니다. v1 원본과 backlog-guard 구현은 수정하지 않았습니다.

## 실험 중 열지 말 것
- `pr-*/sealed-backlog-guard/` : Backlog Guard 결과. 해당 PR의 AS-IS가 끝나기 전에는 사용자도, ChatGPT 세션도 보면 안 됩니다.

## 구조
- `pr-<N>/raw/` : 캡처 시점의 gh 원자료(issues/prs/pr meta)와 `capturedAt.txt`
- `pr-<N>/snapshot/pr-<N>.json` : merge SHA 기준 diff, 머지 시점 open 이슈, base 시점 문서 (v1과 같은 추출 로직)
- `pr-<N>/sealed-backlog-guard/` : C3b(gate on) 리포트, frozen v1과 같은 provider/model(codex2-cli, gpt-6.2-sol, low)
- `pr<N>-F<NN>_<ASIS|TOBE>/` : 시도 폴더 (`record.md` 판정 기록, `timing.json`은 타이머가 생성)
- `tools/extract-field-snapshot.mjs` : v1 추출기의 사본. 바뀐 것은 대상 PR 목록과 출력 경로뿐입니다 (`tools/extract-field-snapshot.diff-from-original.patch`)
- `timer.py` : `python3 timer.py F01 --start`

## 조건
- AS-IS: 평소처럼 ChatGPT Web과 대화하며 판단. GitHub 열람, 로컬 rpg 저장소, 다른 에이전트 위임 모두 자유
- TO-BE: Backlog Guard 리포트에서 출발해 판단. 추가 질문, GitHub 열람, 위임 모두 자유
- 공통 금지: 실험이 끝날 때까지 실제 이슈 종료, 본문 수정, 문서 갱신, 코멘트 작성을 하지 않습니다. 판단은 `record.md`에만 적습니다
- 공통 금지: Backlog Guard 결과를 AS-IS의 ChatGPT 세션에 넣지 않습니다

## 완료 기준 (두 조건 동일)
대상 PR로 영향받는 이슈와 문서 각각에 대해 조치를 정하고 근거를 1줄로 적은 뒤, "더 볼 것이 없다"고 판단하면 완료입니다. 조치는 다음 넷 중 하나입니다.
- `CLOSE`
- `KEEP_OPEN_PARTIAL`
- `DOC_UPDATE`
- `NO_ACTION`

결정하지 못한 것은 "추가 조사·의사결정 필요"에 적습니다.

## 타이머
| 키 | 의미 |
|---|---|
| `w` | AI 응답 대기 시작. 에이전트에 위임해 두고 기다리는 시간도 포함 |
| `r` | 직접 작업으로 복귀 |
| `p` | 무관한 중단 (이 시간은 제외) |
| `d` | 완료 |

완료하면 질문 수, 위임 횟수, 메모를 입력합니다.
- Human Active Time = active 상태로 있던 시간
- Total Elapsed Time = 벽시계 시간 − p로 중단한 시간

## 정답이 없는 현장 실험의 채점
PR마다 두 조건이 끝나면 양쪽 판정을 합칩니다. 사용자가 항목별 최종 판정(adjudication)을 내리고, 각 조건의 다음 항목을 그 최종 판정과 비교해 계산합니다.
- False Close
- 누락
- 잘못된 유지
- 문서 Drift

한계: 최종 판정자와 피실험자가 같은 사람입니다.

## 일정
| 시도 | PR | 조건 | 구분 |
|---|---|---|---|
| F01 | #914 | AS-IS | 사후(retrospective). 머지 4.5시간 뒤 시작 |
| F02 | #914 | TO-BE | 사후. F01 완료 후 |
| 이후 | #914 다음에 머지되는 PR부터 순서대로 | | 전향적(prospective). 머지 이벤트 직후 스냅샷과 봉인 리포트를 생성 |
