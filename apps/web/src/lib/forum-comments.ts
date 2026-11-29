import { prisma } from "@/lib/db";
import { getReactionSummaries } from "@/lib/forum";
import type { ForumComment } from "@/components/forum/types";

/** The fields every comment response is shaped from. */
export const COMMENT_SELECT = {
  id: true,
  messageId: true,
  text: true,
  attachments: true,
  createdAt: true,
  senderId: true,
  sender: { select: { id: true, name: true, avatarUrl: true, companyName: true, role: true } },
} as const;

type RawComment = Awaited<
  ReturnType<typeof prisma.forumComment.findMany<{ select: typeof COMMENT_SELECT }>>
>[number];

/** Comments with likes, repost/save counts and the viewer's own state, in a few batched queries. */
export async function shapeComments(comments: RawComment[], viewerId: string | null): Promise<ForumComment[]> {
  const ids = comments.map((c) => c.id);
  if (ids.length === 0) return [];

  const [reactions, repostCounts, bookmarkCounts, myReposts, myBookmarks] = await Promise.all([
    getReactionSummaries("COMMENT", ids, viewerId),
    prisma.forumCommentRepost.groupBy({ by: ["commentId"], where: { commentId: { in: ids } }, _count: { _all: true } }),
    prisma.forumCommentBookmark.groupBy({ by: ["commentId"], where: { commentId: { in: ids } }, _count: { _all: true } }),
    viewerId
      ? prisma.forumCommentRepost.findMany({ where: { userId: viewerId, commentId: { in: ids } }, select: { commentId: true } })
      : Promise.resolve([]),
    viewerId
      ? prisma.forumCommentBookmark.findMany({ where: { userId: viewerId, commentId: { in: ids } }, select: { commentId: true } })
      : Promise.resolve([]),
  ]);

  const reposts = new Map(repostCounts.map((r) => [r.commentId, r._count._all]));
  const bookmarks = new Map(bookmarkCounts.map((r) => [r.commentId, r._count._all]));
  const reposted = new Set(myReposts.map((r) => r.commentId));
  const saved = new Set(myBookmarks.map((r) => r.commentId));

  return comments.map((c) => ({
    id: c.id,
    postId: c.messageId,
    text: c.text,
    attachments: Array.isArray(c.attachments) ? (c.attachments as unknown as ForumComment["attachments"]) : [],
    createdAt: c.createdAt.toISOString(),
    senderId: c.senderId,
    sender: c.sender,
    reactions: reactions.get(c.id) ?? { counts: {}, total: 0, myReaction: null },
    repostCount: reposts.get(c.id) ?? 0,
    bookmarkCount: bookmarks.get(c.id) ?? 0,
    isReposted: reposted.has(c.id),
    isBookmarked: saved.has(c.id),
    isMine: viewerId === c.senderId,
  }));
}

/** How many of each post's earliest comments are scored when picking its top comment. */
const TOP_COMMENT_CANDIDATES_PER_POST = 50;

/**
 * The one comment to preview under each post in the feed:
 * the most-liked comment, ties going to the earliest (the conversation starter).
 * Posts with no comments are simply absent from the map.
 */
export async function getTopComments(postIds: string[], viewerId: string | null): Promise<Map<string, ForumComment>> {
  const result = new Map<string, ForumComment>();
  if (postIds.length === 0) return result;

  // Per post, so one very busy post can't use up every other post's candidates.
  const candidates = (
    await Promise.all(
      postIds.map((messageId) =>
        prisma.forumComment.findMany({
          where: { messageId, deletedAt: null },
          select: { id: true, messageId: true },
          orderBy: { createdAt: "asc" },
          take: TOP_COMMENT_CANDIDATES_PER_POST,
        }),
      ),
    )
  ).flat();
  if (candidates.length === 0) return result;

  const likes = await prisma.forumReaction.groupBy({
    by: ["targetId"],
    where: { targetType: "COMMENT", targetId: { in: candidates.map((c) => c.id) } },
    _count: { _all: true },
  });
  const likeCount = new Map(likes.map((l) => [l.targetId, l._count._all]));

  const best = new Map<string, { id: string; likes: number }>();
  for (const c of candidates) {
    const n = likeCount.get(c.id) ?? 0;
    const current = best.get(c.messageId);
    // Candidates are oldest-first, so a strict ">" keeps the earliest on ties.
    if (!current || n > current.likes) best.set(c.messageId, { id: c.id, likes: n });
  }

  const chosen = await prisma.forumComment.findMany({
    where: { id: { in: [...best.values()].map((b) => b.id) } },
    select: COMMENT_SELECT,
  });
  for (const comment of await shapeComments(chosen, viewerId)) {
    result.set(comment.postId, comment);
  }
  return result;
}
