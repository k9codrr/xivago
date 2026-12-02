import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { parseProfilePrivacy, profilePrivacyPatchSchema } from "@/lib/profile-privacy";

/** The signed-in user's profile privacy switches. */
export async function GET() {
  try {
    const user = await requireUser();
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { profilePrivacy: true } });
    return NextResponse.json({ privacy: parseProfilePrivacy(row?.profilePrivacy) });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("users/me/privacy GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not load your privacy settings.");
  }
}

/** Updates some or all switches; the rest keep their stored value. */
export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }
    const parsed = profilePrivacyPatchSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { profilePrivacy: true } });
    const privacy = { ...parseProfilePrivacy(row?.profilePrivacy), ...parsed.data };
    await prisma.user.update({ where: { id: user.id }, data: { profilePrivacy: privacy } });

    return NextResponse.json({ privacy });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("users/me/privacy PATCH: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not save your privacy settings.");
  }
}
