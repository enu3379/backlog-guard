# Backlog Guard

**PR 병합 시점의 백로그 관리 프로세스 재설계**
AI-Native Backlog Management for Multi-Agent Software Development

> LLM은 판단하고, 코드는 검증하고, 사람은 결정한다.

Claude · Codex · Kiro · Gemini로 탑다운 액션 RPG(`enu3379/rpg`, 비공개)를 병렬 개발하면서, 구현 속도에 비해 이슈와 문서를 맞추는 일이 밀렸다. PR마다 ChatGPT Web에서 PR을 토론하고 관련 이슈·문서를 다시 확인하던 일을, Backlog Guard는 머지 시점에 자동으로 수집·판정·검증하고 사람에게 승인용 리포트로 넘긴다.

- **실제 저장소 분석** — 병합 PR 664건을 전수 추출해 관리 병목을 정의했다.
- **통제 벤치마크 (Frozen v1)** — 17 PR, 이슈 판정 58건으로 단일 프롬프트·자율 탐색 에이전트와 같은 모델로 비교했다.
- **현장 평가** — 새로 병합된 PR 5건에 기존 방식과 나란히 적용하고 독립 평가했다.

## 문제

| 지표 | 값 | 분모 |
|---|---:|---|
| 기존 이슈 번호를 제목·본문에 적지 않은 병합 PR | 67.6% | 449 / 664 PR |
| 12/04·12/07 이틀에 몰려 닫힌 이슈 | 54.8% | 68 / 124 이슈 |
| 병합 PR이 이미 언급한 열린 이슈 | 85.3% | 64 / 75 이슈 |
| 체크리스트 진행률이 0/N인 열린 이슈 | 88.9% | 24 / 27 이슈 |

출처: `enu3379/rpg` GitHub 전수 추출(2026-12-09). 열린 이슈가 언급됐다는 것이 종료 가능하다는 뜻은 아니다.

실제 PR을 대조하면서 백로그 상태가 어긋나는 여섯 가지 패턴을 확인했다: 완료 후 방치(#716), 암묵적 해결(PR #878 → #798), 혼합 PR(#865), 순차 완료(#873 → #874 → #876 · #750), 감사 PR의 오판(#771), 문서 불일치(#677). 이슈를 찾는 것, 실제 변경을 확인하는 것, 완료를 판단하는 것은 서로 다른 문제였다.

## 아키텍처

```mermaid
flowchart LR
    IN["INPUT<br/>PR diff · 열린 이슈 · 저장소 문서"]
    S1["STAGE 1 · 후보 검색<br/>이슈 번호·경로·심볼·어휘<br/>문서 경로 검사 (0 토큰)"]
    S1B["STAGE 1B · Diff 패키징<br/>관련 코드와 테스트를 함께"]
    S2["STAGE 2 · LLM 판정<br/>완료 조건 분해·근거 인용<br/>(PR당 1회 호출)"]
    S3["STAGE 3 · 검증 Gate<br/>인용 실존·요구사항 충족·CI"]
    S4["STAGE 4 · 승인 리포트<br/>Markdown/JSON + gh 명령 제안"]
    H(("사람 승인"))
    IN --> S1 --> S1B --> S2 --> S3 --> S4 --> H
    classDef llm fill:#1E4FD8,color:#fff,stroke:#1E4FD8
    classDef human fill:#FFC93C,stroke:#FFC93C
    class S2 llm
    class H human
```

LLM은 Stage 2에서 한 번만 호출하고, 검색·검증·리포트는 결정론적 코드로 처리했다. 리포트는 읽기 전용이며 GitHub 상태를 바꾸지 않는다.

| 단계 | 코드 | 역할 |
|---|---|---|
| Stage 1 | `src/retrieval/candidate-ranker.ts`, `doc-drift.ts` | 열린 이슈·문서에서 관련 후보 압축, 깨진 문서 경로 검사 |
| Stage 1B | `src/retrieval/diff-packager.ts` | 후보와 관련된 소스·테스트 hunk를 예산 안에 우선 배치 |
| Stage 2 | `src/llm/` | Codex CLI / Claude CLI / Replay provider, 구조화 출력 스키마 |
| Stage 3 | `src/verifier/deterministic-gate.ts`, `diff-index.ts` | `EVIDENCE_PATH_NOT_IN_DIFF`, `REQUIREMENT_QUOTE_NOT_IN_SOURCE`, `CI_NOT_GREEN`, `UNMET_OR_UNCERTAIN_REQUIREMENT`, `AUDIT_OR_COMMENT_ONLY_PR` 등으로 종료 제안을 강등 |
| Stage 4 | `src/report/` | 승인용 Markdown/JSON 리포트와 `gh` 명령 제안 |

Stage 3은 현재 PR diff 안에서만 근거를 확인했다. 그래서 이전 커밋에서 이미 해결된 이슈의 종료 제안을 강등한 사례가 있었다(아래 CASE B).

## 핵심 결과 — 통제 벤치마크 (Frozen v1)

모델 설정(gpt-6.2-sol · codex2-cli · reasoning low)을 고정하고 일하는 방식만 바꿔 비교했다.

| 조건 | 입력 처리 방식 |
|---|---|
| C0 | 실제 과거 백로그 관리 기록 (역사적 관측, 모델 실험 아님) |
| C1 | 전체 백로그 + diff를 단일 프롬프트로 |
| C2 | PR·이슈·문서를 도구로 직접 탐색하는 자율 탐색 에이전트 |
| C3a | Backlog Guard, 검증 Gate OFF |
| C3b | Backlog Guard, 검증 Gate ON (C3a와 같은 Stage 2 출력에 Gate만 켬) |

17 PR(개발 6 + 평가 11), 이슈 판정 58건(종료 18 · 종료 금지 40), LLM 실행 51회 중 실패 0회.

### 효율

| PR당 평균 | C1 단일 프롬프트 | C2 자율 탐색 | C3 Backlog Guard | C3 vs C2 |
|---|---:|---:|---:|---:|
| 총 토큰 | 64,447 | 380,077 | 46,730 | **−87.7%** |
| 실행시간 | 32.3초 | 80.9초 | 50.3초 | −37.8% |
| 툴 호출 | 0 | 8.8 | 0 | |
| API 환산 비용 (17 PR 합계) | $2.13 | $5.13 | $1.59 | −69.1% |

총 토큰 = 비캐시 입력 + 캐시 입력 + 출력. 실행시간은 시스템 측정값이다. 비용은 공개 API 단가로 환산한 추정치이며 실제 청구 금액이 아니다. 실행시간은 C1 단일 프롬프트가 가장 짧았다.

### 판정 품질 (정정 감사 후)

| 지표 | C1 | C2 | C3a | C3b |
|---|---:|---:|---:|---:|
| Strict 정확 일치 /58 | 47 | 46 | **52** | 51 |
| Lenient 허용 대안 포함 /58 | 52 | 54 | **57** | 56 |
| 종료 판정 회수 /18 | **16** | 12 | 15 | 14 |
| 오종료 /40 | 3 | 0 | 0 | 0 |
| 미검증 인용 | 25/198 | 1/420 | 0/296 | 0/296 |
| 문서 불일치 발견 (정밀도) | 0/1 | 1/1 (1/8) | 1/1 (1/3) | 1/1 (1/3) |

- 자율 탐색(C2) 대비 C3b의 정확 일치율은 79.3%에서 87.9%로 높았다.
- 정확도가 가장 높았던 조건은 Gate OFF인 C3a였고, Gate를 켜자 종료 판정 회수가 15에서 14로 줄었다. Gate OFF/ON 모두 오종료는 0/40이었다.
- 문서 불일치 평가 표본은 1건이었다.

이 표는 `SCORING-AUDIT-AND-CORRECTION-v1.md` §6.1의 정정 값이다. 원 채점기는 오종료 분모를 예측에 따라 40에서 41로 늘리는 결함이 있었고, 원시 결과(`results-v1.md`)는 그 값을 그대로 보존했다. 두 결과를 섞지 않는다.

### AI 오류 사례

| 사례 | 내용 |
|---|---|
| CASE A · 잘못된 종료 제안 (PR #771) | 이슈를 열거한 주석 감사 PR에서 단일 프롬프트(C1)가 종료 금지 이슈 2건(#775, #776)의 종료를 제안했다. C2·C3a·C3b는 0건이었다. |
| CASE B · 과잉 강등 (PR #855 → #776) | 이미 해결된 이슈였지만 현재 PR에 근거가 없다는 이유로 Gate가 종료 제안을 강등했다. 다중 커밋 검증으로 확장할 과제로 남겼다. |
| CASE C · 숨은 해결 이슈 (PR #880 → #781) | PR 본문에 없던 종료 후보를 네 조건 모두 찾았다. 독립 git 검증으로 관련 코드 삭제를 확인했고, 정답표는 그대로 두고 사후 감사에 따로 기록했다. |

### 컨텍스트 설계 (개발용 파일럿)

초기 v0는 diff를 앞에서부터 잘라 `test/` 파일이 예산 밖으로 밀려났고, 완료 근거인 회귀 테스트를 보지 못했다. 관련 코드와 테스트를 함께 전달하도록 바꾸자 개발용 PR 6건의 종료 판정 회수율이 16.7%(1/6)에서 83.3%(5/6)로 올랐다. v0→v1 전체 개선 결과이며, Stage 1B만의 효과는 분리 측정하지 않았다(`benchmark/archive-pilot-v0/`). 17 PR 벤치마크에서 Stage 1은 정답 세트의 관련 항목을 50/50(암묵적 연결 4/4) 후보로 확보했다.

## 현장 평가 — 새로 병합된 PR 5건

머지 직후 기존 방식(ChatGPT Web에서 PR 토론·정리)과 Backlog Guard C3b 리포트를 각각 수행하고, 양쪽 제안을 코드·이슈와 대조해 독립 평가했다.

| PR | 업무 유형 | AS-IS 전체 경과 | TO-BE 시스템 시간 | 검증 작업 | AS-IS 발견 | TO-BE 발견 |
|---|---|---:|---:|---:|---:|---:|
| #914 | 연구 실행 도구 | 152초 | 35초 + 수집 미기록 | 4 | 3 | 3 |
| #915 | 코퍼스·데이터 분할 | 220초 | 73초 | 2 | 2 | 1 |
| #890 | 성능·호스트 용량 계측 | 280초 | 74초 | 4 | 4 | 4 |
| #895 | 가격·검증 권위 정리 | 204초 | 138초 | 7 | 6 | 5 |
| #906 | 공격 END 계약 통일 | 150초 | 73초 | 4 | 4 | 2 |
| 합계 | 5 PR | 1,006초 | 수집 시간 일부 결측 | 21 | 19 (90%) | 15 (71%) |

- 자동 리포트 한 번으로 유효 작업의 71%(15/21)를 추가 요청 없이 발견했다. AS-IS는 토론과 추가 메시지 7회(승인 포함)를 거쳐 90%(19/21)를 발견했다.
- 잘못 제안한 작업은 AS-IS 4/27, TO-BE 3/18이었다. 승인 후 게시한 GitHub 코멘트 14건 중 3건은 독립 평가에서 무효로 판정됐다.
- AS-IS는 사람의 읽기·입력 시간을 포함한 전체 경과시간이고, TO-BE는 수집과 시스템 실행 시간(사람 검토 제외)이다. 측정 범위가 달라 PR별로 나란히 적었고 절감률은 계산하지 않았다.
- 표본은 5건이었고, 평가자와 사용자가 같은 사람이었다. 방법론과 한계는 [`benchmark/field-evaluation/README.md`](benchmark/field-evaluation/README.md)에 정리했다.

## Quick Start (인증키 없이 재현)

저장된 LLM 응답(`benchmark/runs/v1-frozen/traces/`)을 다시 읽는 replay provider로, 모델 호출 없이 Stage 1·3과 리포트 생성을 다시 실행한다.

```bash
npm ci
npm run typecheck
npm test                     # 5 files, 17 tests

# PR #880 한 건 분석 → CLOSE_CANDIDATE issue:781 (CASE C)
npx tsx src/cli.ts analyze-pr \
  --snapshot snapshots/pr-880.json \
  --condition C3b_hybrid_gate_on \
  --provider replay \
  --traces-dir benchmark/runs/v1-frozen/traces \
  --out-md report.md --out-json report.json

# Frozen v1 17 PR × 4 조건 벤치마크 재현
npx tsx src/cli.ts benchmark \
  --provider replay \
  --traces-dir benchmark/runs/v1-frozen/traces \
  --prs 871,878,865,873,771,853,879,867,855,851,874,876,846,880,677,877,866 \
  --conditions C1_adhoc,C2_agentic_hook,C3a_hybrid_gate_off,C3b_hybrid_gate_on \
  --out-md results.md --out-json results.json
```

두 번째 명령의 `results.md`는 `benchmark/runs/v1-frozen/results-v1.md`와 바이트 단위로 같고, `results.json`은 시각 필드를 빼면 `results-v1.json`과 같았다.

`npm run demo`는 LLM 없이 Stage 1 사전 점검만 보여 준다. 실제 모델로 실행하려면 로그인된 Codex CLI 또는 Claude Code CLI가 필요하다(`--provider codex-cli` / `claude-cli`).

검증 환경: macOS, Node.js v25.9.0, npm 11.12.1.

### 리포트 예시

위 첫 명령의 출력 전체는 [`examples/report/pr-880-C3b.md`](examples/report/pr-880-C3b.md)에 있다. 앞부분은 다음과 같다.

```markdown
# Backlog Guard Report — PR #880 (post-merge)

- **Condition:** `C3b_hybrid_gate_on` (Deterministic Gate: **ON**)
- **PR Stats:** 99 files (+676/-7170), CI=`GREEN`, testsTouched=true, commentRatio=0.135
- **Retrieval Compression:** 15 candidates selected from 79 open issues + docs (0-token doc drifts: 0)
- **Verification Summary:** Citations 26/26 verified (0 unverified) | Quotes 24/24 grounded | Gate downgrades: **0**
- **Token Usage (codex2-cli / gpt-6.2-sol):** input=43,972 (cached=14,208), output=4,945, total=48,917, latency=59.1s

## Close Candidates (Verified) (1)

### `issue:781` — 실험에만 쓰이는 동순위 생성 선택 경로를 정리한다
- **Channel:** `implicit_retrieval` | **Confidence:** 99%
- **Requirements:**
  - **MET** (quote:OK): "실험 외 호출부의 사용 여부를 확인합니다. ..." | Evidence: `scripts/experiments/tradeoff-existence/run.ts` (verified), ...
- **Human-Approved Action (Read-Only Suggestion):**
gh issue close 781 --repo enu3379/rpg --comment "Resolved by PR #880: ..."

## Keep Open — Partial Progress / Remaining Requirements (7)
...
```

## 실험 무결성

Frozen v1은 소스 27개, `package.json`, 정답표, 스냅샷 17건과 매니페스트 2개, 총 48개 파일의 SHA-256을 `EXPERIMENT-FREEZE-v1.json`에 고정했다(동결 커밋 `dc1c098`, 원 작업 저장소 기준). 아래 명령은 이 저장소에서 불일치 0건을 출력한다.

```bash
python3 -c "import json,hashlib;f=json.load(open('benchmark/runs/v1-frozen/EXPERIMENT-FREEZE-v1.json'))['fileSha256'];print(len(f),'files,',sum(hashlib.sha256(open(p,'rb').read()).hexdigest()!=v for p,v in f.items()),'mismatches')"
```

- 원시 결과(`results-v1.*`, `traces/`)와 정정 감사(`SCORING-AUDIT-AND-CORRECTION-v1.md`)는 분리해 보존했다.
- 정답 라벨은 모델 입력과 격리했다. PR 이후 갱신 문구를 스냅샷에서 제거했고, 남은 시간 누수는 `snapshots/temporal-audit.json`에 기록했다.

## 저장소 구조

```
src/                        Backlog Guard 엔진 (TypeScript)
  retrieval/                Stage 1 · 1B
  llm/                      Stage 2 provider (codex-cli, claude-cli, replay)
  verifier/                 Stage 3 Gate
  report/                   Stage 4 리포트
  pipeline/ benchmark/      analyze-pr · audit-history · benchmark
test/                       vitest 단위 테스트
snapshots/                  rpg PR 시점별 스냅샷 (diff, 열린 이슈, 문서)
scripts/                    스냅샷 추출·동결 스크립트 (RPG_REPO·RPG_SCRATCH_DIR 환경변수 필요)
benchmark/
  ground-truth.json         17 PR 정답표
  runs/v1-frozen/           Frozen v1 원시 결과, trace, 리포트, 정정 감사
  archive-pilot-v0/         개발용 파일럿 6 PR (v0 → v1)
  field-evaluation/         현장 평가 F01–F05
examples/
  report/                   replay로 생성한 PR #880 리포트
  github-actions/           GitHub Actions 워크플로 초안 (미배포)
```

`examples/github-actions/backlog-guard.yml`은 상시 운영을 위해 정의만 해 둔 초안이다. 현재 CLI의 `analyze-pr`는 `--snapshot` 입력을 받으므로, 이 초안의 `--pr` 입력과 `openai` provider는 아직 구현되지 않았다. 현장 평가는 로컬 머지 감지 스크립트로 실행했다.

## 한계와 다음 단계

- Stage 3은 현재 PR diff 안에서만 근거를 확인했다. 다중 커밋·저장소 전체 상태 검증으로 넓힐 예정이다.
- 현장 평가에서 놓친 6건 중 4건은 검색 후보에 들지 못한 경우였다. 검색 단계 개선이 우선 과제다(`benchmark/field-evaluation/IMPROVEMENT-BACKLOG.md`).
- 모델 간 비교는 이번 실험 범위 밖이었다.
- 스냅샷과 정답표는 비공개 저장소 `enu3379/rpg`에서 추출했다.
