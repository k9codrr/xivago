import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";

/** People the signed-in user has blocked (Settings > Blocked accounts). */
export async function GET() {
  try {
    const me = await requireUser();
    const rows = await prisma.userBlock.findMany({
      where: { blockerId: me.id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true, blocked: { select: { id: true, name: true, username: true, avatarUrl: true } } },
      take: 500,
    });
    return NextResponse.json({ blocks: rows.map((r) => ({ ...r.blocked, blockedAt: r.createdAt })) });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    console.error("users/me/blocks GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not load blocked accounts.");
  }
}
