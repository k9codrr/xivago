import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { promoInputSchema } from "@/lib/promos-shared";

type Ctx = { params: Promise<{ id: string }> };

function handle(err: unknown, what: string) {
  if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
  console.error(`admin/promos/[id] ${what}: unexpected error`, err);
  return apiError(500, "INTERNAL_ERROR", "Could not update the banner.");
}

/** Full replace from the editor, or `{ isActive }` alone for the on/off switch. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    let data;
    if (Object.keys(body).length === 1 && typeof body.isActive === "boolean") {
      data = { isActive: body.isActive };
    } else {
      const parsed = promoInputSchema.safeParse(body);
      if (!parsed.success) return apiValidationError(parsed.error);
      data = parsed.data;
    }
    const { count } = await prisma.promo.updateMany({ where: { id }, data });
    if (count === 0) return apiError(404, "NOT_FOUND", "This banner doesn't exist any more.");
    const promo = await prisma.promo.findUnique({ where: { id } });
    return NextResponse.json({ promo });
  } catch (err) {
    return handle(err, "PATCH");
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    await requireAdmin();
    const { id } = await params;
    await prisma.promo.deleteMany({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handle(err, "DELETE");
  }
}
