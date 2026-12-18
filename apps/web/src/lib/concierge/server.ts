import { hasPurposeConsent } from "@/lib/consent";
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
import { createGeminiProvider } from "@/lib/concierge/llm/gemini";
import { createFallbackProvider } from "@/lib/concierge/llm/fallback";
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

// Per model call; the whole turn is capped separately by CONCIERGE_TIMEOUT_MS.
const callTimeoutMs = () => Math.min(env.CONCIERGE_TIMEOUT_MS, 60_000);

function claude(): LlmProvider | null {
  if (!env.ANTHROPIC_API_KEY) return null;
  return createAnthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, model: env.CONCIERGE_MODEL, effort: env.CONCIERGE_EFFORT, timeoutMs: callTimeoutMs() });
}

function gemini(): LlmProvider | null {
  if (!env.GEMINI_API_KEY) return null;
  return createGeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL, timeoutMs: callTimeoutMs() });
}

/**
 * The model behind the assistant, chosen once per server start from env:
 * "auto" uses every provider with a key (Claude first, Gemini covering for
 * it), and the offline mock when there are no keys yet.
 */
export function conciergeProvider(): LlmProvider {
  if (provider) return provider;
  const choice = env.CONCIERGE_PROVIDER;
  if (choice === "mock") {
    provider = createMockProvider();
  } else if (choice === "anthropic") {
    provider = claude() ?? missingKey("ANTHROPIC_API_KEY");
  } else if (choice === "gemini") {
    provider = gemini() ?? missingKey("GEMINI_API_KEY");
  } else {
    const available = [claude(), gemini()].filter((p): p is LlmProvider => p !== null);
    provider = available.length
      ? createFallbackProvider(available, { onFallback: (from, to, reason) => logConcierge("fallback", { from, to, reason }) })
      : createMockProvider();
  }
  logConcierge("provider", { name: provider.name });
  return provider;
}

function missingKey(name: string): never {
  throw new Error(`${name} is not set (CONCIERGE_PROVIDER=${env.CONCIERGE_PROVIDER})`);
}

const limiter = createRateLimiter(env.CONCIERGE_RATE_PER_MIN, env.CONCIERGE_RATE_PER_DAY);

export const conciergeDeps: ChatHandlerDeps = {
  getUser: conciergeUser,
  isEnabledFor: isConciergeEnabledFor,
  hasConsent: (userId) => hasPurposeConsent(userId, "AI_ASSISTANT"),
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
