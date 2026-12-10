import type { LlmAnalysisProposal, TokenUsage } from '../schema/index.js';

export type BenchmarkCondition =
  | 'C1_adhoc'
  | 'C2_engineered_hook'
  | 'C2_agentic_hook'
  | 'C3a_hybrid_gate_off'
  | 'C3b_hybrid_gate_on';

export interface LlmInvokeRequest {
  prNumber: number;
  condition: BenchmarkCondition;
  prompt: string;
  model?: string;
  /** Optional staged read-only workspace directory for agentic hook exploration */
  workspaceDir?: string;
}

export interface LlmInvokeResult {
  proposal: LlmAnalysisProposal;
  tokenUsage: TokenUsage;
  rawText?: string;
}

export interface LlmProvider {
  readonly name: string;
  invoke(req: LlmInvokeRequest): Promise<LlmInvokeResult>;
}

/**
 * OpenAI strict-mode compatible JSON Schema for codex exec --output-schema.
 * Every object has additionalProperties: false and all keys in required.
 */
export const PROPOSAL_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['prIntentSummary', 'isAuditOrCommentOnlyPr', 'proposals', 'newFollowUps'],
  properties: {
    prIntentSummary: { type: 'string' },
    isAuditOrCommentOnlyPr: { type: 'boolean' },
    proposals: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'backlogId',
          'proposedAction',
          'confidence',
          'summary',
          'requirements',
          'remainingWork',
          'duplicateOfId',
          'suggestedFollowUpTitle',
          'suggestedFollowUpReason',
        ],
        properties: {
          backlogId: { type: 'string' },
          proposedAction: {
            type: 'string',
            enum: [
              'CLOSE_CANDIDATE',
              'KEEP_OPEN_PARTIAL',
              'DUPLICATE_OR_SUPERSEDED',
              'FOLLOW_UP_NEEDED',
              'DOC_DRIFT',
              'NO_ACTION',
            ],
          },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          summary: { type: 'string' },
          requirements: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['requirementQuote', 'status', 'rationale', 'citations'],
              properties: {
                requirementQuote: { type: 'string' },
                status: {
                  type: 'string',
                  enum: ['met', 'partially_met', 'not_met', 'out_of_scope', 'uncertain'],
                },
                rationale: { type: 'string' },
                citations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['filePath', 'diffSnippet', 'kind'],
                    properties: {
                      filePath: { type: 'string' },
                      diffSnippet: { type: 'string' },
                      kind: {
                        type: 'string',
                        enum: ['code_change', 'test_change', 'doc_change', 'config_change'],
                      },
                    },
                  },
                },
              },
            },
          },
          remainingWork: {
            type: 'array',
            items: { type: 'string' },
          },
          duplicateOfId: { type: ['string', 'null'] },
          suggestedFollowUpTitle: { type: ['string', 'null'] },
          suggestedFollowUpReason: { type: ['string', 'null'] },
        },
      },
    },
    newFollowUps: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'reason', 'relatedBacklogIds', 'citations'],
        properties: {
          title: { type: 'string' },
          reason: { type: 'string' },
          relatedBacklogIds: { type: 'array', items: { type: 'string' } },
          citations: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['filePath', 'diffSnippet', 'kind'],
              properties: {
                filePath: { type: 'string' },
                diffSnippet: { type: 'string' },
                kind: {
                  type: 'string',
                  enum: ['code_change', 'test_change', 'doc_change', 'config_change'],
                },
              },
            },
          },
        },
      },
    },
  },
} as const;

export function normalizeRawProposal(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const obj = raw as Record<string, unknown>;
  const proposals = Array.isArray(obj.proposals)
    ? obj.proposals.map((p) => {
        if (!p || typeof p !== 'object') return p;
        const item = { ...(p as Record<string, unknown>) };
        if (item.duplicateOfId === null || item.duplicateOfId === '') delete item.duplicateOfId;
        if (item.suggestedFollowUpTitle === null || item.suggestedFollowUpTitle === '')
          delete item.suggestedFollowUpTitle;
        if (item.suggestedFollowUpReason === null || item.suggestedFollowUpReason === '')
          delete item.suggestedFollowUpReason;
        return item;
      })
    : [];
  return {
    ...obj,
    proposals,
  };
}
