import "server-only";
import { prisma } from "@/lib/db";
import { effectiveVisibility, parseProfilePrivacy, type ProfilePrivacy } from "@/lib/profile-privacy";

export async function getProfilePrivacy(userId: string): Promise<ProfilePrivacy | null> {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: { profilePrivacy: true } });
  return row ? parseProfilePrivacy(row.profilePrivacy) : null;
}

/**
 * What `viewer` may see on `userId`'s profile, or null when the user doesn't exist.
 * The owner and admins see everything.
 */
export async function getProfileVisibility(
  userId: string,
  viewer: { id: string; isAdmin?: boolean } | null,
): Promise<ProfilePrivacy | null> {
  const privacy = await getProfilePrivacy(userId);
  if (!privacy) return null;
  const canSeeAll = viewer?.id === userId || Boolean(viewer?.isAdmin);
  return effectiveVisibility(privacy, canSeeAll);
}
