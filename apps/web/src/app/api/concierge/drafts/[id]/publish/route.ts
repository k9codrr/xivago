import { NextRequest } from "next/server";
import { draftHandlers } from "@/lib/concierge/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Confirm token + T-PIN -> the post is created through createDemand, like POST /api/demands. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return draftHandlers.publish((await params).id, req);
}
