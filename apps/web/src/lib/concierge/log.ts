import { createHash } from "node:crypto";

/**
 * Structured logs for the concierge. No PII: users and conversations appear
 * only as short salted hashes, and no message text, queries or results are
 * logged. One JSON line per event, for grep/jq on the server.
 */

const SALT = process.env.CONCIERGE_CONFIRM_SECRET || process.env.NEXTAUTH_SECRET || "xivago-concierge";

export function pseudonym(id: string): string {
  return createHash("sha256").update(`${SALT}:${id}`).digest("hex").slice(0, 12);
}

export function logConcierge(event: string, fields: Record<string, string | number | boolean | null>) {
  console.info(JSON.stringify({ at: new Date().toISOString(), scope: "concierge", event, ...fields }));
}
