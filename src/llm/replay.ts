import fs from 'node:fs';
import path from 'node:path';
import { LlmAnalysisProposalSchema, TokenUsageSchema } from '../schema/index.js';
import type { LlmInvokeRequest, LlmInvokeResult, LlmProvider } from './provider.js';

export interface SavedTraceEnvelope {
  prNumber: number;
  condition: string;
  recordedAt: string;
  promptChars: number;
  proposal: unknown;
  tokenUsage: unknown;
}

/**
 * Zero-key offline replay provider.
 * Replays recorded LLM proposals so evaluators can re-run the entire deterministic
 * verification gate, report generator, and benchmark scorer without API keys or logins.
 */
export class ReplayProvider implements LlmProvider {
  readonly name = 'replay';
  constructor(private readonly tracesRootDir: string) {}

  async invoke(req: LlmInvokeRequest): Promise<LlmInvokeResult> {
    // C3a and C3b share the exact same Stage-2 LLM proposal (differing only in Stage-3 Gate ON vs OFF)
    const dirCondition =
      req.condition === 'C3a_hybrid_gate_off' || req.condition === 'C3b_hybrid_gate_on'
        ? 'C3_hybrid'
        : req.condition;
    const candidates = [
      path.join(this.tracesRootDir, req.condition, `pr-${req.prNumber}.json`),
      path.join(this.tracesRootDir, dirCondition, `pr-${req.prNumber}.json`),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) {
      throw new Error(
        `Replay trace not found for PR #${req.prNumber} (${req.condition}). Checked: ${candidates.join(', ')}`,
      );
    }
    const env = JSON.parse(fs.readFileSync(found, 'utf8')) as SavedTraceEnvelope;
    return {
      proposal: LlmAnalysisProposalSchema.parse(env.proposal),
      tokenUsage: TokenUsageSchema.parse(env.tokenUsage),
    };
  }
}

export function saveTrace(
  tracesRootDir: string,
  req: LlmInvokeRequest,
  result: LlmInvokeResult,
): string {
  const dirCondition =
    req.condition === 'C3a_hybrid_gate_off' || req.condition === 'C3b_hybrid_gate_on'
      ? 'C3_hybrid'
      : req.condition;
  const dir = path.join(tracesRootDir, dirCondition);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `pr-${req.prNumber}.json`);
  const payload: SavedTraceEnvelope = {
    prNumber: req.prNumber,
    condition: dirCondition,
    recordedAt: new Date().toISOString(),
    promptChars: req.prompt.length,
    proposal: result.proposal,
    tokenUsage: result.tokenUsage,
  };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
  return filePath;
}
