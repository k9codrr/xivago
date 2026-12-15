import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError, apiValidationError } from "@/lib/api-response";
import { promoInputSchema } from "@/lib/promos-shared";

function handle(err: unknown, what: string) {
  if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
  if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
  console.error(`admin/promos ${what}: unexpected error`, err);
  return apiError(500, "INTERNAL_ERROR", "Could not save the banner.");
}

/** Every banner and ad, newest first. */
export async function GET() {
  try {
    await requireAdmin();
    const promos = await prisma.promo.findMany({ orderBy: [{ priority: "desc" }, { createdAt: "desc" }] });
    return NextResponse.json({ promos });
  } catch (err) {
    return handle(err, "GET");
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const parsed = promoInputSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return apiValidationError(parsed.error);
    const promo = await prisma.promo.create({ data: parsed.data });
    return NextResponse.json({ promo }, { status: 201 });
  } catch (err) {
    return handle(err, "POST");
  }
}
