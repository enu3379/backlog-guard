#!/usr/bin/env node
/**
 * Archives pre-freeze pilot caches and writes an immutable SHA-256 freeze manifest
 * (benchmark/runs/v1-frozen/EXPERIMENT-FREEZE-v1.json) before launching the 17-PR main run.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RUN_DIR = path.join(ROOT, 'benchmark', 'runs', 'v1-frozen');

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

// 1. Archive pre-freeze pilot traces so zero stale cache can contaminate v1-frozen
const oldTraces = path.join(ROOT, 'benchmark', 'traces');
const archiveDir = path.join(ROOT, 'benchmark', 'archive-pilot-v0');
if (fs.existsSync(oldTraces) && !fs.existsSync(path.join(archiveDir, 'traces'))) {
  fs.mkdirSync(archiveDir, { recursive: true });
  fs.renameSync(oldTraces, path.join(archiveDir, 'traces'));
  for (const f of [
    'pilot-6pr-results.json',
    'pilot-6pr-results.md',
    'pilot-6pr-v1-results.json',
    'pilot-6pr-v1-results.md',
  ]) {
    const src = path.join(ROOT, 'benchmark', f);
    if (fs.existsSync(src)) fs.renameSync(src, path.join(archiveDir, f));
  }
}

fs.mkdirSync(path.join(RUN_DIR, 'traces'), { recursive: true });
fs.mkdirSync(path.join(RUN_DIR, 'reports'), { recursive: true });

// 2. Hash all frozen code, prompts, verifier, scorer, ground truth, and main17 snapshots
const srcFiles = walkFiles(path.join(ROOT, 'src')).sort();
const gt = JSON.parse(fs.readFileSync(path.join(ROOT, 'benchmark', 'ground-truth.json'), 'utf8'));
const main17Prs = gt.entries.filter((e) => e.inMain17).map((e) => e.prNumber);

const hashes = {};
for (const f of srcFiles) {
  hashes[path.relative(ROOT, f)] = sha256File(f);
}
for (const rel of [
  'package.json',
  'benchmark/ground-truth.json',
  'snapshots/manifest.json',
  'snapshots/temporal-audit.json',
  ...main17Prs.map((n) => `snapshots/pr-${n}.json`),
]) {
  hashes[rel] = sha256File(path.join(ROOT, rel));
}

let gitHead = 'uncommitted';
try {
  gitHead = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  // repo not yet initialized
}

const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), '.codex2');
const codex2Cfg = fs.readFileSync(path.join(CODEX_HOME, 'config.toml'), 'utf8');
const codex2ModelMatch = codex2Cfg.match(/^model\s*=\s*"([^"]+)"/m);

const manifest = {
  experimentVersion: 'v1-frozen',
  frozenAt: new Date().toISOString(),
  gitHead,
  provider: {
    name: 'codex2-cli',
    codexHome: CODEX_HOME,
    configuredModel: codex2ModelMatch ? codex2ModelMatch[1] : 'unknown',
    reasoningEffort: 'low',
    verifiedAuth: 'Logged in using ChatGPT',
  },
  dataset: {
    main17Count: main17Prs.length,
    devPilotPrs: gt.entries.filter((e) => e.inMain17 && e.split === 'dev_pilot').map((e) => e.prNumber),
    evalAllPrs: gt.entries.filter((e) => e.inMain17 && e.split !== 'dev_pilot').map((e) => e.prNumber),
    evalIndependentPrs: gt.entries.filter((e) => e.inMain17 && e.split === 'eval_independent').map((e) => e.prNumber),
    sequenceTestPrs: gt.entries.filter((e) => e.inMain17 && e.sequenceGroup !== null).map((e) => e.prNumber),
  },
  conditions: ['C1_adhoc', 'C2_agentic_hook', 'C3a_hybrid_gate_off', 'C3b_hybrid_gate_on'],
  stalePilotCachesArchivedTo: 'benchmark/archive-pilot-v0/',
  fileSha256: hashes,
};

const outPath = path.join(RUN_DIR, 'EXPERIMENT-FREEZE-v1.json');
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
console.log(`Wrote freeze manifest (${Object.keys(hashes).length} hashed artifacts) to ${outPath}`);
