import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";

/** Idempotent: saveing twice is a no-op. Returns the fresh count so the client can reconcile. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const comment = await prisma.forumComment.findUnique({ where: { id }, select: { deletedAt: true } });
    if (!comment || comment.deletedAt) return apiError(404, "NOT_FOUND", "This comment doesn't exist.");

    await prisma.forumCommentBookmark.upsert({
      where: { userId_commentId: { userId: user.id, commentId: id } },
      create: { userId: user.id, commentId: id },
      update: {},
    });
    const count = await prisma.forumCommentBookmark.count({ where: { commentId: id } });
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("forum/comments/[id]/bookmark POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not save this comment.");
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    await prisma.forumCommentBookmark.deleteMany({ where: { userId: user.id, commentId: id } });
    const count = await prisma.forumCommentBookmark.count({ where: { commentId: id } });
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("forum/comments/[id]/bookmark DELETE: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not undo that.");
  }
}
