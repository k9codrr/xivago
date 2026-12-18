import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { blockUser, unblockUser } from "@/lib/blocks";

function authError(err: unknown) {
  if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "Sign in to block people.");
  if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
  return null;
}

/** Has the signed-in user blocked this user? */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireUser();
    const { id } = await params;
    const row = await prisma.userBlock.findUnique({
      where: { blockerId_blockedId: { blockerId: me.id, blockedId: id } },
      select: { id: true },
    });
    return NextResponse.json({ blocked: Boolean(row) });
  } catch (err) {
    const handled = authError(err);
    if (handled) return handled;
    console.error("users/[id]/block GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not check this block.");
  }
}

/** Block a user: they can't message you, and you stop seeing their content. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireUser();
    const { id } = await params;
    if (id === me.id) return apiError(400, "SELF_BLOCK", "You can't block yourself.");
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!target) return apiError(404, "NOT_FOUND", "This account doesn't exist.");
    if (target.role === "ADMIN") return apiError(400, "CANNOT_BLOCK", "xivago team accounts can't be blocked. Report a concern instead.");
    await blockUser(me.id, id);
    return NextResponse.json({ ok: true, blocked: true });
  } catch (err) {
    const handled = authError(err);
    if (handled) return handled;
    console.error("users/[id]/block POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not block this user.");
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireUser();
    const { id } = await params;
    await unblockUser(me.id, id);
    return NextResponse.json({ ok: true, blocked: false });
  } catch (err) {
    const handled = authError(err);
    if (handled) return handled;
    console.error("users/[id]/block DELETE: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not unblock this user.");
  }
}
