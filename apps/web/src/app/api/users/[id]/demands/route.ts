import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getOptionalUser } from "@/lib/guards";
import { HIDDEN_FROM_FEED } from "@/lib/demand-access";
import { apiError } from "@/lib/api-response";
import { getProfileVisibility } from "@/lib/profile-privacy-server";

/**
 * Offers / requests on a profile. `?type=offers` (PROMOTE) or `?type=requests`
 * (REQUIREMENT); omitted returns both, limited to what the owner lets visitors see.
 * OPEN demands only for other viewers (same visibility rule as the feed, §3.8);
 * the author/admin see everything.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getOptionalUser();

  const visibility = await getProfileVisibility(id, viewer);
  if (!visibility) return apiError(404, "NOT_FOUND", "This user doesn't exist.");

  const type = new URL(req.url).searchParams.get("type");
  const allowed: ("PROMOTE" | "REQUIREMENT")[] = [];
  if (type !== "requests" && visibility.showOffers) allowed.push("PROMOTE");
  if (type !== "offers" && visibility.showRequests) allowed.push("REQUIREMENT");
  if (allowed.length === 0) return NextResponse.json({ demands: [], hidden: true });

  const isOwnerOrAdmin = viewer?.id === id || Boolean(viewer?.isAdmin);
  const where: Prisma.DemandWhereInput = {
    authorId: id,
    postType: { in: allowed },
    ...(isOwnerOrAdmin ? {} : { status: { notIn: HIDDEN_FROM_FEED } }),
  };

  const demands = await prisma.demand.findMany({
    where,
    select: {
      id: true,
      postType: true,
      summary: true,
      budgetMin: true,
      budgetMax: true,
      priceUnit: true,
      status: true,
      isPriority: true,
      timelineEnd: true,
      createdAt: true,
      mediaUrls: true,
      locationName: true,
      categoryName: true,
      subCategoryName: true,
      _count: { select: { bids: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ demands });
}
