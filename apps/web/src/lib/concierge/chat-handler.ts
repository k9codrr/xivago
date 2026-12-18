import { runConciergeTurn, type ToolCallLog } from "@/lib/concierge/agent";
import type { ConciergeData } from "@/lib/concierge/data";
import { LlmUnavailableError, type LlmProvider } from "@/lib/concierge/llm/types";
import type { RateLimitResult } from "@/lib/concierge/rate-limit";
import { chatRequestSchema, type ChatStreamEvent } from "@/lib/concierge/schemas";
import type { ConversationStore } from "@/lib/concierge/store";

/**
 * POST /api/concierge/chat, as a factory so tests can pass a mock model and
 * in-memory stores. Order: auth -> feature flag -> body -> rate limit ->
 * conversation -> stream the turn as server-sent events -> save it.
 */

export const MAX_USER_TURNS = 30;

export interface ChatUser {
  id: string;
  isAdmin: boolean;
}

export interface ChatHandlerDeps {
  /** Null when signed out; throws nothing. Banned users must come back as null. */
  getUser(): Promise<ChatUser | null>;
  isEnabledFor(userId: string): boolean;
  /** DPDP s.6: the user agreed to Ask xivago reading their messages. Missing = no check. */
  hasConsent?(userId: string): Promise<boolean>;
  getProvider(): LlmProvider;
  data: ConciergeData;
  store: ConversationStore;
  rateLimit(userId: string): RateLimitResult;
  limits: { maxSteps: number; maxTokens: number; timeoutMs: number };
  log?(event: string, fields: Record<string, string | number | boolean | null>): void;
  logTool?(userId: string, entry: ToolCallLog): void;
  now?(): Date;
}

function json(status: number, code: string, message: string, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** ~1 km precision: enough for "near me", not enough to pinpoint a home. */
function roundCoord(n: number) {
  return Math.round(n * 100) / 100;
}

export function createChatHandler(deps: ChatHandlerDeps) {
  return async function POST(req: Request): Promise<Response> {
    const user = await deps.getUser();
    if (!user) return json(401, "UNAUTHORIZED", "You must be signed in.");
    if (!deps.isEnabledFor(user.id)) return json(404, "NOT_FOUND", "Not found.");
    if (deps.hasConsent && !(await deps.hasConsent(user.id))) {
      return json(428, "CONSENT_REQUIRED", "Please agree to the Ask xivago terms first.");
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) return json(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.");
    const input = parsed.data;

    const limit = deps.rateLimit(user.id);
    if (!limit.ok) {
      return json(
        429,
        "RATE_LIMITED",
        limit.reason === "day" ? "You've reached today's limit for the assistant. Try again tomorrow." : "You're sending messages quickly. Try again in a moment.",
        { "Retry-After": String(limit.retryAfterSec) },
      );
    }

    const conversation = await deps.store.open(user.id, input.conversationId, input.message.slice(0, 60));
    if (!conversation) return json(404, "NOT_FOUND", "Conversation not found.");
    const { messages: history, userTurns } = await deps.store.history(conversation.id);
    if (userTurns >= MAX_USER_TURNS) {
      return json(409, "CONVERSATION_FULL", "This chat is getting long. Start a new chat to keep going.");
    }

    const location = input.location
      ? { lat: roundCoord(input.location.lat), lng: roundCoord(input.location.lng), label: input.location.label ?? null }
      : null;

    const encoder = new TextEncoder();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), deps.limits.timeoutMs);
    req.signal?.addEventListener("abort", () => abort.abort());
    const started = Date.now();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        const emit = (event: ChatStreamEvent) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            closed = true;
          }
        };

        emit({ type: "start", conversationId: conversation.id });
        try {
          const result = await runConciergeTurn({
            provider: deps.getProvider(),
            data: deps.data,
            ctx: { userId: user.id, isAdmin: user.isAdmin, location, now: deps.now?.() ?? new Date(), conversationId: conversation.id },
            history,
            userText: input.message,
            mode: input.mode,
            maxSteps: deps.limits.maxSteps,
            maxTokens: deps.limits.maxTokens,
            signal: abort.signal,
            emit,
            logTool: (entry) => deps.logTool?.(user.id, entry),
          });
          const messageId = await deps.store.append(conversation.id, result.messages);
          deps.log?.("turn", {
            ok: true,
            mode: input.mode ?? null,
            ms: Date.now() - started,
            steps: result.messages.filter((m) => m.role === "assistant").length,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
          });
          emit({ type: "done", messageId });
        } catch (err) {
          const retryable = err instanceof LlmUnavailableError ? err.retryable : true;
          const message =
            err instanceof LlmUnavailableError ? `${err.message} Please try again.` : "Something went wrong. Please try again.";
          deps.log?.("turn", { ok: false, ms: Date.now() - started, error: err instanceof Error ? err.name : "unknown" });
          emit({ type: "error", message, retryable });
        } finally {
          clearTimeout(timer);
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed by the client
          }
        }
      },
      cancel() {
        abort.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  };
}
