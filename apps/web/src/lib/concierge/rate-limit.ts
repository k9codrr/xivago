/**
 * Per-user message limits, in memory like the app's other limiters (one
 * process on the VPS). Resets on restart; move to the DB or Redis before
 * running more than one instance.
 */

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the next message is allowed (when !ok). */
  retryAfterSec: number;
  reason?: "minute" | "day";
}

export function createRateLimiter(perMinute: number, perDay: number) {
  const hits = new Map<string, number[]>();
  const DAY = 86_400_000;
  const MINUTE = 60_000;

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < DAY);
      const lastMinute = recent.filter((t) => now - t < MINUTE);
      if (lastMinute.length >= perMinute) {
        return { ok: false, reason: "minute", retryAfterSec: Math.ceil((lastMinute[0]! + MINUTE - now) / 1000) };
      }
      if (recent.length >= perDay) {
        return { ok: false, reason: "day", retryAfterSec: Math.ceil((recent[0]! + DAY - now) / 1000) };
      }
      recent.push(now);
      hits.set(key, recent);
      return { ok: true, retryAfterSec: 0 };
    },
    reset() {
      hits.clear();
    },
  };
}
