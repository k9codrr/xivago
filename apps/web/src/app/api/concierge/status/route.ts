import { NextResponse } from "next/server";
import { CATEGORIES_DATA, getParentCategoryById } from "@/lib/categories";
import { prismaConciergeData } from "@/lib/concierge/data-prisma";
import { conciergeUser, isConciergeEnabledFor } from "@/lib/concierge/server";

export const dynamic = "force-dynamic";

/** Whether the assistant is on for this user, plus suggestion chips built from real categories. */
export async function GET() {
  const user = await conciergeUser();
  if (!user || !isConciergeEnabledFor(user.id)) return NextResponse.json({ enabled: false, chips: [] });

  const me = await prismaConciergeData.getMyContext(user.id);
  const interests = (me?.interestCategoryIds ?? []).map((id) => getParentCategoryById(id)).filter((c) => c != null);
  const categories = (interests.length ? interests : CATEGORIES_DATA).slice(0, 4);

  const chips = [
    ...categories.map((c) => ({ label: c.name, prompt: `Find someone for ${c.name.toLowerCase()}` })),
    ...((me?.categorySubIds.length ?? 0) > 0 ? [{ label: "Find work for me", prompt: "Find requests I can respond to in my niche" }] : []),
    { label: "Post a request", prompt: "Help me post a request" },
    { label: "Post an offer", prompt: "Help me post an offer for my service" },
  ];
  return NextResponse.json({ enabled: true, chips });
}
