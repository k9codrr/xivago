import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { DraftFields } from "@/lib/concierge/schemas";

/**
 * One-time "Confirm & post" tokens. Issued only by the confirm route (a UI
 * button), bound to the user, the draft, the exact draft content and the
 * price shown, and stored as a hash so a token works once. The model has no
 * way to obtain or use one.
 */

export const CONFIRM_TOKEN_TTL_MS = 10 * 60 * 1000;

/** Stable JSON: keys sorted, so the same draft always hashes the same. */
function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function draftContentHash(fields: DraftFields): string {
  return createHash("sha256").update(stableStringify(fields)).digest("hex");
}

export interface ConfirmBinding {
  userId: string;
  draftId: string;
  contentHash: string;
  credits: number;
}

function sign(secret: string, b: ConfirmBinding, nonce: string, expiresAt: number): string {
  return createHmac("sha256", secret)
    .update([b.userId, b.draftId, b.contentHash, b.credits, nonce, expiresAt].join("|"))
    .digest("base64url");
}

export function issueConfirmToken(secret: string, b: ConfirmBinding, now = Date.now()) {
  const nonce = randomBytes(16).toString("base64url");
  const expiresAt = now + CONFIRM_TOKEN_TTL_MS;
  const token = `${nonce}.${expiresAt}.${sign(secret, b, nonce, expiresAt)}`;
  return { token, tokenHash: hashToken(token), expiresAt: new Date(expiresAt) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type ConfirmCheck = { ok: true } | { ok: false; reason: "malformed" | "expired" | "mismatch" };

/** Checks signature, expiry and binding. The caller also checks the stored hash (single use). */
export function verifyConfirmToken(secret: string, token: string, b: ConfirmBinding, now = Date.now()): ConfirmCheck {
  const [nonce, exp, sig] = token.split(".");
  const expiresAt = Number(exp);
  if (!nonce || !sig || !Number.isFinite(expiresAt)) return { ok: false, reason: "malformed" };
  if (now > expiresAt) return { ok: false, reason: "expired" };
  const expected = Buffer.from(sign(secret, b, nonce, expiresAt));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "mismatch" };
  return { ok: true };
}
