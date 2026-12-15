import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { apiError } from "@/lib/api-response";
import { isBoostActive } from "@/lib/boost-shared";
import {
  ensureBiddingCycle,
  ensureNiches,
  eligibilityError,
  getBiddingCycle,
  getFeaturedSettings,
  HERO_BOOST_CONFLICT,
  isFeaturedEnabled,
} from "@/lib/featured";

/**
 * Everything the "Hero post" sheet needs for one of the caller's posts: the
 * open bidding window, this category's hero price and whether it's taken,
 * the caller's booking in the category (on this post or another), a live
 * placement, and why the post can't be booked (e.g. it's Featured right now).
 * Never returns other sellers' amounts.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const demand = await prisma.demand.findUnique({
      where: { id },
      select: {
        id: true,
        authorId: true,
        status: true,
        timelineEnd: true,
        categoryParentId: true,
        categoryName: true,
        isPriority: true,
        priorityExpiresAt: true,
      },
    });
    if (!demand || demand.authorId !== user.id) return apiError(404, "NOT_FOUND", "That post doesn't exist.");

    const settings = await getFeaturedSettings();
    const enabled = isFeaturedEnabled(settings);
    const boostActive = isBoostActive(demand.isPriority, demand.priorityExpiresAt);

    const live = await prisma.featuredPlacement.findFirst({
      where: { demandId: id, status: "ACTIVE", cycle: { status: "LIVE" } },
      select: { id: true, rank: true, cycle: { select: { endsAt: true } } },
    });

    if (!enabled || !demand.categoryParentId) {
      return NextResponse.json({
        enabled,
        boostActive,
        live: live ? { rank: live.rank, endsAt: live.cycle.endsAt } : null,
        cycle: null,
        niche: null,
        bid: null,
        otherPostBid: false,
        reason: demand.categoryParentId ? null : "This post has no category, so it can't be the hero.",
      });
    }

    await ensureNiches();
    await ensureBiddingCycle(settings);
    const nicheId = demand.categoryParentId;
    const [cycle, me, niche] = await Promise.all([
      getBiddingCycle(),
      prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { isVerified: true, isBanned: true, creditBalance: true } }),
      prisma.featuredNiche.findUnique({ where: { id: nicheId } }),
    ]);

    const [heroTaken, myBid] = cycle
      ? await Promise.all([
          prisma.featuredBid.count({
            where: { cycleId: cycle.id, nicheId, status: "HELD", wantsHero: true, NOT: { userId: user.id } },
          }),
          prisma.featuredBid.findUnique({
            where: { cycleId_nicheId_userId: { cycleId: cycle.id, nicheId, userId: user.id } },
            select: { id: true, demandId: true, amount: true, wantsHero: true, status: true },
          }),
        ])
      : [0, null];
    const heldBid = myBid?.status === "HELD" ? myBid : null;
    const bidHere = heldBid?.demandId === id ? heldBid : null;

    const reason = !cycle
      ? "The next booking window hasn't opened yet."
      : !niche?.isActive
        ? "Hero spots are paused in this category."
        : boostActive && !bidHere
          ? HERO_BOOST_CONFLICT
          : eligibilityError({ user: me, demand, userId: user.id, nicheId, cycleStartsAt: cycle.startsAt });

    return NextResponse.json({
      enabled,
      boostActive,
      balance: me.creditBalance,
      live: live ? { rank: live.rank, endsAt: live.cycle.endsAt } : null,
      cycle: cycle ? { startsAt: cycle.startsAt, endsAt: cycle.endsAt } : null,
      niche: niche
        ? {
            id: niche.id,
            name: niche.name || demand.categoryName,
            mode: niche.mode,
            heroPrice: niche.heroPrice,
            reservePrice: niche.reservePrice,
            heroTaken: heroTaken > 0,
          }
        : null,
      bid: bidHere ? { id: bidHere.id, amount: bidHere.amount, wantsHero: bidHere.wantsHero } : null,
      /** The caller's one booking in this category sits on a different post (booking here moves it). */
      otherPostBid: Boolean(heldBid && !bidHere),
      otherBidAmount: heldBid && !bidHere ? heldBid.amount : 0,
      reason,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("demands/[id]/hero GET: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not load hero booking.");
  }
}
