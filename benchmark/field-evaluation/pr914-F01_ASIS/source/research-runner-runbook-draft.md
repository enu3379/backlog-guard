# Offline Research Runner — 실행 및 결과 해석 가이드

상태: 문서 초안 (F01 AS-IS). 저장소에는 반영하지 않음.
기준: PR [#914](https://github.com/enu3379/rpg/pull/914), merge `31e733798e747ca3c2bcd46ec9a92c831d080c09`.

## 목적 및 범위

기존 가격 모델을 사용하지 않고 V3 스킬 arm의 전투 결과를 Combat Lab에서 비교한다. 실제 제품의 제작 승인이나 가격 적정성을 검증하는 도구는 아니다. 현재 HERO 및 CAST_NEAREST 정책을 지원하며, 실제 던전 전체의 대표성은 검증되지 않았다.

## 실행

저장소의 위 기준 커밋에서, 의존성을 설치한 뒤 실행한다. 출력 디렉터리는 기존 결과를 덮어쓰지 않도록 새로 생성한다.

```bash
npm ci
SPEC=scripts/research/runner/specs/e2e-six-arms.json
PLAN=scripts/research/runner/specs/e2e-six-arms.analysis.json
OUT=$(mktemp -d)
REPEAT=$(mktemp -d)
npm run research:runner -- run "$SPEC" --out "$OUT"
npm run research:runner -- analyze "$OUT" --plan "$PLAN"
npm run research:runner -- run "$SPEC" --out "$REPEAT"
npm run research:runner -- compare "$OUT" "$REPEAT"
```

명령은 기준 커밋의 CLI 및 package.json을 조회하여 작성했다. 이번 문서 작성 과정에서 실제 실행하지는 않았다. 두 실행은 동일 revision 및 작업 트리 상태에서 수행한다.

## 출력

| 파일 | 내용 |
|---|---|
| `rows.jsonl` | arm·pilot·seed별 결과 및 실패 분류 |
| `summary.json` | 실행 집계 |
| `groups/<arm>__<pilot>/scenario.json` | 그룹별 실행 시나리오 |
| `groups/<arm>__<pilot>/manifest.json` | 그룹별 실행 및 재현 정보 |
| `analysis.json` | 짝 비교, 파라미터 실현 여부, CRN 진단 |

`compare`는 두 실행의 요약 해시 또는 결정론적 결과 행이 다르면 종료 코드 1을 반환한다. 실행 비용은 결정론적 결과와 구분한다.

## 결과 해석 원칙

- `INTAKE_REJECTED`, `TECHNICAL_REJECTED`, `PILOT_CANNOT_OPERATE`, `SCENARIO_INVALID`는 전투 가치 관측과 분리한다. 실행 중 기술 오류 역시 전투 성과로 해석하지 않는다.
- 승리·사망은 전투 결과다. 성공 사례만으로 성능을 판단하지 않는다.
- 비처리 조건 해시가 다른 쌍은 짝 비교에서 제외한다.
- CAST_NEAREST는 기본공격을 하지 않으므로 기본공격 대조군과의 비교는 `IDLE_BASELINE_DIAGNOSTIC`으로 구분한다. 개별 행의 `valueEligible`만으로 가치 통계 포함 여부를 판단하지 않는다.
- 같은 seed 사용은 공통 난수(CRN) 보장을 의미하지 않는다. 효과 없는 더미 arm에서 기본공격 치명타 패턴이 29/353건 불일치했다. 관련 이슈: #913.
- 전멸 조건 장면의 피해량·처치 수는 포화될 수 있다. 클리어 시간, 받은 피해 및 다른 관측 지표를 함께 검토한다.
- 현재 조종 불가 스킬과 절대값 쿨다운 제한을 고려한다. 파라미터 변경이 실제 실행에서 관측되지 않았다면 효과가 검증된 것으로 취급하지 않는다.

## 기준 검증 결과 (PR 보고 기준)

20 seed, HERO·CAST_NEAREST E2E: 총 520행(승리 220, 사망 220, 기술적 거절 40, 조종 불가 40). 가치 220행, 진단 220행, 해시 불일치 0쌍. 같은 커밋 반복 실행에서 520/520행과 replay digest 일치. 이 수치는 이번 문서 작성 시 재측정하지 않았다.

## 남은 범위

실제 던전 연결, RNG 계약, 조종기의 지원 범위, 피해·상태 계측, 포화되지 않는 실험 장면 설계는 후속 작업이다. #146 및 #421은 유지하고, #913과 #773의 해결을 별도 추적한다.

## 근거

- [PR #914](https://github.com/enu3379/rpg/pull/914)
- [CLI 구현](https://github.com/enu3379/rpg/blob/31e733798e747ca3c2bcd46ec9a92c831d080c09/scripts/research/runner/cli.ts)
- [#146](https://github.com/enu3379/rpg/issues/146), [#421](https://github.com/enu3379/rpg/issues/421), [#913](https://github.com/enu3379/rpg/issues/913), [#773](https://github.com/enu3379/rpg/issues/773)
