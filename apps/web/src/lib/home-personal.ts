import "server-only";
import { prisma } from "@/lib/db";
import { resolveCategoryId } from "@/lib/categories";

/**
 * The signed-in user's own activity for the Dusk home: posts they saved, posts
 * they bought a spot on or showed interest in, and people who did that on
 * their posts. Only the viewer's own rows are read, and post authors are never
 * selected, so nothing here reveals who wrote a post.
 */

export interface PersonalPost {
  id: string;
  summary: string;
  image: string | null;
  categoryId: string | null;
  subCategoryName: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  open: boolean;
}

export interface MyActivity {
  kind: "spot" | "interest";
  /** Spot number bought, for kind "spot". */
  slot: number | null;
  at: string;
  post: PersonalPost;
}

export interface PostVisitor {
  kind: "spot" | "interest";
  slot: number | null;
  at: string;
  user: { id: string; name: string; avatarUrl: string | null };
  post: { id: string; summary: string };
  /** Chat opened by the interest, when there is one. */
  conversationId: string | null;
}

export interface HomePersonal {
  saved: (PersonalPost & { savedAt: string })[];
  activity: MyActivity[];
  visitors: PostVisitor[];
  /** Of the post ids the page shows, the ones this user has saved. */
  savedIds: string[];
}

export const EMPTY_PERSONAL: HomePersonal = { saved: [], activity: [], visitors: [], savedIds: [] };

const POST_SELECT = {
  id: true,
  summary: true,
  mediaUrls: true,
  categoryParentId: true,
  subCategoryName: true,
  budgetMin: true,
  budgetMax: true,
  status: true,
  timelineEnd: true,
} as const;

type PostRow = {
  id: string;
  summary: string;
  mediaUrls: string[];
  categoryParentId: string | null;
  subCategoryName: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  status: string;
  timelineEnd: Date;
};

function toPost(d: PostRow, now: Date): PersonalPost {
  return {
    id: d.id,
    summary: d.summary,
    image: d.mediaUrls[0] ?? null,
    categoryId: d.categoryParentId ? resolveCategoryId(d.categoryParentId) : null,
    subCategoryName: d.subCategoryName,
    budgetMin: d.budgetMin,
    budgetMax: d.budgetMax,
    open: d.status === "OPEN" && d.timelineEnd > now,
  };
}

const PEOPLE = { select: { id: true, name: true, avatarUrl: true } } as const;

/** `shownIds`: post ids already on the page, so their bookmark icons can start filled. */
export async function getHomePersonal(userId: string, shownIds: string[]): Promise<HomePersonal> {
  const now = new Date();
  try {
    const [saved, myBids, myInterests, theirBids, theirInterests, shownSaved] = await Promise.all([
      prisma.bookmark.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { createdAt: true, demand: { select: POST_SELECT } },
      }),
      prisma.bid.findMany({
        where: { bidderId: userId },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { slot: true, createdAt: true, demand: { select: POST_SELECT } },
      }),
      prisma.offerInterest.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 12,
        select: { updatedAt: true, demand: { select: POST_SELECT } },
      }),
      prisma.bid.findMany({
        where: { demand: { authorId: userId }, bidderId: { not: userId } },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { slot: true, createdAt: true, bidder: PEOPLE, demand: { select: { id: true, summary: true } } },
      }),
      prisma.offerInterest.findMany({
        where: { demand: { authorId: userId }, userId: { not: userId } },
        orderBy: { updatedAt: "desc" },
        take: 12,
        select: {
          updatedAt: true,
          conversationId: true,
          user: PEOPLE,
          demand: { select: { id: true, summary: true } },
        },
      }),
      shownIds.length
        ? prisma.bookmark.findMany({ where: { userId, demandId: { in: shownIds } }, select: { demandId: true } })
        : Promise.resolve([]),
    ]);

    const activity: MyActivity[] = [
      ...myBids.map((b) => ({ kind: "spot" as const, slot: b.slot, at: b.createdAt.toISOString(), post: toPost(b.demand, now) })),
      ...myInterests.map((i) => ({ kind: "interest" as const, slot: null, at: i.updatedAt.toISOString(), post: toPost(i.demand, now) })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 12);

    const visitors: PostVisitor[] = [
      ...theirBids.map((b) => ({
        kind: "spot" as const,
        slot: b.slot,
        at: b.createdAt.toISOString(),
        user: b.bidder,
        post: b.demand,
        conversationId: null,
      })),
      ...theirInterests.map((i) => ({
        kind: "interest" as const,
        slot: null,
        at: i.updatedAt.toISOString(),
        user: i.user,
        post: i.demand,
        conversationId: i.conversationId,
      })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 12);

    const savedList = saved.map((s) => ({ ...toPost(s.demand, now), savedAt: s.createdAt.toISOString() }));
    const savedIds = [...new Set([...shownSaved.map((s) => s.demandId), ...savedList.map((s) => s.id)])];

    return { saved: savedList, activity, visitors, savedIds };
  } catch (err) {
    // The home page must render even if these extras fail.
    console.error("[home-personal]", err);
    return EMPTY_PERSONAL;
  }
}
