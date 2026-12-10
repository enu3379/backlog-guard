# PR #906 백로그 갱신안 (F05 AS-IS)

기준: dev merge `46703fe221fa872c3b629a8ff3a084b70aec5434`, [PR #906](https://github.com/enu3379/rpg/pull/906). 아래 내용은 적용 전 초안이다. 이슈/코드 변경은 수행하지 않았다.

## #748 — KEEP_OPEN_PARTIAL

[PR #906](https://github.com/enu3379/rpg/pull/906)에서 공격 stage의 END 소유권을 정상 종료 사실에 한정했다. `lastEnd`는 참조 단계별 종료 좌표·generation·tick·attackId를 기록하며, CAST END는 해당 단계의 정상 종료 사실이 있고 단계가 완료된 경우 한 번만 발생한다. 미생성 유닛, 첫 대상이 없는 체인, 강제 취소에서 가상의 종료점 fallback을 제거했다. UNIT END는 각 정상 종료점에서 발생한다. 기존 체인·대시·회귀 투사체·상태 훅 테스트를 새 계약에 맞췄다.

- [ ] #905에서 시전자 사망·이탈의 공격 유지/취소 정책을 확정하고 #904에서 회귀 투사체의 미적중 EXPIRE 정책을 확정한다.
- [ ] 가격·실행·저장/로드 및 동일 시드 호스트 parity에서 현행 END/EXPIRE 의미를 검증한다. 공격 stage의 END와 ON_STATUS END를 혼동하지 않는다.
- [ ] `src/skill-engine/composite-types.ts`의 END 설명을 정상 종료와 강제 취소를 구분하도록 정비한다. 아래 계약 정비안 참조.

기존 V2/V3 및 242건 분류 등 나머지 완료 조건 유지.

## #143 — KEEP_OPEN_PARTIAL

#906의 [변경 및 회귀](https://github.com/enu3379/rpg/pull/906/files)는 첫 대상 없는 체인, 도중 취소, 대시 취소의 합성 END 제거와 정상 체인의 마지막 홉 END 좌표·단계 소유권을 검증한다. 기존 테스트 매핑에 추가하고 중복 테스트를 만들지 않는다. 전체 공방→저장→실행, mixed-stage telemetry/replay, 호스트 및 가격 parity 완료를 의미하지 않는다. #905/#904의 정책 결정 및 #907의 지형 계약은 별도 추적.

## #905 — KEEP_OPEN

#906으로 강제 취소는 END를 발생시키지 않는다는 공통 계약이 확정됐다. 이미 생성된 공격의 시전자 사망/이탈 시 유지 여부는 아직 확정되지 않았다. 장판·회귀/일반 투사체·체인별 유지/취소 및 후속 단계 처리, 회수, END 여부를 기존 완료 조건대로 결정·검증한다. #906이 사망/이탈 자체를 모두 강제 취소로 변경했다고 해석하지 않는다.

## #904 — KEEP_OPEN

#906에서 명시적 강제 취소의 합성 END는 제거됐다. 다만 소유자 소실에 해당하는 회귀 투사체 종료 및 적중 없는 정상 종료의 EXPIRE 정책은 남아 있다. #905와 함께 벽·수명·소유자 소실의 END/EXPIRE 여부를 결정하고 회귀로 고정한다. END와 EXPIRE를 동일 이벤트로 취급하지 않는다.

## #749 — KEEP_OPEN

#906의 정상 종료 사실 기반 END 계약을 가격/관측 경로에도 적용하는지 기존 #748 연계 조건부 효과 검증에 포함한다. 미생성·강제 취소로 발생하지 않는 후속 효과가 가격에 잡히는지, 정상 종료/마지막 홉 후속 가치가 빠지는지 대조한다. #906은 가격 코드 변경 또는 가격 parity 실측을 포함하지 않으므로 경제 가치 문제가 해결됐다고 판정하지 않는다. #907 병합 이후의 지형 계약을 별도 기준으로 구분한다.

## 타입 계약 설명 정비안 (#748에서 추적)

대상: [src/skill-engine/composite-types.ts:80](https://github.com/enu3379/rpg/blob/46703fe221fa872c3b629a8ff3a084b70aec5434/src/skill-engine/composite-types.ts#L80).

기존 설명 `EXPIRE signals a projectile miss. END signals settlement regardless of contact.` 중 END 의미를 정확히 한다. 기존 주석 한 줄 교체 제안(추가 주석/새 문서 불필요):

```ts
/** EXPIRE signals a projectile miss. END signals normal termination of a created unit, regardless of contact. */
```

단, #904/#905에서 남은 회귀 투사체의 예외 정책은 이 설명 변경만으로 해결되지 않는다. CAST END의 단계별 정상 종료 사실 요구와 강제 취소 배제는 #906의 테스트를 근거로 삼는다.

## 제외 판단

- #903: 원소 반응의 벽 관통은 변경되지 않음.
- #884: 이미 닫힌 root 잔류 결함, 재개 근거 없음.
- #366/#375: 역사적 기능 이슈, 변경된 수용 계약은 #906으로 기록하되 재개하지 않음.
- #907: 조회 당시 open, 벽 앞면 위치 보정과 체인 LOS 계약은 완료로 간주하지 않음.

종료 0건, 신규 이슈 0건, 이슈 갱신안 5건(부분 완료 2, 잔여 근거 3), 신규 독립 문서 0건, 기존 타입 설명 수정 제안 1건. 열린 이슈 77건 본문 스크리닝과 관련 댓글 선별 확인. 테스트 및 가격 재실행 없음. 실제 GitHub 변경 없음. C3b 결과 미참조.
