"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Search, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useExploreIcons, EXPLORE_ICON_BASE, isExploreMetalStyle } from "@/lib/explore-icons";
import { ExploreMetalSvg } from "@/components/explore/explore-icon-art";
import { AppHeader } from "@/components/app-header";
import { ExploreHero } from "@/components/explore/explore-hero";
import { ExploreQuickActions } from "@/components/explore/explore-quick-actions";
import { RecommendedPeople } from "@/components/explore/recommended-people";
import { NearbyForYou } from "@/components/nearby-for-you";
import { ForYouStrip, newVisitSeed } from "@/components/for-you-strip";
import { ScrollToTop } from "@/components/scroll-to-top";

/* ---------- Page (mobile only: locked to phone width) ---------- */

export default function Explore() {
  const { data: session } = useSession();
  const [me, setMe] = useState<{ id: string; name: string | null; avatarUrl: string | null; creditBalance: number } | null>(null);
  const [isPro, setIsPro] = useState(false);
  // New per visit, so "For you" shows a different 10 each time.
  const [visitSeed] = useState(newVisitSeed);

  useEffect(() => {
    if (!session?.user) return;
    (async () => {
      const res = await fetch("/api/users/me");
      if (res.ok) {
        const { profile } = await res.json();
        setMe(profile);
        setIsPro(profile.subscription?.plan === "PRO" && profile.subscription.status === "ACTIVE");
      }
    })();
  }, [session?.user]);

  // The session already carries the user id, so the QR renders immediately instead of
  // waiting on (or silently failing with) /api/users/me. Origin is read after mount to
  // keep server and client markup identical.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const profileId = me?.id ?? session?.user?.id;
  const profileUrl = origin && profileId ? `${origin}/u/${profileId}` : "";
  const displayName = me?.name ?? session?.user?.name ?? "";
  const avatarUrl = me?.avatarUrl ?? session?.user?.image ?? null;

  return (
    <main className="min-h-dvh bg-black">
      <ScrollToTop path="/explore" />
      <div className="relative mx-auto min-h-dvh w-full max-w-[430px] overflow-x-hidden bg-black pb-[110px] text-white antialiased">
        {/* ============ HERO ============ */}
        <ExploreHero
          profileUrl={profileUrl}
          avatarUrl={avatarUrl}
          initial={displayName.charAt(0).toUpperCase() || "?"}
          header={
            /* Shared top bar: avatar (side menu) · logo · search + notifications */
            <AppHeader
              /* This page pins its own search bar */
              dockSearchOnScroll={false}
              user={{
                name: displayName,
                handle: (displayName || "user").toLowerCase().replace(/\s+/g, ""),
                avatarUrl,
                followingCount: 0,
                followerCount: 0,
                isPro,
              }}
            />
          }
        />

        {/* ============ QUICK ACTIONS ============ */}
        <ExploreQuickActions userId={profileId} name={displayName} credits={me?.creditBalance ?? null} />

        {/* ============ RECOMMENDED ============ */}
        <RecommendedPeople signedIn={!!session?.user} />

        {/* ============ NEAR YOU (works even with the nearby filter off) ============ */}
        {session?.user && <NearbyForYou className="-mx-4 mt-2" />}

        {/* ============ FOR YOU: offers, requests & feed posts (10 at a time) ============ */}
        {session?.user && (
          <ForYouStrip
            kind="mixed"
            seed={`${visitSeed}-explore`}
            title="For you"
            subtitle="Offers, requests & feed posts from your niches, likes, views and area"
            className="mt-4"
          />
        )}

        {/* ============ STICKY SEARCH ============ */}
        {/* Search drawer opens from the header search button (tap, or double fast pull-down) */}
        <div className="sticky top-[max(env(safe-area-inset-top),0.5rem)] z-30 mt-10 flex justify-center">
          <Link
            href="/search"
            data-search-origin="pill"
            className="press flex h-12 w-[232px] items-center gap-3 rounded-full bg-neutral-900/80 px-5 text-white/70 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)] ring-1 ring-inset ring-white/10 backdrop-blur-xl"
          >
            <Search className="h-4 w-4 text-white" strokeWidth={2.2} />
            <span className="text-[14px] font-medium tracking-[-0.01em]">Search posts or people</span>
          </Link>
        </div>

        {/* ============ DISCOVER (bento) ============ */}
        <section className="mt-12 px-5">
          <SectionHeader title="Find the right person" />

          <Card href="/" className="h-[128px] px-5 py-5">
            <CardTitle>Open requests</CardTitle>
            <CardSub className="mt-1.5 max-w-[60%]">See what people need today, newest first.</CardSub>
            <p className="relative z-10 mt-3 flex items-center gap-1.5 text-[13px] font-medium text-[#30D158]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#30D158]" />
              Open right now
            </p>
            <Icon3D src="fire" className="right-4 top-1/2 h-[84px] w-[84px] -translate-y-1/2 rotate-[8deg]" />
          </Card>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <Card href="/communities" className="h-[164px] p-4">
              <CardTitle>Groups</CardTitle>
              <Icon3D src="groups" className="right-3 top-3 h-[64px] w-[64px]" />
              <CardSub className="absolute bottom-4 left-4">Join<br />communities</CardSub>
            </Card>
            <Card href="/spends" className="h-[164px] p-4">
              <CardTitle>Spending</CardTitle>
              <Icon3D src="spends" className="right-3 top-3 h-[64px] w-[64px]" />
              <CardSub className="absolute bottom-4 left-4">Where your<br />credits went</CardSub>
            </Card>

            <Card href="/invite" className="row-span-2 h-[124px] p-4">
              <CardTitle>Invite</CardTitle>
              <Icon3D src="gift" className="right-3 top-3 h-[52px] w-[52px] rotate-[10deg]" />
              <CardSub className="absolute bottom-4 left-4">
                Get <span className="font-semibold text-white tabular-nums">300</span> credits<br />per friend
              </CardSub>
            </Card>
            <Card href="/explore/buy" className="flex h-[56px] items-center px-4">
              <CardTitle>My responses</CardTitle>
              <Icon3D src="slots" className="right-3 top-1/2 h-[34px] w-[34px] -translate-y-1/2 rotate-[10deg]" />
            </Card>
            <Card href="/explore/sell" className="-mt-[4px] flex h-[56px] items-center px-4">
              <CardTitle>Post an offer</CardTitle>
              <Icon3D src="rocket" className="right-3 top-1/2 h-[34px] w-[34px] -translate-y-1/2" />
            </Card>
          </div>
        </section>

        {/* ============ REQUESTS & OFFERS ============ */}
        <section className="mt-12 space-y-3 px-5">
          <SectionHeader title="Post, respond, find" href="/categories" />
          <div className="grid grid-cols-2 gap-3">
            <MiniTile href="/post" src="megaphone" title="Post" sub="New request" />
            <MiniTile href="/featured" src="star" title="Featured" sub="Get seen first" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <MiniTile href="/explore/sell" src="package" title="My posts" sub="Requests & offers" />
            <MiniTile href="/?local=true" src="pin" title="Near me" sub="Close by" />
            <MiniTile href="/" src="globe" title="Anywhere" sub="All of India" />
          </div>
          <MiniTile href="/categories" src="categories" title="Categories" sub="Browse every category" />
        </section>

        {/* ============ COMMUNITY ============ */}
        <section className="mt-12 px-5">
          <SectionHeader title="Talk, ask & share" href="/forum" />
          <div className="grid grid-cols-2 gap-3">
            <Card href="/forum" className="row-span-2 h-[148px] p-4">
              <CardTitle>Feed</CardTitle>
              <Icon3D src="bulb" className="right-3 top-3 h-[56px] w-[56px] rotate-[8deg]" />
              <CardSub className="absolute bottom-4 left-4">Ask, answer<br />&amp; discover</CardSub>
            </Card>
            <Card href="/chats" className="flex h-[68px] flex-col justify-center px-4">
              <CardTitle>Chats</CardTitle>
              <CardSub>Deal directly</CardSub>
              <Icon3D src="chat" className="right-3 top-1/2 h-[36px] w-[36px] -translate-y-1/2" />
            </Card>
            <Card href="/bookmarks" className="flex h-[68px] flex-col justify-center px-4">
              <CardTitle>Saved</CardTitle>
              <CardSub>Your bookmarks</CardSub>
              <Icon3D src="bookmark" className="right-3 top-1/2 h-[36px] w-[36px] -translate-y-1/2 rotate-[8deg]" />
            </Card>
          </div>
        </section>

        {/* ============ WALLET ============ */}
        <section className="mt-12 px-5">
          <SectionHeader title="Credits & payments" />
          <Card
            href="/credits"
            className="flex h-[104px] flex-col justify-center bg-[radial-gradient(ellipse_90%_120%_at_100%_0%,rgb(99_102_241/0.28),transparent_60%)] px-5"
          >
            <CardTitle>Credits wallet</CardTitle>
            <CardSub className="mt-1">Balance, top-ups and history</CardSub>
            <Icon3D src="money" className="right-5 top-1/2 h-[60px] w-[60px] -translate-y-1/2 -rotate-[6deg]" />
          </Card>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Card href="/credits/refunds" className="flex h-[68px] flex-col justify-center px-4">
              <CardTitle>Top-ups</CardTitle>
              <CardSub>&amp; withdrawals</CardSub>
              <Icon3D src="coin" className="right-3 top-1/2 h-[36px] w-[36px] -translate-y-1/2" />
            </Card>
            <Card href="/invoices" className="flex h-[68px] flex-col justify-center px-4">
              <CardTitle>Invoices</CardTitle>
              <CardSub>All receipts</CardSub>
              <Icon3D src="receipt" className="right-3 top-1/2 h-[36px] w-[36px] -translate-y-1/2 rotate-[8deg]" />
            </Card>
          </div>
        </section>

        {/* ============ STAY UPDATED ============ */}
        <section className="mt-12 px-5">
          <SectionHeader title="Stay in the loop" />
          <div className="overflow-hidden rounded-[24px] bg-neutral-900 ring-1 ring-inset ring-white/[0.06]">
            <RowLink href="/activity" src="rocket" title="Activity" sub="Offers, responses & updates" />
            <RowLink href="/notifications" src="bell" title="Notifications" sub="Never miss a request" />
            <RowLink href="/spin" src="gift" title="Spin & win" sub="Win up to 500 credits" badge="New" />
          </div>
        </section>

        {/* ============ UPGRADES ============ */}
        <section className="mt-12">
          <div className="px-5">
            <SectionHeader title="What's new" />
          </div>
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5">
            {UPGRADES.map(({ href, icon, title }) => (
              <Link
                key={title}
                href={href}
                className="press relative flex h-[132px] w-[264px] shrink-0 snap-start items-end overflow-hidden rounded-[24px] bg-neutral-900 p-5 ring-1 ring-inset ring-white/[0.06]"
              >
                <Icon3D src={icon} className="right-4 top-4 h-[48px] w-[48px] rotate-[10deg]" />
                <p className="relative pr-10 text-[20px] font-semibold leading-[1.1] tracking-[-0.03em]">{title}</p>
              </Link>
            ))}
          </div>
        </section>

        <p className="mt-12 text-center text-[12px] text-white/25">xivago · Find the right person</p>
      </div>
    </main>
  );
}

const UPGRADES = [
  { href: "/", icon: "coin", title: "Money with memes" },
  { href: "/spends", icon: "spends", title: "See what you spent last month" },
  { href: "/featured", icon: "star", title: "Put your request at the top" },
] as const;

/* ---------- Bento card ---------- */

/* Borderless tonal surface: the icon is the content, no glows or gradients. */
function Card({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "press relative block overflow-hidden rounded-[24px] bg-neutral-900 ring-1 ring-inset ring-white/[0.06]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
        className,
      )}
    >
      {children}
    </Link>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return <p className="relative z-10 text-[16px] font-semibold tracking-[-0.02em] text-white">{children}</p>;
}

function CardSub({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("relative z-10 text-[13px] leading-[1.4] text-white/50", className)}>{children}</p>;
}

function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between px-0.5">
      <h3 className="text-[24px] font-semibold leading-none tracking-[-0.03em] text-white">{title}</h3>
      {href && (
        <Link href={href} className="flex items-center gap-0.5 text-[14px] font-medium text-brand-400">
          See all <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
        </Link>
      )}
    </div>
  );
}

/** Transparent 3D icon, pinned to a card's corner. The icon set (colour / metallic /
 *  Pinterest) is the user's choice in Settings → Explore icons. */
function Icon3D({ src, className }: { src: string; className?: string }) {
  const set = useExploreIcons();
  if (isExploreMetalStyle(set)) {
    return (
      <ExploreMetalSvg
        name={src}
        style={set}
        className={cn("pointer-events-none absolute select-none drop-shadow-[0_8px_14px_rgba(0,0,0,0.6)]", className)}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${EXPLORE_ICON_BASE[set]}/${src}.png`}
      alt=""
      aria-hidden
      draggable={false}
      loading="lazy"
      className={cn("pointer-events-none absolute select-none object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.5)]", className)}
    />
  );
}

function MiniTile({ href, src, title, sub }: { href: string; src: string; title: string; sub: string }) {
  return (
    <Card href={href} className="h-[104px] p-3.5">
      <Icon3D src={src} className="right-3 top-3 h-[38px] w-[38px]" />
      <div className="absolute bottom-3.5 left-3.5 right-3">
        <p className="relative z-10 truncate text-[14px] font-semibold tracking-[-0.015em] text-white">{title}</p>
        <p className="relative z-10 truncate text-[12px] text-white/50">{sub}</p>
      </div>
    </Card>
  );
}

function RowLink({ href, src, title, sub, badge }: { href: string; src: string; title: string; sub: string; badge?: string }) {
  const set = useExploreIcons();
  return (
    <Link href={href} className="flex items-center gap-3.5 border-b border-white/[0.06] px-4 py-3.5 last:border-b-0 active:bg-white/[0.04]">
      {isExploreMetalStyle(set) ? (
        <ExploreMetalSvg name={src} style={set} className="h-9 w-9 shrink-0" />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={`${EXPLORE_ICON_BASE[set]}/${src}.png`} alt="" aria-hidden loading="lazy" className="h-9 w-9 shrink-0 object-contain" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-white">
          {title}
          {badge && <span className="rounded-full bg-brand-500/20 px-2 py-px text-[11px] font-semibold text-brand-300">{badge}</span>}
        </p>
        <p className="truncate text-[13px] text-white/50">{sub}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-white/30" strokeWidth={2} />
    </Link>
  );
}
