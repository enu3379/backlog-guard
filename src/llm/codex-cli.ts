import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { LlmAnalysisProposalSchema } from '../schema/index.js';
import {
  type LlmInvokeRequest,
  type LlmInvokeResult,
  type LlmProvider,
  PROPOSAL_JSON_SCHEMA,
  normalizeRawProposal,
} from './provider.js';

export interface CodexCliProviderOptions {
  codexBin?: string;
  codexHome?: string;
  model?: string;
  reasoningEffort?: 'low' | 'medium' | 'high';
  timeoutMs?: number;
}

function readConfiguredModel(codexHome?: string): string | null {
  try {
    const homeDir = codexHome ?? process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex');
    const cfgPath = path.join(homeDir, 'config.toml');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const m = raw.match(/^model\s*=\s*"([^"]+)"/m);
    return m ? m[1]! : null;
  } catch {
    return null;
  }
}

/** Approximate pricing table (USD per 1M tokens) for transparent cost estimation */
function estimateUsd(
  inputTokens: number,
  cachedInputTokens: number,
  outputTokens: number,
  model: string,
): number {
  const uncached = Math.max(0, inputTokens - cachedInputTokens);
  // Conservative GPT-5 / o-series mini-to-standard estimate; overridden if mini
  const isMini = /mini|spark|nano|flash/i.test(model);
  const inRate = isMini ? 0.25 : 2.0;
  const cachedRate = isMini ? 0.025 : 0.5;
  const outRate = isMini ? 2.0 : 8.0;
  const usd =
    (uncached * inRate + cachedInputTokens * cachedRate + outputTokens * outRate) / 1_000_000;
  return Number(usd.toFixed(6));
}

export class CodexCliProvider implements LlmProvider {
  readonly name = 'codex-cli';
  private readonly codexBin: string;
  private readonly codexHome?: string;
  private readonly defaultModel: string;
  private readonly reasoningEffort: 'low' | 'medium' | 'high';
  private readonly timeoutMs: number;

  constructor(options: CodexCliProviderOptions = {}) {
    this.codexBin = options.codexBin ?? 'codex';
    this.codexHome = options.codexHome ?? process.env.CODEX_HOME;
    this.defaultModel = options.model ?? readConfiguredModel(this.codexHome) ?? '';
    this.reasoningEffort = options.reasoningEffort ?? 'low';
    this.timeoutMs = options.timeoutMs ?? 240_000;
  }

  async invoke(req: LlmInvokeRequest): Promise<LlmInvokeResult> {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backlog-guard-codex-'));
    const schemaPath = path.join(tmpDir, 'schema.json');
    const outPath = path.join(tmpDir, 'last-message.json');
    fs.writeFileSync(schemaPath, JSON.stringify(PROPOSAL_JSON_SCHEMA, null, 2));

    const model = req.model ?? this.defaultModel;
    const args = [
      'exec',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--json',
      '--output-schema',
      schemaPath,
      '-o',
      outPath,
      '-c',
      `model_reasoning_effort="${this.reasoningEffort}"`,
    ];
    if (model) {
      args.push('-m', model);
    }
    args.push('-'); // read prompt from stdin

    const start = Date.now();
    const runCwd = req.workspaceDir ?? tmpDir;
    const childEnv = this.codexHome
      ? { ...process.env, CODEX_HOME: this.codexHome }
      : { ...process.env };
    try {
      const { stdout, stderr, exitCode } = await new Promise<{
        stdout: string;
        stderr: string;
        exitCode: number | null;
      }>((resolve, reject) => {
        const child = spawn(this.codexBin, args, {
          cwd: runCwd,
          env: childEnv,
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        const timer = setTimeout(() => {
          child.kill('SIGTERM');
          reject(new Error(`codex exec timed out after ${this.timeoutMs}ms`));
        }, this.timeoutMs);

        child.stdout.on('data', (chunk) => {
          stdout += chunk.toString();
        });
        child.stderr.on('data', (chunk) => {
          stderr += chunk.toString();
        });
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
        throw new Error(
          `codex exec exited with code ${exitCode}. stderr=${stderr.slice(0, 500)} stdout=${stdout.slice(0, 500)}`,
        );
      }

      // Parse JSONL events for exact token usage, tool calls, turns, and detected model
      let inputTokens = 0;
      let cachedInputTokens = 0;
      let outputTokens = 0;
      let toolCalls = 0;
      let turns = 0;
      let resolvedModel = model || 'codex-default';
      let lastAgentText = '';

      for (const line of stdout.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('{')) continue;
        try {
          const ev = JSON.parse(trimmed) as Record<string, unknown>;
          if (typeof ev.model === 'string') resolvedModel = ev.model;
          if (ev.type === 'turn.completed' && ev.usage && typeof ev.usage === 'object') {
            turns++;
            const u = ev.usage as Record<string, unknown>;
            inputTokens += Number(u.input_tokens ?? 0);
            cachedInputTokens += Number(u.cached_input_tokens ?? 0);
            outputTokens += Number(u.output_tokens ?? 0);
          }
          if (ev.type === 'item.completed' && ev.item && typeof ev.item === 'object') {
            const itemObj = ev.item as Record<string, unknown>;
            if (itemObj.type === 'command_execution' || itemObj.type === 'mcp_tool_call') {
              toolCalls++;
            }
            if (itemObj.type === 'agent_message' && typeof itemObj.text === 'string') {
              lastAgentText = itemObj.text;
            }
          }
        } catch {
          // ignore non-JSON lines
        }
      }

      const rawText = fs.existsSync(outPath)
        ? fs.readFileSync(outPath, 'utf8').trim()
        : lastAgentText.trim();
      if (!rawText) {
        throw new Error(`codex exec produced empty output. stderr=${stderr.slice(0, 400)}`);
      }

      const parsedJson = JSON.parse(rawText);
      const proposal = LlmAnalysisProposalSchema.parse(normalizeRawProposal(parsedJson));
      const uncachedInputTokens = Math.max(0, inputTokens - cachedInputTokens);
      const totalTokens = inputTokens + outputTokens;

      return {
        proposal,
        rawText,
        tokenUsage: {
          inputTokens,
          uncachedInputTokens,
          cachedInputTokens,
          outputTokens,
          totalTokens,
          toolCalls,
          turns: Math.max(1, turns),
          estimatedCostUsd: estimateUsd(inputTokens, cachedInputTokens, outputTokens, resolvedModel),
          latencyMs,
          provider: this.codexHome?.endsWith('.codex2') ? 'codex2-cli' : this.name,
          model: resolvedModel,
        },
      };
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}
