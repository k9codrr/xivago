import type Anthropic from "@anthropic-ai/sdk";

/**
 * The one thing the agent loop needs from a model provider: run a turn,
 * stream its text, return the finished content. Messages and tools use the
 * Anthropic SDK's own types; another provider would translate to them.
 */

export type LlmMessage = Anthropic.Beta.BetaMessageParam;
export type LlmContentBlock = Anthropic.Beta.BetaContentBlockParam;
export type LlmTool = Anthropic.Beta.BetaTool;

export type LlmStopReason = "end_turn" | "tool_use" | "max_tokens" | "refusal" | "other";

export interface LlmTurnRequest {
  system: string;
  messages: LlmMessage[];
  tools: LlmTool[];
  maxTokens: number;
  signal: AbortSignal;
}

export interface LlmTurnResult {
  /** Exactly as the model returned it, ready to be replayed in later requests. */
  content: LlmContentBlock[];
  stopReason: LlmStopReason;
  inputTokens: number;
  outputTokens: number;
}

export interface LlmProvider {
  readonly name: string;
  streamTurn(req: LlmTurnRequest, onText: (delta: string) => void): Promise<LlmTurnResult>;
}

/** A failure the user can retry (rate limits, overload, timeouts). */
export class LlmUnavailableError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "LlmUnavailableError";
  }
}
