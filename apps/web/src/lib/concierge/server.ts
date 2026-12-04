import "server-only";
import { env } from "@/lib/env";
import { getOptionalUser } from "@/lib/guards";
import type { ChatHandlerDeps, ChatUser } from "@/lib/concierge/chat-handler";
import { prismaConciergeData, prismaDraftState } from "@/lib/concierge/data-prisma";
import { createDraftHandlers } from "@/lib/concierge/draft-handlers";
import { createDemand, DemandCreateError } from "@/lib/demand-create";
import { CreditPaymentError } from "@/lib/credit-payment";
import { createAnthropicProvider } from "@/lib/concierge/llm/anthropic";
import { createMockProvider } from "@/lib/concierge/llm/mock";
import type { LlmProvider } from "@/lib/concierge/llm/types";
import { logConcierge, pseudonym } from "@/lib/concierge/log";
import { createRateLimiter } from "@/lib/concierge/rate-limit";
import { prismaConversationStore } from "@/lib/concierge/store-prisma";

/** Wiring for the real app: env config, session, Prisma, the chosen model provider. */

const allowList = new Set(
  env.CONCIERGE_ALLOWED_USER_IDS.split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

/** Feature flag: on, and (when an allowlist is set) only for listed users. */
export function isConciergeEnabledFor(userId: string): boolean {
  if (!env.CONCIERGE_ENABLED) return false;
  return allowList.size === 0 || allowList.has(userId);
}

/** The signed-in, non-banned user, or null. */
export async function conciergeUser(): Promise<ChatUser | null> {
  const user = await getOptionalUser();
  if (!user || user.isBanned) return null;
  return { id: user.id, isAdmin: Boolean(user.isAdmin) };
}

let provider: LlmProvider | null = null;

export function conciergeProvider(): LlmProvider {
  if (provider) return provider;
  if (env.CONCIERGE_PROVIDER === "mock") {
    provider = createMockProvider();
  } else {
    if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
    provider = createAnthropicProvider({
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.CONCIERGE_MODEL,
      effort: env.CONCIERGE_EFFORT,
      // Per model call; the whole turn is capped separately by CONCIERGE_TIMEOUT_MS.
      timeoutMs: Math.min(env.CONCIERGE_TIMEOUT_MS, 60_000),
    });
  }
  return provider;
}

const limiter = createRateLimiter(env.CONCIERGE_RATE_PER_MIN, env.CONCIERGE_RATE_PER_DAY);

export const conciergeDeps: ChatHandlerDeps = {
  getUser: conciergeUser,
  isEnabledFor: isConciergeEnabledFor,
  getProvider: conciergeProvider,
  data: prismaConciergeData,
  store: prismaConversationStore,
  rateLimit: (userId) => limiter.check(userId),
  limits: {
    maxSteps: env.CONCIERGE_MAX_STEPS,
    maxTokens: env.CONCIERGE_MAX_OUTPUT_TOKENS,
    timeoutMs: env.CONCIERGE_TIMEOUT_MS,
  },
  log: (event, fields) => logConcierge(event, fields),
  logTool: (userId, entry) =>
    logConcierge("tool", { user: pseudonym(userId), tool: entry.tool, ok: entry.ok, ms: entry.ms, count: entry.count, prompt: entry.promptVersion }),
};

/** Secret for "Confirm & post" tokens. Refuses to run without one. */
export function confirmSecret(): string {
  if (!env.CONCIERGE_CONFIRM_SECRET || env.CONCIERGE_CONFIRM_SECRET.length < 16) {
    throw new Error("CONCIERGE_CONFIRM_SECRET must be set (16+ characters)");
  }
  return env.CONCIERGE_CONFIRM_SECRET;
}

export const draftHandlers = createDraftHandlers({
  getUser: conciergeUser,
  isEnabledFor: isConciergeEnabledFor,
  data: prismaConciergeData,
  state: prismaDraftState,
  secret: confirmSecret,
  createDemand,
  errorResponse: (err) =>
    err instanceof DemandCreateError || err instanceof CreditPaymentError ? err.toResponse() : null,
});
