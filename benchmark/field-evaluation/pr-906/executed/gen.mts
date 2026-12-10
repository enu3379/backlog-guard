import { readFileSync, writeFileSync } from 'node:fs';
// BG_V11_GATE = path to src/verifier/deterministic-gate.ts in the local v1.1 command-builder worktree (not included)
const { buildSuggestedCommands } = await import(process.env.BG_V11_GATE!);
const [reportPath, out] = process.argv.slice(2);
const r = JSON.parse(readFileSync(reportPath!, 'utf8'));
const cmds = r.decisions.flatMap((d: any) => buildSuggestedCommands(r.repo, d, r.prNumber));
writeFileSync(out!, cmds.join('\n') + '\n');
console.log(cmds.length);
