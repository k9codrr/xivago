"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Copy,
  Grid3x3,
  Loader2,
  Lock,
  Megaphone,
  MessageSquareReply,
  Play,
  Plus,
  Repeat2,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { formatBudgetRange } from "@/lib/money";
import { withPriceUnit } from "@/lib/price-units";
import { timeAgo } from "@/lib/time";
import type { ForumPost } from "@/components/forum/types";
import type { ProfilePrivacy } from "@/lib/profile-privacy";

/* ─────────────────────────── Tabs ─────────────────────────── */

export type ProfileTabId = "posts" | "offers" | "requests" | "reposts" | "responses" | "communities";

const TAB_META: Record<ProfileTabId, { label: string; icon: LucideIcon }> = {
  posts: { label: "Posts", icon: Grid3x3 },
  offers: { label: "Offers", icon: Tag },
  requests: { label: "Requests", icon: Megaphone },
  reposts: { label: "Reposts", icon: Repeat2 },
  responses: { label: "Responses", icon: MessageSquareReply },
  communities: { label: "Communities", icon: Users },
};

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

/**
 * Instagram-style icon tab strip + the selected tab's grid/list. Content slides
 * in the direction of travel; each tab keeps its data once loaded.
 */
export function ProfileContentTabs({
  userId,
  tabs,
  isSelf,
}: {
  userId: string;
  tabs: ProfileTabId[];
  isSelf: boolean;
}) {
  const [active, setActive] = useState<ProfileTabId>(tabs[0] ?? "posts");
  const [dir, setDir] = useState(1);

  if (tabs.length === 0) return null;

  function select(tab: ProfileTabId) {
    if (tab === active) return;
    void haptic("selection");
    setDir(tabs.indexOf(tab) > tabs.indexOf(active) ? 1 : -1);
    setActive(tab);
  }

  return (
    <div>
      <div role="tablist" className="sticky top-0 z-20 flex border-b border-white/[0.08] bg-[#0b0b0d]/85 backdrop-blur-xl" style={{ top: "env(safe-area-inset-top)" }}>
        {tabs.map((id) => {
          const { label, icon: Icon } = TAB_META[id];
          const selected = id === active;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={label}
              onClick={() => select(id)}
              className={cn(
                "relative flex h-12 flex-1 items-center justify-center transition-colors",
                selected ? "text-white" : "text-white/45",
              )}
            >
              <motion.span whileTap={{ scale: 0.85 }} className="flex flex-col items-center gap-0.5">
                <Icon className="h-[22px] w-[22px]" strokeWidth={selected ? 2.3 : 1.8} />
                <span className="text-[10px] font-medium tracking-wide">{label}</span>
              </motion.span>
              {selected && (
                <motion.span
                  layoutId={`profile-tab-underline-${userId}`}
                  className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-white"
                  transition={{ type: "spring", stiffness: 520, damping: 40 }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="relative overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={active}
            custom={dir}
            initial={{ x: `${dir * 30}%`, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: `${dir * -30}%`, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
          >
            {active === "posts" && <ForumGrid userId={userId} view="posts" empty={isSelf ? "Share your first post" : "No posts yet"} />}
            {active === "reposts" && <ForumGrid userId={userId} view="reposts" empty={isSelf ? "Posts you repost show up here" : "No reposts yet"} />}
            {active === "offers" && <DemandGrid userId={userId} type="offers" isSelf={isSelf} />}
            {active === "requests" && <DemandGrid userId={userId} type="requests" isSelf={isSelf} />}
            {active === "responses" && isSelf && <ResponsesList />}
            {active === "communities" && <CommunitiesList userId={userId} isSelf={isSelf} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─────────────────────────── Shared bits ─────────────────────────── */

const isVideo = (url: string, contentType?: string) =>
  contentType ? contentType.startsWith("video/") : /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

function Spinner() {
  return (
    <div className="flex justify-center py-14 text-white/40">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  );
}

function Empty({ icon: Icon, children, action }: { icon: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-white/80">
        <Icon className="h-7 w-7 text-white" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-[17px] font-semibold text-white">{children}</p>
      {action}
    </div>
  );
}

export function HiddenSection({ label }: { label: string }) {
  return (
    <Empty icon={Lock}>
      <span className="block">{label} are hidden</span>
      <span className="mt-1 block text-[13px] font-normal text-white/45">This person keeps them private.</span>
    </Empty>
  );
}

function Thumb({ url, video }: { url: string; video: boolean }) {
  return video ? (
    <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
  );
}

/** 3-up square grid, hairline gaps, like Instagram. */
function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-3 gap-[2px]">{children}</div>;
}

const tileClass = "relative block aspect-[4/5] overflow-hidden bg-neutral-900 transition active:opacity-80";

/* ─────────────────────────── Posts / reposts ─────────────────────────── */

function ForumGrid({ userId, view, empty }: { userId: string; view: "posts" | "reposts"; empty: string }) {
  const [posts, setPosts] = useState<ForumPost[] | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/forum?authorId=${userId}&authorView=${view}&limit=50`)
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((d) => {
        if (cancelled) return;
        setHidden(Boolean(d.hidden));
        setPosts(d.posts ?? []);
      })
      .catch(() => !cancelled && setPosts([]));
    return () => {
      cancelled = true;
    };
  }, [userId, view]);

  if (posts === null) return <Spinner />;
  if (hidden) return <HiddenSection label={view === "posts" ? "Posts" : "Reposts"} />;
  if (posts.length === 0) return <Empty icon={view === "posts" ? Grid3x3 : Repeat2}>{empty}</Empty>;

  return (
    <Grid>
      {posts.map((p) => {
        const media = p.attachments[0];
        return (
          <Link key={p.id} href={`/forum/${p.id}`} className={tileClass}>
            {media ? (
              <Thumb url={media.url} video={isVideo(media.url, media.contentType)} />
            ) : (
              <span className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-neutral-800 via-neutral-900 to-black p-2.5">
                <span className="line-clamp-5 text-left text-[12px] font-medium leading-snug text-white/90">{p.text}</span>
                <span className="text-[10px] text-white/40">{timeAgo(p.createdAt)}</span>
              </span>
            )}
            {/* corner badges, as on Instagram */}
            <span className="absolute right-1.5 top-1.5 flex gap-1 text-white drop-shadow">
              {view === "reposts" && <Repeat2 className="h-4 w-4" />}
              {p.attachments.length > 1 ? (
                <Copy className="h-4 w-4" />
              ) : media && isVideo(media.url, media.contentType) ? (
                <Play className="h-4 w-4 fill-white" />
              ) : null}
            </span>
          </Link>
        );
      })}
    </Grid>
  );
}

/* ─────────────────────────── Offers / requests ─────────────────────────── */

interface ProfileDemand {
  id: string;
  postType: "PROMOTE" | "REQUIREMENT";
  summary: string;
  budgetMin: number | null;
  budgetMax: number | null;
  priceUnit: string | null;
  status: "OPEN" | "FILLED" | "EXPIRED" | "CANCELLED";
  createdAt: string;
  mediaUrls: string[];
  locationName: string | null;
  categoryName: string | null;
  subCategoryName: string | null;
  _count: { bids: number };
}

const STATUS_LABEL: Record<ProfileDemand["status"], string> = {
  OPEN: "Open",
  FILLED: "Filled",
  EXPIRED: "Expired",
  CANCELLED: "Closed",
};

function DemandGrid({ userId, type, isSelf }: { userId: string; type: "offers" | "requests"; isSelf: boolean }) {
  const [demands, setDemands] = useState<ProfileDemand[] | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/users/${userId}/demands?type=${type}`)
      .then((r) => (r.ok ? r.json() : { demands: [] }))
      .then((d) => {
        if (cancelled) return;
        setHidden(Boolean(d.hidden));
        setDemands(d.demands ?? []);
      })
      .catch(() => !cancelled && setDemands([]));
    return () => {
      cancelled = true;
    };
  }, [userId, type]);

  const isOffers = type === "offers";
  if (demands === null) return <Spinner />;
  if (hidden) return <HiddenSection label={isOffers ? "Offers" : "Requests"} />;
  if (demands.length === 0) {
    return (
      <Empty icon={isOffers ? Tag : Megaphone}>
        {isSelf ? (isOffers ? "Offer a service" : "Post what you need") : isOffers ? "No offers yet" : "No requests yet"}
      </Empty>
    );
  }

  return (
    <Grid>
      {demands.map((d) => {
        const cover = d.mediaUrls[0];
        const price = withPriceUnit(formatBudgetRange(d.budgetMin, d.budgetMax), d.priceUnit);
        return (
          <Link key={d.id} href={`/demands/${d.id}`} className={cn(tileClass, d.status !== "OPEN" && "opacity-60")}>
            {cover ? (
              <>
                <Thumb url={cover} video={isVideo(cover)} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-6">
                  <span className="line-clamp-2 text-[11px] font-medium leading-tight text-white">{d.summary}</span>
                </span>
              </>
            ) : (
              <span
                className={cn(
                  "flex h-full w-full flex-col justify-between p-2.5",
                  isOffers
                    ? "bg-gradient-to-br from-emerald-900/70 via-neutral-900 to-black"
                    : "bg-gradient-to-br from-sky-900/70 via-neutral-900 to-black",
                )}
              >
                <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-white/50">
                  {d.subCategoryName ?? d.categoryName ?? (isOffers ? "Offer" : "Request")}
                </span>
                <span className="line-clamp-4 text-left text-[12px] font-medium leading-snug text-white/90">{d.summary}</span>
                {price ? <span className="truncate text-[12px] font-bold text-white">{price}</span> : <span />}
              </span>
            )}
            {d.status !== "OPEN" && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                {STATUS_LABEL[d.status]}
              </span>
            )}
            {cover && d.mediaUrls.length > 1 && <Copy className="absolute right-1.5 top-1.5 h-4 w-4 text-white drop-shadow" />}
          </Link>
        );
      })}
    </Grid>
  );
}

/* ─────────────────────────── Responses (owner only) ─────────────────────────── */

interface MySlot {
  id: string;
  slot: number;
  createdAt: string;
  demand: {
    id: string;
    summary: string;
    status: ProfileDemand["status"];
    author: { id: string; name: string; companyName: string | null; avatarUrl: string | null };
  };
}

function ResponsesList() {
  const [slots, setSlots] = useState<MySlot[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/my/slots")
      .then((r) => (r.ok ? r.json() : { slots: [] }))
      .then((d) => !cancelled && setSlots(d.slots ?? []))
      .catch(() => !cancelled && setSlots([]));
    return () => {
      cancelled = true;
    };
  }, []);

  if (slots === null) return <Spinner />;
  if (slots.length === 0) {
    return (
      <Empty
        icon={MessageSquareReply}
        action={
          <Link href="/" className="mt-3 text-[14px] font-semibold text-sky-400">
            Find requests to respond to
          </Link>
        }
      >
        No responses yet
      </Empty>
    );
  }

  return (
    <div>
      <p className="flex items-center gap-1.5 px-4 pb-1 pt-3 text-[12px] text-white/40">
        <Lock className="h-3 w-3" /> Only you can see your responses
      </p>
      <ul className="divide-y divide-white/[0.06]">
        {slots.map((s) => (
          <li key={s.id}>
            <Link href={`/demands/${s.demand.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/[0.04]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={s.demand.author.avatarUrl ?? "/icons/avatar-placeholder.svg"}
                alt=""
                className="h-11 w-11 shrink-0 rounded-full bg-neutral-800 object-cover"
              />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[14px] font-medium leading-snug text-white">{s.demand.summary}</span>
                <span className="mt-0.5 block truncate text-[12px] text-white/45">
                  {s.demand.author.companyName ?? s.demand.author.name} · Spot #{s.slot} · {timeAgo(s.createdAt)}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  s.demand.status === "OPEN" ? "bg-emerald-500/15 text-emerald-400" : "bg-white/10 text-white/50",
                )}
              >
                {STATUS_LABEL[s.demand.status]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────── Communities ─────────────────────────── */

export interface ProfileCommunity {
  id: string;
  name: string;
  description: string | null;
  coverImage: string | null;
  memberCount: number;
}

/** Loads a user's joined communities; `hidden` when the owner keeps them private. */
export function useProfileCommunities(userId: string) {
  const [state, setState] = useState<{ communities: ProfileCommunity[] | null; hidden: boolean }>({
    communities: null,
    hidden: false,
  });
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/users/${userId}/communities`)
      .then((r) => (r.ok ? r.json() : { communities: [] }))
      .then((d) => !cancelled && setState({ communities: d.communities ?? [], hidden: Boolean(d.hidden) }))
      .catch(() => !cancelled && setState({ communities: [], hidden: false }));
    return () => {
      cancelled = true;
    };
  }, [userId]);
  return state;
}

function coverSrc(url: string, width: number) {
  if (!url.startsWith("https://images.unsplash.com/")) return url;
  const u = new URL(url);
  u.searchParams.set("w", String(width));
  return u.toString();
}

/** Instagram "highlights" row: round community covers with a name underneath. */
export function CommunityHighlights({ userId, isSelf }: { userId: string; isSelf: boolean }) {
  const { communities, hidden } = useProfileCommunities(userId);
  if (hidden) return null;
  if (communities === null) {
    return (
      <div className="flex gap-4 overflow-hidden px-4 py-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className="h-[68px] w-[68px] shrink-0 animate-pulse rounded-full bg-white/[0.06]" />
        ))}
      </div>
    );
  }
  if (communities.length === 0 && !isSelf) return null;

  return (
    <div className="no-scrollbar flex gap-4 overflow-x-auto px-4 py-1" data-swipe-zone>
      {isSelf && (
        <Link href="/communities" className="flex w-[72px] shrink-0 flex-col items-center gap-1.5">
          <span className="grid h-[68px] w-[68px] place-items-center rounded-full border border-white/25">
            <Plus className="h-7 w-7 text-white" strokeWidth={1.6} />
          </span>
          <span className="w-full truncate text-center text-[12px] text-white">New</span>
        </Link>
      )}
      {communities.map((c) => (
        <Link key={c.id} href={`/communities/${c.id}`} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5">
          <span className="rounded-full p-[3px] ring-1 ring-white/25">
            {c.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverSrc(c.coverImage, 160)} alt="" loading="lazy" className="h-[62px] w-[62px] rounded-full object-cover" />
            ) : (
              <span className="grid h-[62px] w-[62px] place-items-center rounded-full bg-gradient-to-br from-neutral-700 to-neutral-900 text-lg font-bold text-white">
                {c.name.charAt(0).toUpperCase()}
              </span>
            )}
          </span>
          <span className="w-full truncate text-center text-[12px] text-white">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

/** Full communities list (tab). */
function CommunitiesList({ userId, isSelf }: { userId: string; isSelf: boolean }) {
  const { communities, hidden } = useProfileCommunities(userId);
  if (communities === null) return <Spinner />;
  if (hidden) return <HiddenSection label="Communities" />;
  if (communities.length === 0) {
    return <Empty icon={Users}>{isSelf ? "Join your first community" : "No communities yet"}</Empty>;
  }
  return (
    <ul className="divide-y divide-white/[0.06]">
      {communities.map((c) => (
        <li key={c.id}>
          <Link href={`/communities/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/[0.04]">
            {c.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverSrc(c.coverImage, 160)} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
            ) : (
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-neutral-800 font-bold text-white">
                {c.name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-white">{c.name}</span>
              <span className="block text-[12px] text-white/45">
                {c.memberCount} {c.memberCount === 1 ? "member" : "members"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
