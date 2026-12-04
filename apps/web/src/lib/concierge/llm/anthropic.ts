import Anthropic from "@anthropic-ai/sdk";
import { LlmUnavailableError, type LlmContentBlock, type LlmProvider, type LlmStopReason } from "@/lib/concierge/llm/types";

/**
 * Claude via the Messages API (beta namespace, for server-side refusal
 * fallbacks). Streaming, adaptive thinking (always on for current Opus),
 * effort from env, automatic prompt caching of the stable prefix.
 *
 * Reads no env itself: the key is passed in by server.ts (server-only), which
 * lets the eval script load this module outside Next.
 */

export interface AnthropicProviderOptions {
  apiKey: string;
  model: string;
  effort: "low" | "medium" | "high";
  timeoutMs: number;
}

const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];

function stopReasonOf(reason: string | null): LlmStopReason {
  return reason === "end_turn" || reason === "tool_use" || reason === "max_tokens" || reason === "refusal" ? reason : "other";
}

export function createAnthropicProvider(opts: AnthropicProviderOptions): LlmProvider {
  const client = new Anthropic({ apiKey: opts.apiKey, maxRetries: 2, timeout: opts.timeoutMs });

  return {
    name: `anthropic:${opts.model}`,
    async streamTurn(req, onText) {
      try {
        const stream = client.beta.messages.stream(
          {
            model: opts.model,
            max_tokens: req.maxTokens,
            system: req.system,
            messages: req.messages,
            tools: req.tools,
            tool_choice: { type: "auto" },
            output_config: { effort: opts.effort },
            // Caches tools + system + conversation so far; each turn only pays for what's new.
            cache_control: { type: "ephemeral" },
            betas: BETAS,
            // On a policy decline, the API retries on a fallback model in the same call.
            fallbacks: "default",
          },
          { signal: req.signal },
        );
        stream.on("text", (delta) => onText(delta));
        const message = await stream.finalMessage();
        return {
          // Assistant content goes back to the API unchanged on the next request.
          content: message.content as LlmContentBlock[],
          stopReason: stopReasonOf(message.stop_reason),
          inputTokens:
            message.usage.input_tokens + (message.usage.cache_read_input_tokens ?? 0) + (message.usage.cache_creation_input_tokens ?? 0),
          outputTokens: message.usage.output_tokens,
        };
      } catch (err) {
        if (err instanceof Anthropic.APIUserAbortError) throw new LlmUnavailableError("The request took too long.", true);
        if (err instanceof Anthropic.RateLimitError) throw new LlmUnavailableError("The assistant is busy right now.", true);
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
          throw new LlmUnavailableError("The assistant isn't configured correctly.", false);
        }
        if (err instanceof Anthropic.BadRequestError) throw new LlmUnavailableError("The assistant couldn't handle that request.", false);
        if (err instanceof Anthropic.InternalServerError || err instanceof Anthropic.APIConnectionError) {
          throw new LlmUnavailableError("The assistant is unavailable right now.", true);
        }
        if (err instanceof Anthropic.APIError) throw new LlmUnavailableError("The assistant hit an error.", true);
        throw err;
      }
    },
  };
}
