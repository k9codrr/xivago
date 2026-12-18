import "server-only";
import type { Prisma } from "@slotbook/db";
import { prisma } from "@/lib/db";
import { notifyContentRemoved } from "@/lib/notifications";

/**
 * IT Rules 2021 r.3(1)(g) (2026 amendment): when content is removed or an
 * account is banned, keep the content and the owner's details for 180 days
 * (longer if a court or the police ask) so it can be produced as evidence.
 * Kept even if the user later deletes their account.
 */

export const MODERATION_RETENTION_DAYS = 180;

export type ModerationTarget = "DEMAND" | "FORUM_POST" | "FORUM_COMMENT" | "MESSAGE" | "COMMUNITY" | "USER";

/** What the owner is told was removed, e.g. "post". */
const WHAT: Record<ModerationTarget, string> = {
  DEMAND: "post",
  FORUM_POST: "post",
  FORUM_COMMENT: "comment",
  MESSAGE: "message",
  COMMUNITY: "community",
  USER: "account",
};

async function ownerSnapshot(userId: string | null | undefined) {
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, email: true, phone: true, createdAt: true },
  });
}

/**
 * Saves the record and, for removed content, tells the owner what was removed
 * and why (they can appeal to the Grievance Officer). Never throws: a failure
 * is logged so it never blocks the moderation action itself.
 */
export async function recordModeration(input: {
  targetType: ModerationTarget;
  targetId: string;
  userId?: string | null;
  action: "REMOVED" | "EXPIRED" | "DELETED" | "BANNED" | "UNBANNED";
  reason?: string | null;
  content: unknown;
  actorId?: string | null;
  notifyOwner?: boolean;
}): Promise<void> {
  try {
    const owner = await ownerSnapshot(input.userId);
    await prisma.moderationRecord.create({
      data: {
        targetType: input.targetType,
        targetId: input.targetId,
        userId: input.userId ?? null,
        action: input.action,
        reason: input.reason?.slice(0, 500) ?? null,
        snapshot: JSON.parse(JSON.stringify({ content: input.content ?? null, owner })) as Prisma.InputJsonValue,
        actorId: input.actorId ?? null,
        retainUntil: new Date(Date.now() + MODERATION_RETENTION_DAYS * 86_400_000),
      },
    });
    if (input.notifyOwner !== false && input.userId && input.action !== "UNBANNED") {
      await notifyContentRemoved({
        userId: input.userId,
        what: WHAT[input.targetType],
        reason: input.reason,
        entityId: input.targetId,
      });
    }
  } catch (err) {
    console.error("moderation-records: could not save record", err);
  }
}
