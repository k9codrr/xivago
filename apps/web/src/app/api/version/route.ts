import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The running build's id; clients compare it to the one they were built with. */
export function GET() {
  return NextResponse.json(
    { buildId: process.env.NEXT_PUBLIC_BUILD_ID ?? null },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
