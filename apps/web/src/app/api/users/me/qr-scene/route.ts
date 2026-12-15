import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { qrScene } from "@/lib/qr-scenes";

/**
 * Saves the picture scene of the caller's QR theme (Explore → QR card), so
 * links to their profile show it in previews whoever shares them.
 * Body: { scene: "<scene id>" | null }. Unknown ids clear it.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = (await req.json().catch(() => ({}))) as { scene?: unknown };
    const scene = qrScene(body.scene)?.id ?? null;
    await prisma.user.update({ where: { id: user.id }, data: { qrScene: scene } });
    return NextResponse.json({ scene });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("users/me/qr-scene PUT: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not save your QR theme.");
  }
}
