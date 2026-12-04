import { LlmUnavailableError, type LlmContentBlock, type LlmMessage, type LlmProvider, type LlmStopReason, type LlmTool } from "@/lib/concierge/llm/types";

/**
 * Google Gemini through the Generative Language REST API (streaming, function
 * calling). The agent loop speaks Anthropic-shaped messages, so this adapter
 * translates them both ways:
 *   text            <-> { text }
 *   tool_use        <-> { functionCall: { name, args, id } }
 *   tool_result     <-> { functionResponse: { name, response, id } }
 * Thinking blocks from Claude turns are dropped (Gemini can't read them).
 *
 * Gemini thinking models sign their function calls ("thoughtSignature") and
 * want the signature back next time. Anthropic-shaped blocks have nowhere to
 * keep it, so signatures live in memory by call id; after a restart, or for
 * calls Claude made, the documented placeholder is sent instead.
 */

export interface GeminiProviderOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  /** For tests. */
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

const SKIP_SIGNATURE = "skip_thought_signature_validator";
const signatures = new Map<string, string>();
const MAX_SIGNATURES = 5000;

function rememberSignature(id: string, signature: string) {
  if (signatures.size >= MAX_SIGNATURES) {
    const oldest = signatures.keys().next().value;
    if (oldest !== undefined) signatures.delete(oldest);
  }
  signatures.set(id, signature);
}

// ── Request shapes ───────────────────────────────────────────────────────────

interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: { name: string; args?: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; response: Record<string, unknown>; id?: string };
}

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiChunk {
  candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  error?: { code?: number; message?: string; status?: string };
}

function toolResultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((b: unknown) => (b && typeof b === "object" && "text" in b && typeof (b as { text: unknown }).text === "string" ? (b as { text: string }).text : ""))
      .join("\n");
  }
  return "";
}

/** Anthropic-shaped history -> Gemini contents. Exported for tests. */
export function toGeminiContents(messages: LlmMessage[]): GeminiContent[] {
  const toolNames = new Map<string, string>();
  const out: GeminiContent[] = [];
  for (const m of messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts: GeminiPart[] = [];
    if (typeof m.content === "string") {
      if (m.content) parts.push({ text: m.content });
    } else {
      for (const block of m.content ?? []) {
        switch (block.type) {
          case "text":
            if (block.text) parts.push({ text: block.text });
            break;
          case "tool_use": {
            toolNames.set(block.id, block.name);
            parts.push({
              functionCall: { name: block.name, args: (block.input ?? {}) as Record<string, unknown>, id: block.id },
              thoughtSignature: signatures.get(block.id) ?? SKIP_SIGNATURE,
            });
            break;
          }
          case "tool_result": {
            const name = toolNames.get(block.tool_use_id) ?? "tool";
            const text = toolResultText(block.content);
            parts.push({ functionResponse: { name, id: block.tool_use_id, response: block.is_error ? { error: text } : { result: text } } });
            break;
          }
          default:
            // thinking / redacted_thinking and anything else Gemini can't use.
            break;
        }
      }
    }
    if (parts.length) out.push({ role, parts });
  }
  return out;
}

/** Our tool list -> Gemini function declarations (full JSON Schema via parametersJsonSchema). */
export function toGeminiTools(tools: LlmTool[]) {
  return [
    {
      functionDeclarations: tools.map((t) => {
        const { $schema: _ignored, ...schema } = t.input_schema as Record<string, unknown> & { $schema?: unknown };
        void _ignored;
        return { name: t.name, description: t.description ?? "", parametersJsonSchema: schema };
      }),
    },
  ];
}

function stopReasonOf(finish: string | undefined, hasCalls: boolean, blocked: boolean): LlmStopReason {
  if (blocked) return "refusal";
  if (hasCalls) return "tool_use";
  switch (finish) {
    case "STOP":
    case undefined:
      return "end_turn";
    case "MAX_TOKENS":
      return "max_tokens";
    case "SAFETY":
    case "PROHIBITED_CONTENT":
    case "BLOCKLIST":
    case "SPII":
    case "RECITATION":
      return "refusal";
    default:
      return "other";
  }
}

function httpError(status: number): LlmUnavailableError {
  if (status === 429) return new LlmUnavailableError("The assistant is busy right now.", true);
  if (status === 401 || status === 403) return new LlmUnavailableError("The assistant isn't configured correctly.", false);
  if (status === 400 || status === 404) return new LlmUnavailableError("The assistant couldn't handle that request.", false);
  return new LlmUnavailableError("The assistant is unavailable right now.", true);
}

let callSeq = 0;

export function createGeminiProvider(opts: GeminiProviderOptions): LlmProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  const base = opts.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta";

  return {
    name: `gemini:${opts.model}`,
    async streamTurn(req, onText) {
      const body = JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: toGeminiContents(req.messages),
        tools: toGeminiTools(req.tools),
        toolConfig: { functionCallingConfig: { mode: "AUTO" } },
        generationConfig: { maxOutputTokens: req.maxTokens },
      });
      const url = `${base}/models/${encodeURIComponent(opts.model)}:streamGenerateContent?alt=sse`;

      // Up to 2 retries for rate limits and server errors, before anything has streamed.
      let res: Response | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        const signal = AbortSignal.any([req.signal, AbortSignal.timeout(opts.timeoutMs)]);
        try {
          res = await doFetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": opts.apiKey }, body, signal });
        } catch {
          if (req.signal.aborted) throw new LlmUnavailableError("The request took too long.", true);
          res = null;
        }
        if (res && res.ok) break;
        const retryable = !res || res.status === 429 || res.status >= 500;
        if (!retryable || attempt === 2) throw res ? httpError(res.status) : new LlmUnavailableError("The assistant is unavailable right now.", true);
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      }
      if (!res?.body) throw new LlmUnavailableError("The assistant is unavailable right now.", true);

      const content: LlmContentBlock[] = [];
      let text = "";
      let finish: string | undefined;
      let blocked = false;
      let inputTokens = 0;
      let outputTokens = 0;

      const flushText = () => {
        if (text) content.push({ type: "text", text });
        text = "";
      };
      const handle = (chunk: GeminiChunk) => {
        if (chunk.error) throw httpError(chunk.error.code ?? 500);
        if (chunk.promptFeedback?.blockReason) blocked = true;
        const cand = chunk.candidates?.[0];
        if (cand?.finishReason) finish = cand.finishReason;
        for (const part of cand?.content?.parts ?? []) {
          if (part.thought) continue;
          if (part.functionCall) {
            flushText();
            const id = part.functionCall.id || `toolu_gm_${Date.now().toString(36)}_${++callSeq}`;
            if (part.thoughtSignature) rememberSignature(id, part.thoughtSignature);
            content.push({ type: "tool_use", id, name: part.functionCall.name, input: part.functionCall.args ?? {} });
          } else if (typeof part.text === "string" && part.text) {
            text += part.text;
            onText(part.text);
          }
        }
        if (chunk.usageMetadata) {
          inputTokens = chunk.usageMetadata.promptTokenCount ?? inputTokens;
          outputTokens = (chunk.usageMetadata.candidatesTokenCount ?? 0) + (chunk.usageMetadata.thoughtsTokenCount ?? 0);
        }
      };

      try {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          let cut = buffer.indexOf("\n\n");
          while (cut !== -1) {
            const frame = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            for (const line of frame.split("\n")) {
              if (line.startsWith("data:")) handle(JSON.parse(line.slice(5).trim()) as GeminiChunk);
            }
            cut = buffer.indexOf("\n\n");
          }
        }
        for (const line of buffer.split("\n")) if (line.startsWith("data:")) handle(JSON.parse(line.slice(5).trim()) as GeminiChunk);
      } catch (err) {
        if (err instanceof LlmUnavailableError) throw err;
        if (req.signal.aborted) throw new LlmUnavailableError("The request took too long.", true);
        throw new LlmUnavailableError("The assistant hit an error.", true);
      }
      flushText();

      const hasCalls = content.some((b) => b.type === "tool_use");
      return { content, stopReason: stopReasonOf(finish, hasCalls, blocked), inputTokens, outputTokens };
    },
  };
}
