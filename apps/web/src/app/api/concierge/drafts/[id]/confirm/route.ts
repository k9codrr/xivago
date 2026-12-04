import { NextRequest } from "next/server";
import { draftHandlers } from "@/lib/concierge/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The user tapped "Confirm & post": issue a one-time token for this exact draft. */
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return draftHandlers.confirm((await params).id);
}
