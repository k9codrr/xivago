import type { DemandStatus, Prisma } from "@prisma/client";
import { demandCategoryWhere } from "@/lib/category-selection";
import { LOCATION_FREE_AREA_TYPES } from "@/lib/service-area";
import { normalizeTag } from "@/lib/category-tags.server";

/**
 * Prisma selects and `where` builders for the concierge's searches. Built
 * from the same pieces as GET /api/demands and GET /api/search
 * (demandCategoryWhere, location-free offers, the hidden statuses) so the
 * assistant can only find what the feed and search show. Pure: no DB access.
 */

/** Only what a result card needs. No phone, email or other private author fields. */
export const CONCIERGE_DEMAND_SELECT = {
  id: true,
  postType: true,
  summary: true,
  budgetMin: true,
  budgetMax: true,
  priceUnit: true,
  timelineEnd: true,
  completionTimeline: true,
  completionDate: true,
  status: true,
  maxSlots: true,
  categoryParentId: true,
  categorySubId: true,
  categoryName: true,
  subCategoryName: true,
  categoryProviderId: true,
  customProviderName: true,
  tags: true,
  lat: true,
  lng: true,
  locationName: true,
  serviceAreaType: true,
  serviceAreas: true,
  serviceRadiusKm: true,
  serviceOnline: true,
  createdAt: true,
  authorId: true,
  author: { select: { id: true, name: true, isVerified: true, location: true } },
  bids: { select: { bidder: { select: { id: true } } } },
} as const satisfies Prisma.DemandSelect;

export type ConciergeDemandRow = Prisma.DemandGetPayload<{ select: typeof CONCIERGE_DEMAND_SELECT }>;

/** Public profile fields only (see lib/profile.ts PUBLIC_PROFILE_SELECT), plus trust signals. */
export const CONCIERGE_PROVIDER_SELECT = {
  id: true,
  name: true,
  username: true,
  headline: true,
  bio: true,
  avatarUrl: true,
  companyName: true,
  location: true,
  services: true,
  categorySubIds: true,
  categoryProviderIds: true,
  isVerified: true,
  profilePrivacy: true,
  trust: { where: { role: "VENDOR" as const }, select: { tier: true } },
  roleStats: { where: { role: "VENDOR" as const }, select: { avgRating: true, ratingCount: true } },
  demands: {
    where: { postType: "PROMOTE" as const, status: "OPEN" as const },
    select: { lat: true, lng: true, serviceAreaType: true, serviceOnline: true, timelineEnd: true },
    orderBy: { createdAt: "desc" as const },
    take: 5,
  },
} as const satisfies Prisma.UserSelect;

export type ConciergeProviderRow = Prisma.UserGetPayload<{ select: typeof CONCIERGE_PROVIDER_SELECT }>;

export interface BoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface TaxonomyIds {
  subIds: string[];
  providerIds: string[];
}

export interface PostSearchFilter {
  type: "request" | "offer" | "any";
  terms: string[];
  match: TaxonomyIds;
  categoryId?: string;
  subCategoryId?: string;
  providerTypeId?: string;
  budgetMin?: number;
  budgetMax?: number;
  bbox?: BoundingBox | null;
  online?: boolean;
  now: Date;
  hiddenStatuses: DemandStatus[];
  excludeAuthorId?: string;
}

const MAX_TAXONOMY_IDS = 20;

export function buildPostSearchWhere(f: PostSearchFilter): Prisma.DemandWhereInput {
  const and: Prisma.DemandWhereInput[] = [
    { status: { notIn: f.hiddenStatuses }, timelineEnd: { gt: f.now } },
    demandCategoryWhere({ category: f.categoryId, subCategory: f.subCategoryId, provider: f.providerTypeId }),
  ];

  if (f.type !== "any") and.push({ postType: f.type === "offer" ? "PROMOTE" : "REQUIREMENT" });
  if (f.excludeAuthorId) and.push({ authorId: { not: f.excludeAuthorId } });

  if (f.terms.length > 0) {
    const subIds = f.match.subIds.slice(0, MAX_TAXONOMY_IDS);
    const providerIds = f.match.providerIds.slice(0, MAX_TAXONOMY_IDS);
    and.push({
      OR: [
        ...f.terms.map((t) => ({ summary: { contains: t, mode: "insensitive" as const } })),
        ...f.terms.map((t) => ({ customProviderName: { contains: t, mode: "insensitive" as const } })),
        { tags: { hasSome: f.terms.map(normalizeTag) } },
        ...(subIds.length ? [{ categorySubId: { in: subIds } }] : []),
        ...(providerIds.length ? [{ categoryProviderId: { in: providerIds } }] : []),
      ],
    });
  }

  // Same semantics as the feed: a post's single price sits in both columns.
  if (f.budgetMin != null) and.push({ budgetMax: { gte: f.budgetMin } });
  if (f.budgetMax != null) and.push({ budgetMin: { lte: f.budgetMax } });

  if (f.online) {
    and.push({
      OR: [
        { serviceAreaType: { in: LOCATION_FREE_AREA_TYPES } },
        { serviceOnline: true },
        // Requests have no online flag; ones without a place can be done from anywhere.
        { postType: "REQUIREMENT", lat: null },
      ],
    });
  } else if (f.bbox) {
    const b = f.bbox;
    and.push({
      OR: [
        { lat: { gte: b.minLat, lte: b.maxLat }, lng: { gte: b.minLng, lte: b.maxLng } },
        { serviceAreaType: { in: LOCATION_FREE_AREA_TYPES } },
      ],
    });
  }

  return { AND: and };
}

export interface ProviderSearchFilter {
  terms: string[];
  match: TaxonomyIds & { problemIds: string[] };
  subCategoryId?: string;
  providerTypeId?: string;
  verifiedOnly?: boolean;
  excludeUserId?: string;
}

/** `User.services` is case-sensitive free text, so try the casings people actually save (as /api/search does). */
export function serviceTermsFor(terms: string[]): string[] {
  return Array.from(
    new Set(terms.flatMap((t) => [t, t.toLowerCase(), t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())])),
  );
}

export function buildProviderSearchWhere(f: ProviderSearchFilter): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [{ isBanned: false }];
  if (f.excludeUserId) and.push({ id: { not: f.excludeUserId } });
  if (f.verifiedOnly) and.push({ isVerified: true });
  if (f.providerTypeId) and.push({ categoryProviderIds: { has: f.providerTypeId } });
  else if (f.subCategoryId) and.push({ categorySubIds: { has: f.subCategoryId } });

  if (f.terms.length > 0) {
    const m = f.match;
    and.push({
      OR: [
        ...f.terms.map((t) => ({ name: { contains: t, mode: "insensitive" as const } })),
        ...f.terms.map((t) => ({ companyName: { contains: t, mode: "insensitive" as const } })),
        ...f.terms.map((t) => ({ headline: { contains: t, mode: "insensitive" as const } })),
        { services: { hasSome: serviceTermsFor(f.terms) } },
        ...(m.subIds.length ? [{ categorySubIds: { hasSome: m.subIds.slice(0, MAX_TAXONOMY_IDS) } }] : []),
        ...(m.providerIds.length ? [{ categoryProviderIds: { hasSome: m.providerIds.slice(0, MAX_TAXONOMY_IDS) } }] : []),
        ...(m.problemIds.length ? [{ categoryProblemIds: { hasSome: m.problemIds.slice(0, MAX_TAXONOMY_IDS) } }] : []),
      ],
    });
  }

  // Someone who offers nothing (no niche, no services, no open offer) isn't a provider.
  and.push({
    OR: [
      { categorySubIds: { isEmpty: false } },
      { services: { isEmpty: false } },
      { demands: { some: { postType: "PROMOTE", status: "OPEN" } } },
    ],
  });

  return { AND: and };
}
