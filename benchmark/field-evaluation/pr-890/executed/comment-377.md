PR #890 partially addressed this issue. Remaining:
- [ ] Complete cold and warm baselines on the relevant Linux ARM64 and operating targets, and profile crafting and CI workloads with allocation, cache, serialization, and Worker transfer costs separated.
- [ ] Use those profiles to select TypeScript optimizations and determine whether any remaining numeric kernel warrants a Rust/WASM comparison.

(Backlog Guard C3b proposal, approved by the repository owner.)