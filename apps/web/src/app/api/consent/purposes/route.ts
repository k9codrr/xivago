import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { checkboxEventsSchema, getPurposeConsents, recordPurposeConsent, requestMeta } from "@/lib/consent";
import { CONSENT_PURPOSE_KEYS, type ConsentPurpose } from "@/lib/consent-purposes";

function authError(err: unknown) {
  if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
  return null;
}

/** The signed-in user's current answer for every consent purpose. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ consents: await getPurposeConsents(user.id) });
  } catch (err) {
    const handled = authError(err);
    if (handled) return handled;
    console.error("consent/purposes GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not load your consents.");
  }
}

const postSchema = z.object({
  purpose: z.enum(CONSENT_PURPOSE_KEYS as [ConsentPurpose, ...ConsentPurpose[]]),
  granted: z.boolean(),
  /** Where the choice was made, e.g. "SIGNUP", "SETTINGS", "POST_REQUEST". */
  source: z.string().trim().min(1).max(20).default("APP"),
  checkboxEvents: checkboxEventsSchema,
  /** e.g. the demand id for an unlock confirmation. */
  demandId: z.string().max(40).optional(),
});

/** Give or withdraw one consent. Withdrawing is as easy as giving (DPDP s.6(4)). */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);
    const { purpose, granted, source, checkboxEvents, demandId } = parsed.data;

    await prisma.$transaction((tx) =>
      recordPurposeConsent(tx, {
        userId: user.id,
        purpose,
        granted,
        source,
        checkboxEvents,
        context: demandId ? { demandId } : undefined,
        ...requestMeta(req.headers),
      }),
    );
    return NextResponse.json({ ok: true, consents: await getPurposeConsents(user.id) });
  } catch (err) {
    const handled = authError(err);
    if (handled) return handled;
    console.error("consent/purposes POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not save your choice. Please try again.");
  }
}
