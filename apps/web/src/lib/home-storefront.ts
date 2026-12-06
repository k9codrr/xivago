import "server-only";
import { prisma } from "@/lib/db";
import { HIDDEN_FROM_FEED } from "@/lib/demand-access";
import { resolveCategoryId } from "@/lib/categories";

/**
 * Extra content for the "Bazaar" and "Aisle" home designs: live counts per
 * category and recent posts that have a photo. No author fields are selected,
 * so nothing here can reveal who posted (see demand-privacy.ts).
 */
export interface StorefrontPost {
  id: string;
  summary: string;
  image: string;
  postType: "PROMOTE" | "REQUIREMENT";
  categoryId: string | null;
  categoryName: string | null;
  subCategoryName: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  priceUnit: string | null;
  locationName: string | null;
  createdAt: string;
}

export interface Storefront {
  /** Open posts per main category id. */
  openByCategory: Record<string, number>;
  /** Open posts per sub category id. */
  openBySub: Record<string, number>;
  /** Posts created in the last 24 hours. */
  newToday: number;
  /** Newest open posts that have a photo. */
  fresh: StorefrontPost[];
}

const EMPTY: Storefront = { openByCategory: {}, openBySub: {}, newToday: 0, fresh: [] };

export async function getStorefront(): Promise<Storefront> {
  const now = new Date();
  const open = { status: { notIn: HIDDEN_FROM_FEED }, timelineEnd: { gt: now } };
  try {
    const [byParent, bySub, newToday, fresh] = await Promise.all([
      prisma.demand.groupBy({ by: ["categoryParentId"], where: open, _count: { _all: true } }),
      prisma.demand.groupBy({ by: ["categorySubId"], where: open, _count: { _all: true } }),
      prisma.demand.count({ where: { ...open, createdAt: { gte: new Date(now.getTime() - 24 * 3600 * 1000) } } }),
      prisma.demand.findMany({
        where: { ...open, mediaUrls: { isEmpty: false } },
        orderBy: { createdAt: "desc" },
        take: 14,
        select: {
          id: true,
          summary: true,
          mediaUrls: true,
          postType: true,
          categoryParentId: true,
          categoryName: true,
          subCategoryName: true,
          budgetMin: true,
          budgetMax: true,
          priceUnit: true,
          locationName: true,
          createdAt: true,
        },
      }),
    ]);

    const openByCategory: Record<string, number> = {};
    for (const row of byParent) {
      if (!row.categoryParentId) continue;
      const id = resolveCategoryId(row.categoryParentId);
      openByCategory[id] = (openByCategory[id] ?? 0) + row._count._all;
    }
    const openBySub: Record<string, number> = {};
    for (const row of bySub) {
      if (!row.categorySubId) continue;
      const id = resolveCategoryId(row.categorySubId);
      openBySub[id] = (openBySub[id] ?? 0) + row._count._all;
    }

    return {
      openByCategory,
      openBySub,
      newToday,
      fresh: fresh.map((d) => ({
        id: d.id,
        summary: d.summary,
        image: d.mediaUrls[0]!,
        postType: d.postType,
        categoryId: d.categoryParentId ? resolveCategoryId(d.categoryParentId) : null,
        categoryName: d.categoryName,
        subCategoryName: d.subCategoryName,
        budgetMin: d.budgetMin,
        budgetMax: d.budgetMax,
        priceUnit: d.priceUnit,
        locationName: d.locationName,
        createdAt: d.createdAt.toISOString(),
      })),
    };
  } catch (err) {
    // The home page must render even if these extras fail.
    console.error("[home-storefront]", err);
    return EMPTY;
  }
}
