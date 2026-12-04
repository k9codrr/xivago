import { LlmUnavailableError, type LlmProvider } from "@/lib/concierge/llm/types";

/**
 * Tries providers in order. When one fails before streaming any text (busy,
 * down, bad key), the next one answers the same request. A provider that just
 * failed is skipped for a short cooldown, so one turn's tool loop stays on a
 * single provider instead of bouncing between them.
 */
export function createFallbackProvider(
  providers: LlmProvider[],
  opts: { cooldownMs?: number; now?: () => number; onFallback?: (from: string, to: string, reason: string) => void } = {},
): LlmProvider {
  if (providers.length === 0) throw new Error("createFallbackProvider needs at least one provider");
  if (providers.length === 1) return providers[0]!;
  const cooldownMs = opts.cooldownMs ?? 60_000;
  const now = opts.now ?? Date.now;
  const downUntil = new Map<string, number>();

  return {
    name: providers.map((p) => p.name).join(" > "),
    async streamTurn(req, onText) {
      const up = providers.filter((p) => (downUntil.get(p.name) ?? 0) <= now());
      const order = up.length ? up : providers;
      let lastError: unknown = null;
      for (const [i, provider] of order.entries()) {
        let streamed = false;
        try {
          return await provider.streamTurn(req, (delta) => {
            streamed = true;
            onText(delta);
          });
        } catch (err) {
          lastError = err;
          // Text already shown can't be taken back, and an abort means the user or the timeout stopped the turn.
          if (streamed || req.signal.aborted || !(err instanceof LlmUnavailableError)) throw err;
          downUntil.set(provider.name, now() + cooldownMs);
          const next = order[i + 1];
          if (next) opts.onFallback?.(provider.name, next.name, err.message);
        }
      }
      throw lastError instanceof Error ? lastError : new LlmUnavailableError("The assistant is unavailable right now.", true);
    },
  };
}
