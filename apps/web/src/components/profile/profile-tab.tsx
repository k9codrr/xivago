import { prisma, getUserRatingSummary } from "@/lib/db";
import { getUserTrust } from "@/lib/trust";
import type { TrustTierCode } from "@/lib/trust-labels";
import { getOptionalUser } from "@/lib/guards";
import { parseProfilePrivacy } from "@/lib/profile-privacy";
import { OwnProfile } from "@/components/profile/own-profile";

/**
 * The signed-in user's own profile, as a keep-alive bottom-nav
 * tab: rendered in the root layout and passed to <TabShell>, like Home.
 * Signed out → nothing (app/profile/page.tsx redirects to login). Others see /u/[id].
 */
export async function ProfileTab() {
  const sessionUser = await getOptionalUser();
  if (!sessionUser) return null;

  const [user, postCount, followerCount, followingCount, rating, trust, reviews] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        bio: true,
        headline: true,
        avatarUrl: true,
        companyName: true,
        website: true,
        services: true,
        location: true,
        creditBalance: true,
        profilePrivacy: true,
        isVerified: true,
        subscription: { select: { plan: true, status: true } },
      },
    }),
    prisma.forumMessage.count({ where: { senderId: sessionUser.id, deletedAt: null } }),
    prisma.follow.count({ where: { followingId: sessionUser.id } }),
    prisma.follow.count({ where: { followerId: sessionUser.id } }),
    getUserRatingSummary(prisma, sessionUser.id),
    getUserTrust(sessionUser.id),
    prisma.rating.findMany({
      where: { ratedUserId: sessionUser.id, comment: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { comment: true, createdAt: true, rater: { select: { name: true, avatarUrl: true } } },
    }),
  ]);

  if (!user) return null;

  return (
    <OwnProfile
      user={{
        id: user.id,
        name: user.name,
        username: user.username,
        bio: user.bio,
        headline: user.headline,
        avatarUrl: user.avatarUrl,
        companyName: user.companyName,
        website: user.website,
        location: user.location,
        services: user.services,
        creditBalance: user.creditBalance,
        isPro: user.subscription?.plan === "PRO" && user.subscription.status === "ACTIVE",
        isAdmin: user.role === "ADMIN",
        postCount,
        followerCount,
        followingCount,
        privacy: parseProfilePrivacy(user.profilePrivacy),
        isVerified: user.isVerified,
        trust: {
          overall: rating.overall,
          ratingCount: rating.ratingCount,
          badge: rating.badge,
          roles: trust.tiers
            .filter((t) => t.tier !== "NEW")
            .map((t) => ({ role: t.role, tier: t.tier as TrustTierCode })),
          badges: trust.badges,
          criteria: {
            responsiveness: rating.responsiveness,
            quality: rating.quality,
            timeliness: rating.timeliness,
            value: rating.value,
          },
          reviews: reviews.map((r) => ({
            name: r.rater.name,
            avatarUrl: r.rater.avatarUrl,
            comment: r.comment ?? "",
            createdAt: r.createdAt.toISOString(),
          })),
        },
      }}
    />
  );
}
