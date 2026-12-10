# 실험 운영 비용 (사람 시간과 별도)

| PR | 항목 | 값 | 근거 |
|---|---|---|---|
| #914 | 스냅샷 캡처 | gh 수집 → extract 실행 | `pr-914/raw/capturedAt.txt` |
| #914 | Backlog Guard 생성 시간 | 14:16:41Z → 14:17:16Z (35s), LLM latency 35,250ms | `startedAt.txt` / `endedAt.txt`, `report.json` tokenUsage |
| #914 | 토큰·비용 | 45,134 tokens (in 42,424 / out 2,710), 추정 $0.1065, gpt-6.2-sol via codex2-cli | `report.json` tokenUsage |
