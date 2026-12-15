import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** Counts a view or a tap. Best effort: never fails the page. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { event } = (await req.json().catch(() => ({}))) as { event?: string };
  const field = event === "click" ? "clicks" : event === "impression" ? "impressions" : null;
  if (field) {
    await prisma.promo.updateMany({ where: { id }, data: { [field]: { increment: 1 } } }).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
