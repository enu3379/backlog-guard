# PR #895 — 백로그 갱신안 (F04 AS-IS)

- 대상: https://github.com/enu3379/rpg/pull/895
- 기준: `1787c40e95c16d48531ff1a3bd56db6a1a677d0d` (dev, 2026-12-11 00:05:12 KST)
- 77개 열린 이슈 본문을 대상으로 변경 계약과 관련 표현을 검색하고 관련 본문·댓글 및 병합 diff를 대조했다. 전 이슈의 모든 과거 댓글을 전수 감사한 것은 아니다. 테스트·가격 실험은 재실행하지 않았고 실제 GitHub 변경은 없다.

## #749 — KEEP_OPEN_PARTIAL

#895에서 최종 합법성의 구형 SVP 경제적 예산 판정을 제거했다. 기술적 제약과 worst-case Burst는 유지한다. 감정은 `resolveSkillCadence(...).effectiveRecastS`를 사용하며 0.001초의 가격 미달 및 실제 cooldown floor를 회귀로 구분한다. `shareFromRemainder`/환급 로직을 제거하여 명시·암묵 몫의 단계·비용·타이밍 동등성을 검증했다. 근거: [최종 검증](https://github.com/enu3379/rpg/blob/1787c40e95c16d48531ff1a3bd56db6a1a677d0d/src/generation/composite-final-legality.ts), [감정](https://github.com/enu3379/rpg/blob/1787c40e95c16d48531ff1a3bd56db6a1a677d0d/src/skill-api/public.ts), [회귀](https://github.com/enu3379/rpg/blob/1787c40e95c16d48531ff1a3bd56db6a1a677d0d/test/single-valuation-authority.test.ts).

- [ ] 실현 효과가 같아도 요청 위력에 따라 행동시간과 가격이 달라지는 문제를 #836과 함께 추적한다. #901 채택 여부는 별도 결정이다.
- [ ] 기준가 감정과 호출자 sourceState의 의미를 #410과 정리한다. 기존 공통 가격·검증·저장·표시 parity의 잔여 완료 조건은 유지한다.
- [ ] #896에 보존한 제작 비용 기준선을 #895 이후 동일 입력으로 재검증한다(기존 #749 댓글에 이미 기록된 후속 작업).
- [ ] 현재 유지되는 가격/검증 설계 문서의 위치 및 소비자를 확인하고 아래 계약과 동기화한다.

## #748 — KEEP_OPEN_PARTIAL

#895에서 `assessCompositeFinalLegality`의 SVP 예산 판정을 제거하고 실행 안전 테스트를 `assessCompositeCastSafety`로 연결했다. 분석 예산은 독립 진단으로 직접 검증한다. 실행·기술 제약 및 worst-case Burst 안전성을 폐기한 것이 아니다. [병합 diff](https://github.com/enu3379/rpg/pull/895/files). 기존 V2/V3 검증 경계, measurement-only 계획, lifecycle 및 242건 분류에 대한 전체 수용 조건은 유지한다.

## #410 — KEEP_OPEN_PARTIAL

#895는 `appraiseSkill`의 재사용 시간 계산을 공통 resolver로 맞추고 미달 가격의 반올림 통과를 방지했다. [public.ts](https://github.com/enu3379/rpg/blob/1787c40e95c16d48531ff1a3bd56db6a1a677d0d/src/skill-api/public.ts)에서 `options.sourceState`는 안전성 검증에 사용되지만 `valuateCanonicalSkill(skill, source.state, basis)`는 제작 기준 원천을 사용한다. 가격 기준의 의도된 차이인지 계약을 확정하고 문서화한다. #891의 선행 V2 감정 전환을 이번 PR의 신규 성과로 중복 계상하지 않는다. 공개 진입점과 Lab/공방 parity 전수 감사는 유지한다.

## #409 — KEEP_OPEN_PARTIAL

#895에서 최종 검증에 포함됐던 별도 SVP 경제 예산 계산을 제거했다. 최종 기술·Burst 검증은 유지하며 성능 개선량은 이 PR에서 입증하지 않았다. 기존 프로파일과 동일 입력으로 before/after를 비교할 때 계산 제거 효과를 분리한다. SOL.2와 유지형 반복 측정의 잔여 계약은 별도로 유지한다. [diff](https://github.com/enu3379/rpg/pull/895/files).

## #782 — KEEP_OPEN_PARTIAL

#895에서 지속시간이 제한된 감속의 미소진 몫이 피해로 환급되지 않는 계약 및 명시/암묵 몫 동등성 회귀를 추가했다. 위력 6 SWORD 마법탄 피해 몫 0.5와 0.5초 둔화의 보고 사례는 피해 F 5.90648→3, 마나 41.30→20.15이다. [회귀](https://github.com/enu3379/rpg/blob/1787c40e95c16d48531ff1a3bd56db6a1a677d0d/test/single-valuation-authority.test.ts). 기본 지속시간 3초·강도 상한 90%의 타당성 및 플레이테스트는 미완료다. 기존 `priceEffectsInPower` 기반 재현 명령은 현행 경로에서 재검증한 뒤 갱신한다.

## #836 — KEEP_OPEN (잔여 문제 근거 추가)

#895 본문에서 동일한 실현 피해 및 90%×0.5초 둔화에도 요청 위력 6/10/15에 따라 행동 주기 1/1.3113/1.7561, 마나 20.15/18.45/15.89가 달라진다고 기록했다. 이 문제는 미소진 위력 환급 제거와 별개다. #749와 함께 요청 위력과 실현 효과 중 무엇이 행동시간을 결정할지 정하되 #901 B 모델을 자동 채택하지 않는다. 기존 플레이테스트/곡선 확정 조건은 유지한다.

## 문서 동기화 요구 (#749 소유)

신규 독립 문서는 만들지 않는다. 기존 설계 문서에서 다음 계약을 확인하여 필요한 곳만 수정한다.

1. 동일 배분의 명시적 몫/암묵적 몫은 동등한 효과·비용·타이밍을 생성한다.
2. 미소진 제어 위력은 피해로 환급하지 않는다.
3. 감정은 유효 재사용 시간을 비교한다(실제 floor 및 수치 오차 구분).
4. 경제적 가격과 실행 기술 안전성/worst-case Burst를 분리한다. 구형 SVP 경제 예산은 최종 거절 권위가 아니며 남은 분석 도구는 진단 용도와 소비자를 명시한다.
5. 요청 위력→행동시간의 잔여 문제 및 기준가 감정/sourceState의 의미는 미확정으로 기록한다.

예상했던 `docs/architecture/README.md`는 해당 SHA에서 조회되지 않아 정확한 수정 파일은 미확정이다. 특정 문서의 drift를 입증한 것은 아니다.

## 판정 및 제외 근거

- CLOSE 0, 신규 이슈 0, 부분 완료 5(#749/#748/#410/#409/#782), 유지 및 근거 추가 1(#836), 신규 독립 문서 0, 문서 동기화 요청 1(#749).
- #521/#751: 기존 거절 사례 전수 재실행 또는 획득 정책 변경 없음. NO_ACTION.
- #831/#832/#839/#825: SVP 진단·상호작용·시간 프로필 결함에 대한 별도 수용 조건은 이번 최종 경제 예산 제거만으로 해결되지 않는다. #790/#889: 미지원 효과의 가격 지원 정책 변경 없음. #14/#823: 무기 교체/자원 반복 계약 해결 근거 없음. 모두 NO_ACTION (기존 유지).
- #888의 과거 CC 계수 문제 등 PR과 독립적인 문서 노후화는 이번 변경으로 해결됐다고 판단하지 않는다.
- 실제 저장소 변경 없음. 본 초안은 사용자 승인된 조치의 기록이며 실행 결과가 아니다.
