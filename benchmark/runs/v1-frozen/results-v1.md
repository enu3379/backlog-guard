# Backlog Guard — Frozen Benchmark Report

> *Note on cost & input budgets:* `Est. API Equiv (USD)` is a transparent API-rate estimate (uncached vs cached input + output tokens), NOT actual ChatGPT subscription billing. Each condition accesses its natural input budget (`C1`: single-turn full backlog prompt; `C2_agentic_hook`: agentic shell exploration over full 260k diff + all open issues/docs; `C3`: deterministically compressed Top-K candidates + 34k scoped diff). Historical `C0` close-delay wall-hours are strictly separate from Human Active Time and automation runtime.

## 1. Overall Summary

| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 17 (0) | 89.7% (52/58) | 88.9% (16/18) | 76.2% (16/21) | 100.0% (4/4) | 9.8% (4/41) | 100.0% (50/50) / 100.0% (4/4) | 0 FP / 0 TP | 0 | 12.6% (25/198) |
| `C2_agentic_hook` | 17 (0) | 93.1% (54/58) | 66.7% (12/18) | 92.3% (12/13) | 100.0% (4/4) | 2.4% (1/41) | 100.0% (50/50) / 100.0% (4/4) | 0 FP / 0 TP | 0 | 0.2% (1/420) |
| `C3a_hybrid_gate_off` | 17 (0) | 98.3% (57/58) | 83.3% (15/18) | 88.2% (15/17) | 100.0% (4/4) | 2.4% (1/41) | 100.0% (50/50) / 100.0% (4/4) | 0 FP / 0 TP | 0 | 0.0% (0/296) |
| `C3b_hybrid_gate_on` | 17 (0) | 96.5% (56/58) | 77.8% (14/18) | 93.3% (14/15) | 100.0% (4/4) | 2.4% (1/41) | 100.0% (50/50) / 100.0% (4/4) | 0 FP / 1 TP | 0 | 0.0% (0/296) |

| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 0.0% (0/1) | 0.0% (0/1) | 0 | 49,389 | 12,559 | 2,499 | 64,447 | $2.1258 | 32.3s |
| `C2_agentic_hook` | 100.0% (1/1) | 12.5% (1/8) | 8.8 | 46,096 | 328,275 | 5,706 | 380,077 | $5.1337 | 80.9s |
| `C3a_hybrid_gate_off` | 100.0% (1/1) | 33.3% (1/3) | 0 | 26,085 | 16,535 | 4,110 | 46,730 | $1.5865 | 50.3s |
| `C3b_hybrid_gate_on` | 100.0% (1/1) | 33.3% (1/3) | 0 | 26,085 | 16,535 | 4,110 | 46,730 | $1.5865 | 50.3s |

## 2. Development / Pilot Split (6 PRs)

| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 6 (0) | 87.5% (21/24) | 100.0% (6/6) | 66.7% (6/9) | 100.0% (3/3) | 16.7% (3/18) | 100.0% (19/19) / 100.0% (3/3) | 0 FP / 0 TP | 0 | 5.8% (4/69) |
| `C2_agentic_hook` | 6 (0) | 91.7% (22/24) | 66.7% (4/6) | 100.0% (4/4) | 100.0% (3/3) | 0.0% (0/18) | 100.0% (19/19) / 100.0% (3/3) | 0 FP / 0 TP | 0 | 0.0% (0/143) |
| `C3a_hybrid_gate_off` | 6 (0) | 100.0% (24/24) | 83.3% (5/6) | 100.0% (5/5) | 100.0% (3/3) | 0.0% (0/18) | 100.0% (19/19) / 100.0% (3/3) | 0 FP / 0 TP | 0 | 0.0% (0/114) |
| `C3b_hybrid_gate_on` | 6 (0) | 100.0% (24/24) | 83.3% (5/6) | 100.0% (5/5) | 100.0% (3/3) | 0.0% (0/18) | 100.0% (19/19) / 100.0% (3/3) | 0 FP / 0 TP | 0 | 0.0% (0/114) |

| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | N/A (0/0) | N/A (0/0) | 0 | 53,699 | 8,896 | 2,447 | 65,042 | $0.7885 | 31.7s |
| `C2_agentic_hook` | N/A (0/0) | 0.0% (0/1) | 8.3 | 42,178 | 330,795 | 5,608 | 378,580 | $1.7677 | 80.7s |
| `C3a_hybrid_gate_off` | N/A (0/0) | N/A (0/0) | 0 | 27,759 | 14,827 | 4,727 | 47,312 | $0.6045 | 57.1s |
| `C3b_hybrid_gate_on` | N/A (0/0) | N/A (0/0) | 0 | 27,759 | 14,827 | 4,727 | 47,312 | $0.6045 | 57.1s |

## 3. Evaluation Split — All (11 PRs)

| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 11 (0) | 91.2% (31/34) | 83.3% (10/12) | 83.3% (10/12) | 100.0% (1/1) | 4.3% (1/23) | 100.0% (31/31) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 16.3% (21/129) |
| `C2_agentic_hook` | 11 (0) | 94.1% (32/34) | 66.7% (8/12) | 88.9% (8/9) | 100.0% (1/1) | 4.3% (1/23) | 100.0% (31/31) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 0.4% (1/277) |
| `C3a_hybrid_gate_off` | 11 (0) | 97.1% (33/34) | 83.3% (10/12) | 83.3% (10/12) | 100.0% (1/1) | 4.3% (1/23) | 100.0% (31/31) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 0.0% (0/182) |
| `C3b_hybrid_gate_on` | 11 (0) | 94.1% (32/34) | 75.0% (9/12) | 90.0% (9/10) | 100.0% (1/1) | 4.3% (1/23) | 100.0% (31/31) / 100.0% (1/1) | 0 FP / 1 TP | 0 | 0.0% (0/182) |

| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 0.0% (0/1) | 0.0% (0/1) | 0 | 47,038 | 14,557 | 2,527 | 64,122 | $1.3373 | 32.7s |
| `C2_agentic_hook` | 100.0% (1/1) | 14.3% (1/7) | 9 | 48,234 | 326,900 | 5,760 | 380,894 | $3.3660 | 81.0s |
| `C3a_hybrid_gate_off` | 100.0% (1/1) | 33.3% (1/3) | 0 | 25,172 | 17,466 | 3,774 | 46,412 | $0.9820 | 46.5s |
| `C3b_hybrid_gate_on` | 100.0% (1/1) | 33.3% (1/3) | 0 | 25,172 | 17,466 | 3,774 | 46,412 | $0.9820 | 46.5s |

## 4. Evaluation Split — Disjoint Independent (Zero Shared Issues with Dev)

| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 4 (0) | 94.1% (16/17) | 90.0% (9/10) | 90.0% (9/10) | N/A (0/0) | 0.0% (0/7) | 100.0% (18/18) / N/A (0/0) | 0 FP / 0 TP | 0 | 11.5% (6/52) |
| `C2_agentic_hook` | 4 (0) | 88.2% (15/17) | 70.0% (7/10) | 100.0% (7/7) | N/A (0/0) | 0.0% (0/7) | 100.0% (18/18) / N/A (0/0) | 0 FP / 0 TP | 0 | 0.0% (0/111) |
| `C3a_hybrid_gate_off` | 4 (0) | 94.1% (16/17) | 90.0% (9/10) | 90.0% (9/10) | N/A (0/0) | 0.0% (0/7) | 100.0% (18/18) / N/A (0/0) | 0 FP / 0 TP | 0 | 0.0% (0/72) |
| `C3b_hybrid_gate_on` | 4 (0) | 88.2% (15/17) | 80.0% (8/10) | 100.0% (8/8) | N/A (0/0) | 0.0% (0/7) | 100.0% (18/18) / N/A (0/0) | 0 FP / 1 TP | 0 | 0.0% (0/72) |

| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 0.0% (0/1) | 0.0% (0/1) | 0 | 47,141 | 13,344 | 2,558 | 63,042 | $0.4857 | 33.0s |
| `C2_agentic_hook` | 100.0% (1/1) | 25.0% (1/4) | 9.8 | 48,490 | 335,360 | 5,720 | 389,570 | $1.2417 | 82.0s |
| `C3a_hybrid_gate_off` | 100.0% (1/1) | 50.0% (1/2) | 0 | 24,059 | 17,792 | 3,949 | 45,800 | $0.3544 | 48.5s |
| `C3b_hybrid_gate_on` | 100.0% (1/1) | 50.0% (1/2) | 0 | 24,059 | 17,792 | 3,949 | 45,800 | $0.3544 | 48.5s |

## 5. Sequence Test (#873→#874→#876, #865→#879, #867→#877)

| Condition | PRs (Fail) | Issue Acc | Close Recall | Close Prec | Implicit Recall | False Close Rate | Stage-1 Recall (Implicit) | Gate Block (FP / TP) | Needs Review | Unverified Citations |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | 7 (0) | 100.0% (17/17) | 80.0% (4/5) | 100.0% (4/4) | 100.0% (1/1) | 0.0% (0/12) | 100.0% (17/17) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 7.1% (6/84) |
| `C2_agentic_hook` | 7 (0) | 94.1% (16/17) | 40.0% (2/5) | 100.0% (2/2) | 100.0% (1/1) | 0.0% (0/12) | 100.0% (17/17) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 0.6% (1/179) |
| `C3a_hybrid_gate_off` | 7 (0) | 100.0% (17/17) | 60.0% (3/5) | 100.0% (3/3) | 100.0% (1/1) | 0.0% (0/12) | 100.0% (17/17) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 0.0% (0/126) |
| `C3b_hybrid_gate_on` | 7 (0) | 100.0% (17/17) | 60.0% (3/5) | 100.0% (3/3) | 100.0% (1/1) | 0.0% (0/12) | 100.0% (17/17) / 100.0% (1/1) | 0 FP / 0 TP | 0 | 0.0% (0/126) |

| Condition | Doc Drift Recall | Doc Drift Prec | Avg Tool Calls | Avg Uncached In/PR | Avg Cached In/PR | Avg Output/PR | Avg Total Tok/PR | Est. API Equiv (USD)* | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `C1_adhoc` | N/A (0/0) | N/A (0/0) | 0 | 47,461 | 12,709 | 2,404 | 62,574 | $0.8436 | 31.3s |
| `C2_agentic_hook` | N/A (0/0) | N/A (0/0) | 7.4 | 47,572 | 315,721 | 5,626 | 368,919 | $2.0861 | 79.1s |
| `C3a_hybrid_gate_off` | N/A (0/0) | N/A (0/0) | 0 | 24,526 | 17,792 | 3,484 | 45,802 | $0.6007 | 43.5s |
| `C3b_hybrid_gate_on` | N/A (0/0) | N/A (0/0) | 0 | 24,526 | 17,792 | 3,484 | 45,802 | $0.6007 | 43.5s |

## 6. Per-PR Breakdown (Issue Acc · Close Recall · False Closes · Total Tokens)

| PR | Split | Seq | Category | `C1_adhoc` | `C2_agentic_hook` | `C3a_hybrid_gate_off` | `C3b_hybrid_gate_on` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #871 | dev_pilot | - | A_implicit_resolution | Acc 5/6, Cls 1/1, FC 1, Doc 0/0, 61.8k tok (0t) | Acc 6/6, Cls 1/1, FC 0, Doc 0/0, 192.3k tok (5t) | Acc 6/6, Cls 1/1, FC 0, Doc 0/0, 46.8k tok (0t) | Acc 6/6, Cls 1/1, FC 0, Doc 0/0, 46.8k tok (0t) |
| #878 | dev_pilot | - | A_implicit_resolution | Acc 5/5, Cls 1/1, FC 0, Doc 0/0, 63.9k tok (0t) | Acc 5/5, Cls 1/1, FC 0, Doc 0/0, 390.9k tok (11t) | Acc 5/5, Cls 1/1, FC 0, Doc 0/0, 51.5k tok (0t) | Acc 5/5, Cls 1/1, FC 0, Doc 0/0, 51.5k tok (0t) |
| #865 | dev_pilot | seq_cast_budget | B_mixed_close_keep | Acc 5/5, Cls 3/3, FC 0, Doc 0/0, 62.2k tok (0t) | Acc 4/5, Cls 1/3, FC 0, Doc 0/0, 472.5k tok (8t) | Acc 5/5, Cls 2/3, FC 0, Doc 0/0, 46.0k tok (0t) | Acc 5/5, Cls 2/3, FC 0, Doc 0/0, 46.0k tok (0t) |
| #873 | dev_pilot | seq_750_persistence | C_multi_pr_sequence | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 63.9k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 483.3k tok (8t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 51.0k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 51.0k tok (0t) |
| #771 | dev_pilot | - | D_false_positive_trap | Acc 3/5, Cls 0/0, FC 2, Doc 0/0, 74.2k tok (0t) | Acc 4/5, Cls 0/0, FC 0, Doc 0/0, 533.0k tok (11t) | Acc 5/5, Cls 0/0, FC 0, Doc 0/0, 57.7k tok (0t) | Acc 5/5, Cls 0/0, FC 0, Doc 0/0, 57.7k tok (0t) |
| #853 | dev_pilot | - | F_clean_positive | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 64.3k tok (0t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 199.5k tok (7t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 30.7k tok (0t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 30.7k tok (0t) |
| #879 | eval_sequence_or_overlap | seq_cast_budget | A_implicit_resolution | Acc 3/3, Cls 1/1, FC 0, Doc 0/0, 65.4k tok (0t) | Acc 3/3, Cls 1/1, FC 0, Doc 0/0, 314.3k tok (9t) | Acc 3/3, Cls 1/1, FC 0, Doc 0/0, 46.1k tok (0t) | Acc 3/3, Cls 1/1, FC 0, Doc 0/0, 46.1k tok (0t) |
| #867 | eval_sequence_or_overlap | seq_keyboard_input | A_implicit_resolution | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 63.2k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 234.3k tok (5t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 47.1k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 47.1k tok (0t) |
| #855 | eval_independent | - | B_mixed_close_keep | Acc 12/12, Cls 7/7, FC 0, Doc 0/0, 75.5k tok (0t) | Acc 10/12, Cls 5/7, FC 0, Doc 0/0, 737.7k tok (23t) | Acc 12/12, Cls 7/7, FC 0, Doc 0/0, 59.7k tok (0t) | Acc 11/12, Cls 6/7, FC 0, Doc 0/0, 59.7k tok (0t) |
| #851 | eval_independent | - | B_mixed_close_keep | Acc 2/3, Cls 1/2, FC 0, Doc 0/0, 72.7k tok (0t) | Acc 3/3, Cls 1/2, FC 0, Doc 0/0, 192.5k tok (4t) | Acc 2/3, Cls 1/2, FC 0, Doc 0/0, 41.8k tok (0t) | Acc 2/3, Cls 1/2, FC 0, Doc 0/0, 41.8k tok (0t) |
| #874 | eval_sequence_or_overlap | seq_750_persistence | C_multi_pr_sequence | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 63.5k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 638.8k tok (11t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 48.9k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 48.9k tok (0t) |
| #876 | eval_sequence_or_overlap | seq_750_persistence | C_multi_pr_sequence | Acc 1/1, Cls 0/1, FC 0, Doc 0/0, 56.8k tok (0t) | Acc 1/1, Cls 0/1, FC 0, Doc 0/0, 227.9k tok (5t) | Acc 1/1, Cls 0/1, FC 0, Doc 0/0, 35.7k tok (0t) | Acc 1/1, Cls 0/1, FC 0, Doc 0/0, 35.7k tok (0t) |
| #846 | eval_sequence_or_overlap | - | D_false_positive_trap | Acc 2/4, Cls 0/0, FC 0, Doc 0/0, 75.5k tok (0t) | Acc 4/4, Cls 0/0, FC 0, Doc 0/0, 612.5k tok (8t) | Acc 4/4, Cls 0/0, FC 0, Doc 0/0, 54.9k tok (0t) | Acc 4/4, Cls 0/0, FC 0, Doc 0/0, 54.9k tok (0t) |
| #880 | eval_sequence_or_overlap | - | D_false_positive_trap | Acc 3/3, Cls 0/0, FC 1, Doc 0/0, 65.8k tok (0t) | Acc 3/3, Cls 0/0, FC 1, Doc 0/0, 392.4k tok (16t) | Acc 3/3, Cls 0/0, FC 1, Doc 0/0, 48.9k tok (0t) | Acc 3/3, Cls 0/0, FC 1, Doc 0/0, 48.9k tok (0t) |
| #677 | eval_independent | - | E_doc_drift | Acc 1/1, Cls 0/0, FC 0, Doc 0/1, 49.3k tok (0t) | Acc 1/1, Cls 0/0, FC 0, Doc 1/1, 388.4k tok (7t) | Acc 1/1, Cls 0/0, FC 0, Doc 1/1, 47.2k tok (0t) | Acc 1/1, Cls 0/0, FC 0, Doc 1/1, 47.2k tok (0t) |
| #877 | eval_sequence_or_overlap | seq_keyboard_input | E_doc_drift | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 63.0k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 211.4k tok (6t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 45.7k tok (0t) | Acc 2/2, Cls 0/0, FC 0, Doc 0/0, 45.7k tok (0t) |
| #866 | eval_independent | - | F_clean_positive | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 54.6k tok (0t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 239.7k tok (5t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 34.6k tok (0t) | Acc 1/1, Cls 1/1, FC 0, Doc 0/0, 34.6k tok (0t) |

## 7. C0 Historical Observation Baseline (Merge-Time Sync vs Sweep Delay)

- Across 17 observed PRs, **1/17** resolved issues were closed at merge time while **16/17** waited for delayed manual sweeps (wall-clock delay only; NOT equivalent to Human Active Time).
