import { NextRequest } from "next/server";
import { draftHandlers } from "@/lib/concierge/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  return draftHandlers.get((await params).id);
}

/** Edits from the draft card. */
export async function PATCH(req: NextRequest, { params }: Params) {
  return draftHandlers.patch((await params).id, req);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  return draftHandlers.discard((await params).id);
}
