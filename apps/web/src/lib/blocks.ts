import "server-only";
import { prisma } from "@/lib/db";

/**
 * Blocking (Apple guideline 1.2, Google Play UGC policy): a blocked user can't
 * message the blocker, and the blocker no longer sees the blocked user's
 * posts, comments, requests, offers or profile. Blocks are private: the
 * blocked user is never told.
 */

/** True if either user has blocked the other. */
export async function isBlockedEitherWay(a: string, b: string): Promise<boolean> {
  if (!a || !b || a === b) return false;
  const row = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { id: true },
  });
  return Boolean(row);
}

/**
 * Ids whose content `userId` should not see: people they blocked and people
 * who blocked them. Empty for signed-out viewers.
 */
export async function hiddenUserIds(userId: string | null | undefined): Promise<string[]> {
  if (!userId) return [];
  const rows = await prisma.userBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
    take: 5000,
  });
  const ids = new Set<string>();
  for (const r of rows) ids.add(r.blockerId === userId ? r.blockedId : r.blockerId);
  return [...ids];
}

export async function blockUser(blockerId: string, blockedId: string) {
  await prisma.userBlock.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    update: {},
    create: { blockerId, blockedId },
  });
  // Stop following each other, so the blocked user's posts don't arrive via "Following".
  await prisma.follow
    .deleteMany({
      where: {
        OR: [
          { followerId: blockerId, followingId: blockedId },
          { followerId: blockedId, followingId: blockerId },
        ],
      },
    })
    .catch(() => {});
}

export async function unblockUser(blockerId: string, blockedId: string) {
  await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
}
