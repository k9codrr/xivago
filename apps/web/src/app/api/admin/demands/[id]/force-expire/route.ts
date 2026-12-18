import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { recordModeration } from "@/lib/moderation-records";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;

    const updated = await prisma.demand.update({
      where: { id },
      // Clearing the boost also means the author can't reopen it by extending.
      data: { status: "EXPIRED", isPriority: false, priorityExpiresAt: null },
    });
    await recordModeration({
      targetType: "DEMAND",
      targetId: updated.id,
      userId: updated.authorId,
      action: "EXPIRED",
      reason: "Taken down by our team",
      content: updated,
      actorId: admin.id,
    });
    const demand = { id: updated.id, status: updated.status };

    return NextResponse.json({ demand });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("admin/demands/force-expire: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not update this post.");
  }
}
