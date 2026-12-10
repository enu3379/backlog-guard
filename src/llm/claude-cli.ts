import { spawn } from 'node:child_process';
import { LlmAnalysisProposalSchema } from '../schema/index.js';
import {
  type LlmInvokeRequest,
  type LlmInvokeResult,
  type LlmProvider,
  PROPOSAL_JSON_SCHEMA,
  normalizeRawProposal,
} from './provider.js';

export interface ClaudeCliProviderOptions {
  claudeBin?: string;
  model?: string;
  timeoutMs?: number;
}

export class ClaudeCliProvider implements LlmProvider {
  readonly name = 'claude-cli';
  private readonly claudeBin: string;
  private readonly defaultModel: string;
  private readonly timeoutMs: number;

  constructor(options: ClaudeCliProviderOptions = {}) {
    this.claudeBin = options.claudeBin ?? 'claude';
    this.defaultModel = options.model ?? '';
    this.timeoutMs = options.timeoutMs ?? 180_000;
  }

  async invoke(req: LlmInvokeRequest): Promise<LlmInvokeResult> {
    const model = req.model ?? this.defaultModel;
    const args = [
      '-p',
      '--output-format',
      'json',
      '--json-schema',
      JSON.stringify(PROPOSAL_JSON_SCHEMA),
      '--no-session-persistence',
    ];
    if (model) args.push('--model', model);

    const start = Date.now();
    const { stdout, stderr, exitCode } = await new Promise<{
      stdout: string;
      stderr: string;
      exitCode: number | null;
    }>((resolve, reject) => {
      const child = spawn(this.claudeBin, args, { stdio: ['pipe', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error(`claude CLI timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);

      child.stdout.on('data', (c) => (stdout += c.toString()));
      child.stderr.on('data', (c) => (stderr += c.toString()));
      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({ stdout, stderr, exitCode: code });
      });
      child.stdin.write(req.prompt);
      child.stdin.end();
    });

    const latencyMs = Date.now() - start;
    if (exitCode !== 0) {
      throw new Error(`claude CLI exited with code ${exitCode}: ${stderr.slice(0, 400)}`);
    }

    const envelope = JSON.parse(stdout) as Record<string, unknown>;
    const rawStructured =
      envelope.structured_output ??
      (typeof envelope.result === 'string' ? JSON.parse(envelope.result) : envelope.result);
    const proposal = LlmAnalysisProposalSchema.parse(normalizeRawProposal(rawStructured));
    const usage = (envelope.usage ?? {}) as Record<string, unknown>;
    const inputTokens = Number(usage.input_tokens ?? 0);
    const cachedInputTokens = Number(usage.cache_read_input_tokens ?? 0);
    const outputTokens = Number(usage.output_tokens ?? 0);
    const cost =
      typeof envelope.total_cost_usd === 'number' ? envelope.total_cost_usd : undefined;

    return {
      proposal,
      rawText: JSON.stringify(rawStructured),
      tokenUsage: {
        inputTokens,
        uncachedInputTokens: Math.max(0, inputTokens - cachedInputTokens),
        cachedInputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
        toolCalls: 0,
        turns: 1,
        estimatedCostUsd: cost,
        latencyMs,
        provider: this.name,
        model: model || 'claude-default',
      },
    };
  }
}
