import type { ProfilePrivacy } from "@/lib/profile-privacy";

/** Plain module (no "use client") so server components can call profileTabsFor. */
export type ProfileTabId = "posts" | "offers" | "requests" | "reposts" | "responses" | "communities";

/** Which tabs a viewer gets: the owner sees all (plus their private Responses). */
export function profileTabsFor(visibility: ProfilePrivacy, isSelf: boolean, withCommunitiesTab: boolean): ProfileTabId[] {
  const tabs: ProfileTabId[] = [];
  if (isSelf || visibility.showPosts) tabs.push("posts");
  if (isSelf || visibility.showOffers) tabs.push("offers");
  if (isSelf || visibility.showRequests) tabs.push("requests");
  if (isSelf || visibility.showReposts) tabs.push("reposts");
  if (isSelf) tabs.push("responses");
  if (withCommunitiesTab && (isSelf || visibility.showCommunities)) tabs.push("communities");
  return tabs;
}
