import { NextRequest, NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { getActivePromos } from "@/lib/promos";
import { PLACEMENT_IDS, type PromoPlacement } from "@/lib/promos-shared";

/** Live banners and ads for one placement, for the signed-in viewer's audience. */
export async function GET(req: NextRequest) {
  const placement = req.nextUrl.searchParams.get("placement") as PromoPlacement | null;
  if (!placement || !PLACEMENT_IDS.includes(placement)) {
    return apiError(400, "BAD_PLACEMENT", "Unknown placement.");
  }
  try {
    const user = await getOptionalUser();
    const promos = await getActivePromos(placement, user);
    return NextResponse.json({ promos });
  } catch (err) {
    console.error("promos GET: unexpected error", err);
    return NextResponse.json({ promos: [] });
  }
}
