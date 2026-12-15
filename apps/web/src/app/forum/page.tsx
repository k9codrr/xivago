"use client";

import { Fragment, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
// import { LayoutList, Newspaper } from "lucide-react";
import { Loader2 } from "lucide-react";
import { HaloTabs, HaloTabsIndicator, HaloTabsList, HaloTabsTrigger } from "@/components/ui/halo-tabs";
import { GlassSlab, GlassStage } from "@/components/ui/glass-stage";
import { ForumComposer } from "@/components/forum/forum-composer";
import { ForumFilterMenu, type ForumSort } from "@/components/forum/forum-filter-menu";
import { ForumPostCard } from "@/components/forum/forum-post-card";
import type { ForumPost } from "@/components/forum/types";
import { AppHeader } from "@/components/app-header";
import { CommunityList, type CommunityLayout } from "@/components/community-list";
import { useGeolocation } from "@/lib/use-geolocation";
import { NearbyForYou } from "@/components/nearby-for-you";
import { ForYouStrip, newVisitSeed } from "@/components/for-you-strip";
import { RecommendedPeople } from "@/components/explore/recommended-people";
import { PromoSlot } from "@/components/promos/promo-slot";

/** What gets mixed in between feed posts. */
type FeedInsert = "demands" | "nearby-people" | "people";
/** Order of the mixed-in rows: offers & requests rows, with people suggestions between them. */
const INSERT_ORDER: FeedInsert[] = ["demands", "nearby-people", "demands", "people", "demands"];

/**
 * Where the mixed-in rows go: the first after 3-5 posts, then one every 6-9
 * posts, at random but fixed for this visit (same seed → same spots, so rows
 * don't jump while more posts load).
 */
function insertPositions(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out: number[] = [];
  let at = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    out.push(at);
    at += 6 + Math.floor(rand() * 4);
  }
  return out;
}

interface FeedPage {
  posts: ForumPost[];
  nextCursor: string | null;
}

interface FeedFilters {
  tab: ForumTab;
  sort: ForumSort;
  near: { lat: number; lng: number } | null;
}

type ForumTab = "threads" | "communities";

const TABS: { id: ForumTab; label: string }[] = [
  { id: "threads", label: "Feed" },
  { id: "communities", label: "Communities" },
];

async function fetchFeedPage(cursor: string | null, filters: FeedFilters): Promise<FeedPage> {
  const url = new URL("/api/forum", window.location.origin);
  if (cursor) url.searchParams.set("cursor", cursor);
  url.searchParams.set("sort", filters.sort);
  if (filters.tab === "communities") url.searchParams.set("scope", "joined");
  if (filters.near) {
    url.searchParams.set("lat", String(filters.near.lat));
    url.searchParams.set("lng", String(filters.near.lng));
  }
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Could not load the feed");
  return res.json();
}

// useSearchParams needs a Suspense boundary so the page can still prerender.
export default function ForumPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16 text-neutral-400 light:text-neutral-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <Forum />
    </Suspense>
  );
}

function Forum() {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [isPro, setIsPro] = useState(false);
  const [me, setMe] = useState<{ name: string | null; avatarUrl: string | null } | null>(null);
  const [localPosts, setLocalPosts] = useState<ForumPost[]>([]);
  const [sort, setSort] = useState<ForumSort>("new");
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const { requestLocation } = useGeolocation();
  // New per visit: decides where the "for you" rows sit and what they pick.
  const [visitSeed] = useState(newVisitSeed);
  const inserts = useMemo(() => {
    const positions = insertPositions(visitSeed, INSERT_ORDER.length);
    return new Map(positions.map((pos, i) => [pos, { kind: INSERT_ORDER[i]!, index: i }]));
  }, [visitSeed]);

  // Kept in the URL so coming back from a thread lands on the same tab and view.
  const tab: ForumTab = searchParams.get("tab") === "communities" ? "communities" : "threads";
  // Communities tab now lists every community (list or card layout) instead of a feed of posts
  // from joined communities. The old posts/list toggle is kept below, commented out.
  // const showingList = tab === "communities" && searchParams.get("view") === "list";
  const communityLayout: CommunityLayout = searchParams.get("layout") === "card" ? "card" : "list";

  // function goTo(nextTab: ForumTab, list = false) {
  //   const params = new URLSearchParams();
  //   if (nextTab === "communities") params.set("tab", "communities");
  //   if (list) params.set("view", "list");
  //   const qs = params.toString();
  //   router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  // }
  function goTo(nextTab: ForumTab, layout: CommunityLayout = communityLayout) {
    const params = new URLSearchParams();
    if (nextTab === "communities") {
      params.set("tab", "communities");
      if (layout === "card") params.set("layout", "card");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function toggleNearMe() {
    if (near) {
      setNear(null);
      return;
    }
    if (locating) return;
    setLocating(true);
    // Remembered once allowed -- no prompt, no wait on later visits.
    const coords = await requestLocation();
    setLocating(false);
    if (coords) setNear(coords);
    else toast.error("Allow location access to see posts near you.");
  }

  useEffect(() => {
    if (!session?.user) return;
    (async () => {
      const res = await fetch("/api/users/me");
      if (res.ok) {
        const { profile } = await res.json();
        setMe({ name: profile.name ?? null, avatarUrl: profile.avatarUrl ?? null });
        setIsPro(profile.subscription?.plan === "PRO" && profile.subscription.status === "ACTIVE");
      }
    })();
  }, [session?.user]);

  const feedKey = ["forum-feed", tab, sort, near];
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery({
    queryKey: feedKey,
    queryFn: ({ pageParam }) => fetchFeedPage(pageParam, { tab, sort, near }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    // enabled: !showingList,
    enabled: tab === "threads",
  });

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "1200px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, tab]);

  const fetchedPosts = data?.pages.flatMap((p) => p.posts) ?? [];
  // Just-posted items stay on top of Threads, where they were posted, until the refetched feed includes them.
  const fetchedIds = new Set(fetchedPosts.map((p) => p.id));
  const posts = [...(tab === "threads" ? localPosts.filter((p) => !fetchedIds.has(p.id)) : []), ...fetchedPosts];

  function updatePost(postId: string, updater: (post: ForumPost) => ForumPost) {
    setLocalPosts((prev) => prev.map((p) => (p.id === postId ? updater(p) : p)));
    queryClient.setQueryData<{ pages: FeedPage[]; pageParams: unknown[] }>(feedKey, (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          posts: page.posts.map((p) => (p.id === postId ? updater(p) : p)),
        })),
      };
    });
  }

  function removePost(postId: string) {
    setLocalPosts((prev) => prev.filter((p) => p.id !== postId));
    queryClient.setQueryData<{ pages: FeedPage[]; pageParams: unknown[] }>(feedKey, (old) => {
      if (!old) return old;
      return { ...old, pages: old.pages.map((page) => ({ ...page, posts: page.posts.filter((p) => p.id !== postId) })) };
    });
  }

  return (
    <main className="min-h-screen pb-16">
      <header className="relative z-50 mb-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <AppHeader
          user={{
            name: me?.name ?? session?.user?.name ?? "",
            handle: (me?.name ?? session?.user?.name ?? "user").toLowerCase().replace(/\s+/g, ""),
            avatarUrl: me?.avatarUrl ?? session?.user?.image ?? null,
            followingCount: 0,
            followerCount: 0,
            isPro,
          }}
        />
      </header>

      <PromoSlot placement="feed_top" className="mb-3" />

      {/* Tabs + filter: one pane of liquid glass each, like Telegram's iOS tabs. A lighter
          lens slides to the selected tab. */}
      <GlassStage className="relative z-40 mx-3 flex items-center gap-2">
        <GlassSlab className="min-w-0 flex-1 rounded-full">
          <HaloTabs value={tab} onValueChange={(value) => goTo(value as ForumTab)} className="gap-0">
            <HaloTabsList
              variant="pill"
              aria-label="Feed"
              className="w-full rounded-full border-0 bg-transparent p-[3px] shadow-none backdrop-blur-none dark:bg-transparent"
            >
              {TABS.map(({ id, label }) => (
                <HaloTabsTrigger
                  value={id}
                  key={id}
                  className="min-h-[34px]! max-h-none flex-1 py-1! text-[13.5px] font-semibold tracking-[-0.01em] text-white/70 data-active:text-white light:text-black/70 light:data-active:text-neutral-900"
                >
                  {label}
                </HaloTabsTrigger>
              ))}
              <HaloTabsIndicator
                variant="pill"
                className="rounded-full bg-white/[0.18] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] light:bg-white/90 light:text-neutral-900 light:shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
              />
            </HaloTabsList>
          </HaloTabs>
        </GlassSlab>
        <GlassSlab className="shrink-0 rounded-full [&>button]:h-[40px] [&>button]:min-h-[40px]! [&>button]:w-[40px]">
          <ForumFilterMenu
            sort={sort}
            nearMe={Boolean(near)}
            locating={locating}
            onSortChange={setSort}
            onNearMeToggle={() => void toggleNearMe()}
          />
        </GlassSlab>
      </GlassStage>

      {tab === "threads" &&
        (session?.user ? (
          <ForumComposer variant="drawer" isPro={isPro} onPosted={(post) => {
            setLocalPosts((prev) => [post, ...prev]);
            // Local state is gone once they open a thread and come back, so the cached feed must know too.
            void queryClient.invalidateQueries({ queryKey: ["forum-feed"] });
          }} />
        ) : (
          <div className="border-b border-neutral-200 px-4 py-4 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
            Log in to join the conversation.
          </div>
        ))}

      {tab === "communities" ? (
        <div className="px-4 pt-3">
          <CommunityList
            layout={communityLayout}
            onLayoutChange={(layout) => goTo("communities", layout)}
            onMembershipChange={() => void queryClient.invalidateQueries({ queryKey: ["forum-feed", "communities"] })}
          />
        </div>
      ) : (
        <>

          {isLoading && (
            <div className="flex justify-center py-10 text-neutral-400 light:text-neutral-500">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}

          {!isLoading && posts.length === 0 && (
            <div className="px-4 py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
              {near ? <p>No posts near you yet.</p> : <p>No posts yet. Be the first to share something.</p>}
            </div>
          )}

          {/* Hairline-separated feed — no cards */}
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {posts.map((post, i) => {
              // Recommendations and people suggestions sit between posts, not on top.
              const insert = session?.user ? inserts.get(i) : undefined;
              return (
                <Fragment key={post.id}>
                  {insert?.kind === "demands" && (
                    <ForYouStrip
                      kind="demands"
                      seed={`${visitSeed}-${insert.index}`}
                      title={insert.index === 0 ? "Offers & requests for you" : "More offers & requests"}
                      subtitle="Picked from your niches, activity and location"
                    />
                  )}
                  {insert?.kind === "nearby-people" && <NearbyForYou show="people" />}
                  {insert?.kind === "people" && (
                    <div className="pb-3 [&>section]:mt-3">
                      <RecommendedPeople signedIn />
                    </div>
                  )}
                  <ForumPostCard post={post} onUpdate={updatePost} onRemove={removePost} />
                </Fragment>
              );
            })}
            {/* Always there while more posts exist, so a fast scroll to the end
                meets a spinner, never an empty gap. */}
            <div ref={sentinelRef} className="flex min-h-14 items-center justify-center py-4">
              {(hasNextPage || isFetchingNextPage) && (
                <Loader2 className="h-5 w-5 animate-spin text-neutral-400 light:text-neutral-500" />
              )}
            </div>
          </div>
        </>
      )}

      {/*
        Previous Communities tab: a feed of posts from joined communities, with a
        "List view" toggle to browse all communities. Replaced by the list above.

              <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2 dark:border-neutral-800/70">
                {showingList ? (
                  <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">All communities</p>
                ) : (
                  <ForumFilterMenu
                    sort={sort}
                    nearMe={Boolean(near)}
                    locating={locating}
                    onSortChange={setSort}
                    onNearMeToggle={toggleNearMe}
                  />
                )}
                {tab === "communities" && (
                  <button
                    type="button"
                    onClick={() => goTo("communities", !showingList)}
                    className="flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:border-neutral-700 dark:text-neutral-200"
                  >
                    {showingList ? <Newspaper className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
                    {showingList ? "Posts" : "List view"}
                  </button>
                )}
              </div>

              {showingList ? (
                <div className="px-4 pt-3">
                  <CommunityList onMembershipChange={() => void queryClient.invalidateQueries({ queryKey: ["forum-feed", "communities"] })} />
                </div>
              ) : (
                <>
                  {isLoading && (
                    <div className="flex justify-center py-10 text-neutral-400">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                  )}

                  {!isLoading && posts.length === 0 && (
                    <div className="px-4 py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
                      {near ? (
                        <p>No posts near you yet.</p>
                      ) : tab === "threads" ? (
                        <p>No posts yet. Be the first to share something.</p>
                      ) : (
                        <>
                          <p>No posts from your communities yet.</p>
                          <button type="button" onClick={() => goTo("communities", true)} className="mt-2 font-semibold text-brand-600">
                            Browse all communities
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/ * Hairline-separated feed — no cards * /}
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {posts.map((post) => (
                      <ForumPostCard key={post.id} post={post} onUpdate={updatePost} onRemove={removePost} />
                    ))}
                    <div ref={sentinelRef} className="flex justify-center py-4">
                      {isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />}
                    </div>
                  </div>
                </>
              )}
      */}
    </main>
  );
}
