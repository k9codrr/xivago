import { z } from "zod";

/**
 * What other people may see on a user's public profile (/u/[id]).
 * Stored as JSON in `User.profilePrivacy`; null or missing keys fall back to
 * DEFAULT_PROFILE_PRIVACY. The owner (and admins) always see everything.
 *
 * Safe to import on the client: no server-only code here.
 */
export interface ProfilePrivacy {
  /** Private profile: visitors see only name, photo and handle. Overrides every switch below. */
  isPrivate: boolean;
  /** Feed posts on the profile. */
  showPosts: boolean;
  /** Offer posts (Demand.postType = PROMOTE). */
  showOffers: boolean;
  /** Request posts (Demand.postType = REQUIREMENT). */
  showRequests: boolean;
  /** Feed posts this user reposted. */
  showReposts: boolean;
  /** Communities this user has joined. */
  showCommunities: boolean;
  /** Follower / following counts. */
  showFollowCounts: boolean;
}

export const DEFAULT_PROFILE_PRIVACY: ProfilePrivacy = {
  isPrivate: false,
  showPosts: true,
  showOffers: true,
  showRequests: true,
  showReposts: true,
  showCommunities: true,
  showFollowCounts: true,
};

export const PROFILE_SECTIONS = [
  "showPosts",
  "showOffers",
  "showRequests",
  "showReposts",
  "showCommunities",
  "showFollowCounts",
] as const satisfies readonly (keyof ProfilePrivacy)[];

export const profilePrivacyPatchSchema = z
  .object({
    isPrivate: z.boolean(),
    showPosts: z.boolean(),
    showOffers: z.boolean(),
    showRequests: z.boolean(),
    showReposts: z.boolean(),
    showCommunities: z.boolean(),
    showFollowCounts: z.boolean(),
  })
  .partial()
  .strict();

/** Reads the stored JSON, ignoring anything malformed. */
export function parseProfilePrivacy(raw: unknown): ProfilePrivacy {
  const result = { ...DEFAULT_PROFILE_PRIVACY };
  if (!raw || typeof raw !== "object") return result;
  for (const key of Object.keys(DEFAULT_PROFILE_PRIVACY) as (keyof ProfilePrivacy)[]) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "boolean") result[key] = v;
  }
  return result;
}

/** What a given viewer is allowed to see. Owner/admin: everything. */
export function effectiveVisibility(privacy: ProfilePrivacy, canSeeAll: boolean): ProfilePrivacy {
  if (canSeeAll) return { ...DEFAULT_PROFILE_PRIVACY, isPrivate: privacy.isPrivate };
  if (privacy.isPrivate) {
    return {
      isPrivate: true,
      showPosts: false,
      showOffers: false,
      showRequests: false,
      showReposts: false,
      showCommunities: false,
      showFollowCounts: false,
    };
  }
  return privacy;
}
