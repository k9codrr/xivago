import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getOptionalUser, requireUser, UnauthorizedError, ForbiddenError } from "@/lib/guards";
import { hiddenUserIds } from "@/lib/blocks";
import { apiError, apiValidationError } from "@/lib/api-response";
import { demandCreateSchema, demandFeedQuerySchema } from "@/lib/validation/demand";
import { LOCATION_FREE_AREA_TYPES } from "@/lib/service-area";
import { FEATURED_CANDIDATES, FEATURED_SLOTS, pickFeatured } from "@/lib/featured-rotation";
import { DEMAND_CARD_SELECT, HIDDEN_FROM_FEED } from "@/lib/demand-access";
import { maskDemandAuthor } from "@/lib/demand-privacy";
import { haversineKm, getBoundingBox } from "@/lib/geo";
import { demandCategoryWhere } from "@/lib/category-selection";
import { CreditPaymentError } from "@/lib/credit-payment";
import { expireStaleBoosts } from "@/lib/boost";
import { createDemand, DemandCreateError } from "@/lib/demand-create";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const parsed = demandFeedQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiValidationError(parsed.error);
  const { cursor, limit, q, budgetMin, budgetMax, category, subCategory, provider, problem, tags, lat, lng, radiusKm = 25, timeFilter, seed } = parsed.data;

  const viewer = await getOptionalUser(); // the feed is public, but only slot holders see who posted
  // Drop featured flags whose paid days ran out.
  await expireStaleBoosts();
  const now = new Date();

  // Distance filtering: only active if lat/lng are supplied AND radiusKm is not explicitly "all"
  const isGeoFiltered = lat != null && lng != null && radiusKm !== "all";
  const numericRadius = typeof radiusKm === "number" ? radiusKm : 25;
  const bbox = isGeoFiltered ? getBoundingBox(lat, lng, numericRadius) : null;

  // Time filtering: 24h, 2d, or all
  let createdAtFilter: { gte?: Date } | undefined = undefined;
  if (timeFilter === "24h") {
    createdAtFilter = { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) };
  } else if (timeFilter === "2d") {
    createdAtFilter = { gte: new Date(Date.now() - 48 * 60 * 60 * 1000) };
  }

  // Blocked either way: their requests and offers stay out of this viewer's feed.
  const hidden = await hiddenUserIds(viewer?.id);
  const where: Prisma.DemandWhereInput = {
    AND: [
      ...(hidden.length > 0 ? [{ authorId: { notIn: hidden } }] : []),
      {
        status: { notIn: HIDDEN_FROM_FEED },
        timelineEnd: { gt: now },
        ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
        ...(q ? { summary: { contains: q, mode: "insensitive" } } : {}),
        ...(budgetMin != null ? { budgetMax: { gte: budgetMin } } : {}),
        ...(budgetMax != null ? { budgetMin: { lte: budgetMax } } : {}),
      },
      demandCategoryWhere({ category, subCategory, provider, problem, tags }),
      // Offers available all over India or online match every distance.
      ...(bbox
        ? [
            {
              OR: [
                { lat: { gte: bbox.minLat, lte: bbox.maxLat }, lng: { gte: bbox.minLng, lte: bbox.maxLng } },
                { serviceAreaType: { in: LOCATION_FREE_AREA_TYPES } },
              ],
            },
          ]
        : []),
    ],
  };

  /** Exact distance check; location-free offers always pass. */
  function withinRadius<T extends { lat: number | null; lng: number | null; serviceAreaType?: string | null }>(d: T) {
    if (!isGeoFiltered) return true;
    if (d.serviceAreaType && (LOCATION_FREE_AREA_TYPES as string[]).includes(d.serviceAreaType)) return true;
    return d.lat != null && d.lng != null && haversineKm(lat, lng, d.lat, d.lng) <= numericRadius;
  }
  function withDistance<T extends { lat: number | null; lng: number | null }>(d: T) {
    if (lat == null || lng == null || d.lat == null || d.lng == null) return d;
    return { ...d, distanceKm: Math.round(haversineKm(lat, lng, d.lat, d.lng) * 10) / 10 };
  }

  // Featured rotation (the "All" feed sends a fresh seed per visit): at most
  // FEATURED_SLOTS live featured posts on top, picked by a weighted shuffle,
  // then everything else newest first. Without a seed: featured first, as before.
  let featuredIds: string[] = [];
  if (seed) {
    const candidates = await prisma.demand.findMany({
      where: { AND: [where, { isPriority: true, priorityExpiresAt: { gt: now } }] },
      select: {
        id: true,
        createdAt: true,
        priorityExpiresAt: true,
        lat: true,
        lng: true,
        serviceAreaType: true,
        _count: { select: { engagements: { where: { kind: "VIEW" } } } },
      },
      orderBy: { priorityExpiresAt: "asc" },
      take: FEATURED_CANDIDATES,
    });
    featuredIds = pickFeatured(
      candidates.filter(withinRadius).map((c) => ({
        id: c.id,
        createdAt: c.createdAt,
        priorityExpiresAt: c.priorityExpiresAt,
        views: c._count.engagements,
        distanceKm:
          lat != null && lng != null && c.lat != null && c.lng != null ? haversineKm(lat, lng, c.lat, c.lng) : null,
      })),
      seed,
      FEATURED_SLOTS,
      now.getTime(),
    );
  }

  const featured =
    seed && !cursor && featuredIds.length > 0
      ? (await prisma.demand.findMany({ where: { id: { in: featuredIds } }, select: DEMAND_CARD_SELECT })).sort(
          (a, b) => featuredIds.indexOf(a.id) - featuredIds.indexOf(b.id),
        )
      : [];

  const rawDemands = await prisma.demand.findMany({
    where: featuredIds.length > 0 ? { AND: [where, { id: { notIn: featuredIds } }] } : where,
    select: DEMAND_CARD_SELECT,
    orderBy: seed ? [{ createdAt: "desc" }, { id: "desc" }] : [{ isPriority: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: isGeoFiltered ? limit * 2 + 1 : limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const filtered = rawDemands.filter(withinRadius);
  const hasMore = filtered.length > limit || (isGeoFiltered && rawDemands.length > limit * 2);
  const page = filtered.slice(0, limit);
  const nextCursor = hasMore ? (filtered.length > limit ? page[page.length - 1] : rawDemands[rawDemands.length - 1])?.id ?? null : null;

  const out = [
    ...featured.map((d) => withDistance(d)),
    // In the rotating feed only the lifted posts carry the Featured look; the
    // rest of the featured posts sit in time order and get their turn next visit.
    ...page.map((d) => withDistance(seed ? { ...d, isPriority: false } : d)),
  ];

  return NextResponse.json({
    demands: out.map((d) => maskDemandAuthor(d, viewer)),
    nextCursor,
  });
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
    }

    const parsed = demandCreateSchema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);

    // Everything after parsing (checks, credits, T-PIN, write) lives in lib/demand-create.ts,
    // shared with the concierge's publish route.
    const result = await createDemand(user.id, parsed.data, (body as { auth?: unknown }).auth);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof DemandCreateError) return err.toResponse();
    if (err instanceof CreditPaymentError) return err.toResponse();
    if (err instanceof UnauthorizedError) return apiError(401, "UNAUTHORIZED", "You must be signed in.");
    if (err instanceof ForbiddenError) return apiError(403, "FORBIDDEN", err.message);
    console.error("demands POST: unexpected error", err);
    return apiError(500, "INTERNAL_ERROR", "Could not post. Please try again.");
  }
}
