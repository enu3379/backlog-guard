PR #890 partially addressed this issue. Remaining:
- [ ] Record the same-runner, same-Node, same-SHA comparison for the existing 500-seed and crafting Worker workloads in standalone and normal concurrent conditions, including thread CPU, process CPU, wall time, GC, peak RSS, and host load.
- [ ] Complete the audit record for host clocks, timers, and timing assertions across test and src.

(Backlog Guard C3b proposal, approved by the repository owner.)