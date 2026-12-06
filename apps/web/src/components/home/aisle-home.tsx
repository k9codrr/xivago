"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronDown, ChevronRight, Heart, MapPin, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { formatBudgetRange } from "@/lib/money";
import { formatCount } from "@/lib/format-count";
import { setUserLocation } from "@/lib/user-location";
import { useSearchDrawer } from "@/components/fast-scroll-search";
import { usePostModal } from "@/components/post-modal-provider";
import { trackFeatured } from "@/components/featured/track";
import { FeedInteractiveSection } from "@/components/feed-interactive-section";
import type { HeroSlideData } from "@/components/featured/hero-slider";
import { getParentCategoryById } from "@/lib/categories";
import {
  BRAND_TINT,
  CATEGORY_SECTIONS,
  CITY_SPOTLIGHT,
  FEATURE_ICON,
  type FeatureIconName,
  SEARCH_HINTS,
  alpha,
  tintFor,
} from "@/components/home/home-theme";
import {
  CatIcon,
  FadeImg,
  FeatureIcon,
  FreshPostCard,
  LiveCount,
  QrButton,
  RotatingHint,
  SectionTitle,
  TabImage,
  useLocationPicker,
  useScrollState,
} from "@/components/home/shared";
import type { StorefrontHomeProps } from "@/components/home/bazaar-home";

/* "Picks for your lifestyle": app areas as little stores, each a real 3D image. */
const STORES: { label: string; href: string; icon: FeatureIconName; tint: string }[] = [
  { label: "Spin & win", href: "/spin", icon: FEATURE_ICON.spin, tint: "#F2558A" },
  { label: "Reels", href: "/reels", icon: FEATURE_ICON.reels, tint: "#7B8BFF" },
  { label: "Groups", href: "/communities", icon: FEATURE_ICON.groups, tint: "#43C08A" },
  { label: "Forum", href: "/forum", icon: FEATURE_ICON.ideas, tint: "#E3B23C" },
  { label: "Credits", href: "/credits", icon: FEATURE_ICON.credits, tint: "#F08A3C" },
  { label: "Featured", href: "/featured", icon: FEATURE_ICON.featured, tint: "#3FA7E8" },
  { label: "Saved", href: "/bookmarks", icon: FEATURE_ICON.saved, tint: "#B07CF0" },
  { label: "Chats", href: "/chats", icon: FEATURE_ICON.chats, tint: "#2EC4A6" },
];

/* Wide promo banners near the bottom (copy matches the Explore page promos). */
const PROMOS: { title: string; body: string; cta: string; href: string; icon: FeatureIconName; from: string; to: string; ink: "dark" | "light" }[] = [
  { title: "Post once,\nget offers", body: "Providers come to you. Pick who you talk to.", cta: "Post now", href: "/post", icon: FEATURE_ICON.post, from: "#F7C548", to: "#E8962E", ink: "dark" },
  { title: "Spin and win,\nevery day", body: "Win up to 500 credits, every day.", cta: "Spin now", href: "/spin", icon: FEATURE_ICON.spin, from: "#FF7AA8", to: "#C93C78", ink: "light" },
  { title: "Get seen\nfirst", body: "Feature your post at the top of its category.", cta: "Feature", href: "/featured", icon: FEATURE_ICON.featured, from: "#7DB8FF", to: "#3D6FE0", ink: "light" },
  { title: "Bring your\ncrew", body: "Invite friends, earn 300 credits each.", cta: "Invite", href: "/invite", icon: FEATURE_ICON.invite, from: "#6FE3B4", to: "#22A374", ink: "dark" },
];

/**
 * "Aisle" home: a quick-commerce storefront. Big location title, a search bar
 * with rolling hints and icon tabs that pin together on scroll, and a colour
 * wash that re-tints the whole top of the page when you switch tabs.
 */
export function AisleHome(props: StorefrontHomeProps) {
  const { sideMenu, greeting, credits, slides, storefront, categories, concierge } = props;
  const rootRef = React.useRef<HTMLElement>(null);
  const search = useSearchDrawer(rootRef);
  const scroll = useScrollState(rootRef, 96);
  const loc = useLocationPicker();
  const postModal = usePostModal();
  const reduce = useReducedMotion();

  const [tab, setTab] = React.useState<string | null>(null);
  const tint = tab ? tintFor(tab) : BRAND_TINT;
  const parent = tab ? getParentCategoryById(tab) : undefined;
  const totalOpen = Object.values(storefront.openByCategory).reduce((a, b) => a + b, 0);
  const tabOpen = tab ? storefront.openByCategory[tab] ?? 0 : totalOpen;

  const pickTab = (id: string | null) => {
    if (id === tab) return;
    void haptic("light");
    setTab(id);
  };

  // Hero slide for the tab: its own niche first, else the first with a post.
  const featured = React.useMemo(
    () =>
      (tab ? slides.find((s) => s.nicheId === tab && s.demand) : undefined) ??
      slides.find((s) => s.demand),
    [slides, tab],
  );

  // Deal tiles: the tab's busiest sub categories, or the busiest categories on "All".
  const dealTiles = React.useMemo(() => {
    if (parent) {
      return [...parent.subCategories]
        .sort((a, b) => (storefront.openBySub[b.id] ?? 0) - (storefront.openBySub[a.id] ?? 0))
        .slice(0, 4)
        .map((s) => ({
          key: s.id,
          name: s.name,
          count: storefront.openBySub[s.id] ?? 0,
          href: `/niche/${parent.id}/${s.id}`,
          iconId: parent.id,
          tint: tintFor(parent.id),
        }));
    }
    return [...categories]
      .sort((a, b) => (storefront.openByCategory[b.id] ?? 0) - (storefront.openByCategory[a.id] ?? 0))
      .slice(0, 4)
      .map((c) => ({
        key: c.id,
        name: c.name,
        count: storefront.openByCategory[c.id] ?? 0,
        href: `/niche/${c.id}`,
        iconId: c.id,
        tint: tintFor(c.id),
      }));
  }, [parent, categories, storefront]);

  const fresh = React.useMemo(() => {
    const own = tab ? storefront.fresh.filter((p) => p.categoryId === tab) : [];
    return own.length >= 2 ? own : storefront.fresh;
  }, [storefront.fresh, tab]);

  const featuredWeek = slides.filter((s) => s.demand);

  return (
    <main ref={rootRef} className="relative min-h-dvh bg-[#0b0b0c] pb-10 text-white antialiased">
      {/* Colour wash behind the header; re-tints on tab change */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[680px] transition-[background-color] duration-[800ms] ease-[var(--ease-out-quint)]"
        style={{
          backgroundColor: alpha(tint, 0.32),
          maskImage: "linear-gradient(to bottom, black 0%, rgb(0 0 0 / 0.7) 30%, rgb(0 0 0 / 0.25) 65%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, rgb(0 0 0 / 0.7) 30%, rgb(0 0 0 / 0.25) 65%, transparent 100%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[280px] bg-gradient-to-b from-white/[0.06] to-transparent" />

      {/* Header: greeting, live count, location · credits + menu */}
      <header className="relative z-20 flex items-start justify-between gap-3 px-4 pt-[calc(max(env(safe-area-inset-top),0.75rem)+0.5rem)]">
        <div className="rise min-w-0">
          <p className="text-[13px] leading-5 text-white/65">{greeting}</p>
          <p className="mt-1 flex items-baseline gap-2 text-[32px] font-semibold leading-9 tabular-nums tracking-[-0.03em] text-white">
            {formatCount(totalOpen)}
            <span className="text-[17px] font-medium tracking-[-0.01em] text-white/70">open posts</span>
          </p>
          <button
            type="button"
            onClick={loc.open}
            className="press -ml-1 mt-1 flex h-7 max-w-full items-center gap-1.5 rounded-[8px] px-1 text-left text-[13px] font-medium text-white/85 transition-colors hover:text-white"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-white/60" strokeWidth={2} />
            <span className="truncate">{loc.saved ? `Near ${loc.name}` : "Set your location"}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-white/50" strokeWidth={2} />
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <Link
            href="/credits"
            aria-label={`${credits} credits`}
            className="press flex h-10 items-center gap-1.5 rounded-full bg-black/30 pl-1.5 pr-3 ring-1 ring-inset ring-white/[0.12] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] backdrop-blur-md"
          >
            <FeatureIcon name={FEATURE_ICON.credits} className="h-7 w-7" />
            <span className="text-[13px] font-semibold tabular-nums text-white">{formatCount(credits)}</span>
          </Link>
          <div className="liquid-glass-btn flex h-10 w-10 items-center justify-center rounded-full [&>button]:hover:bg-transparent">{sideMenu}</div>
        </div>
      </header>
      {loc.picker}

      {/* Search + tabs pin together */}
      <div
        className={cn(
          "sticky top-0 z-40 pt-4 transition-[background-color,box-shadow] duration-500 ease-[var(--ease-out-quint)]",
          scroll.past && "pt-[max(env(safe-area-inset-top),0.75rem)] shadow-[0_16px_32px_-20px_rgb(0_0_0/0.95)] backdrop-blur-2xl",
        )}
        style={scroll.past ? { backgroundColor: `color-mix(in srgb, ${alpha(tint, 0.2)}, rgb(11 11 12 / 0.88))` } : undefined}
      >
        <div className="flex gap-2 px-4">
          <button
            type="button"
            onClick={search.open}
            data-search-origin="header"
            aria-label="Search"
            className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-[12px] bg-[#0b0b0c]/70 px-4 text-left ring-1 ring-inset ring-white/[0.1] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] backdrop-blur-xl transition-colors hover:bg-[#0b0b0c]/80"
          >
            <Search className="h-[18px] w-[18px] shrink-0 text-white/60" strokeWidth={2} />
            <RotatingHint hints={SEARCH_HINTS} prefix="Search" className="text-[15px] text-white/50" />
          </button>
          <QrButton className="h-12 w-12 shrink-0 rounded-[12px] bg-[#0b0b0c]/70 text-white/70 ring-1 ring-inset ring-white/[0.1] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] backdrop-blur-xl" iconClassName="h-[18px] w-[18px]" />
        </div>

        <div data-swipe-zone className="no-scrollbar mt-3 flex overflow-x-auto px-2">
          {[{ id: null as string | null, name: "All" }, ...categories].map((c) => {
            const active = tab === c.id;
            return (
              <button
                key={c.id ?? "all"}
                type="button"
                aria-pressed={active}
                onClick={() => pickTab(c.id)}
                className="relative flex w-[68px] shrink-0 flex-col items-center gap-1.5 pb-3 pt-1"
              >
                <TabImage active={active}>
                  {c.id ? <CatIcon id={c.id} className="h-8 w-8" /> : <FeatureIcon name={FEATURE_ICON.all} className="h-7 w-7" />}
                </TabImage>
                <span className={cn("max-w-full truncate text-[11px] leading-4 transition-colors", active ? "font-semibold text-white" : "font-medium text-white/55")}>
                  {c.name}
                </span>
                {active && (
                  <motion.span
                    layoutId="aisle-tab-bar"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                    className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-white"
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className={cn("h-px bg-white/[0.08] transition-opacity duration-300", scroll.past ? "opacity-100" : "opacity-0")} />
      </div>

      {/* Tab banner: headline + image, swaps with the tab */}
      <section className="relative z-10 mt-4 overflow-hidden px-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab ?? "all"}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex min-h-[136px] items-center gap-4"
          >
            <div className="relative z-10 min-w-0 flex-1">
              <p className="text-[32px] font-semibold leading-[34px] tracking-[-0.03em] text-white [text-wrap:balance]">
                {parent ? (
                  <>
                    {parent.name}
                    <br />
                    <span className="text-white/55">desk</span>
                  </>
                ) : (
                  <>
                    Post once,
                    <br />
                    <span className="text-white/55">get offers</span>
                  </>
                )}
              </p>
              <span className="mt-3 inline-flex h-7 items-center rounded-full bg-black/30 px-3 text-[12px] font-medium text-white/85 ring-1 ring-inset ring-white/[0.1] backdrop-blur-md">
                <LiveCount value={formatCount(tabOpen)} label={parent ? "open here" : "open right now"} />
              </span>
            </div>
            <div className="relative h-[124px] w-[124px] shrink-0">
              {/* Floor shadow so the object stands, not floats */}
              <span aria-hidden className="absolute bottom-2 left-1/2 h-5 w-[60%] -translate-x-1/2 rounded-[50%] bg-black/45 blur-lg" />
              {tab ? (
                <CatIcon id={tab} className="relative h-full w-full" />
              ) : (
                <FeatureIcon name={FEATURE_ICON.post} className="relative h-full w-full drop-shadow-[0_14px_18px_rgb(0_0_0/0.45)]" />
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Offer chips */}
      <div data-swipe-zone className="no-scrollbar relative z-10 mt-3 flex gap-2 overflow-x-auto px-4">
        {[
          { icon: FEATURE_ICON.featured as FeatureIconName, strong: "Get featured", rest: parent ? `top of ${parent.name}` : "top of your category", href: "/featured" },
          { icon: FEATURE_ICON.spin as FeatureIconName, strong: "Spin daily", rest: "up to 500 credits", href: "/spin" },
          { icon: FEATURE_ICON.invite as FeatureIconName, strong: "Invite", rest: "300 credits each", href: "/invite" },
        ].map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="press flex h-9 shrink-0 items-center gap-2 rounded-full bg-black/30 pl-1 pr-3 ring-1 ring-inset ring-white/[0.1] backdrop-blur-md transition-colors hover:bg-black/40"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-white/[0.08]">
              <FeatureIcon name={c.icon} className="h-5 w-5" />
            </span>
            <span className="text-[12px] text-white/60">
              <span className="font-medium text-white">{c.strong}</span> {c.rest}
            </span>
            <ChevronRight className="h-4 w-4 text-white/40" strokeWidth={2} />
          </Link>
        ))}
      </div>

      {/* Deals grid: featured post (tall) + four tiles */}
      <section className="relative z-10 mt-4 px-4">
        <div className="grid grid-cols-3 grid-rows-2 gap-2">
          {featured?.demand ? (
            <FeaturedTall slide={featured} />
          ) : (
            <button
              type="button"
              onClick={() => postModal.openPostModal()}
              className="press row-span-2 flex flex-col items-center justify-between rounded-[16px] bg-[#161618]/90 p-3 text-center ring-1 ring-inset ring-white/[0.08]"
            >
              <span className="text-[14px] font-semibold leading-5">Post a<br />request</span>
              <FeatureIcon name={FEATURE_ICON.post} className="h-20 w-20" />
              <span className="text-[11px] leading-4 text-white/50">Takes 30 seconds</span>
            </button>
          )}
          {dealTiles.map((t) => (
            <Link
              key={t.key}
              href={t.href}
              className="press relative flex flex-col items-start overflow-hidden rounded-[16px] p-2.5 text-left ring-1 ring-inset ring-white/[0.08]"
              style={{ background: `linear-gradient(180deg, ${alpha(t.tint, 0.24)}, ${alpha(t.tint, 0.06)})` }}
            >
              <span className="line-clamp-2 text-[12px] font-medium leading-4 text-white">{t.name}</span>
              <span className="mt-0.5 text-[11px] leading-4 text-white/55">
                {t.count ? <LiveCount value={formatCount(t.count)} /> : "New"}
              </span>
              <CatIcon id={t.iconId} className="-mb-0.5 -mr-0.5 mt-auto h-11 w-11 self-end" />
            </Link>
          ))}
        </div>
      </section>

      {/* Fresh posts rail */}
      {fresh.length > 0 && (
        <section className="relative z-10 mt-8">
          <SectionTitle title="Fresh with photos" subtitle={parent && fresh[0]?.categoryId === tab ? `New in ${parent.name}` : "Newest open posts"} />
          <div data-swipe-zone className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
            {fresh.slice(0, 10).map((p) => (
              <FreshPostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}

      {/* Featured this week: framed cards with a tag on the top edge */}
      {featuredWeek.length > 0 && (
        <section className="relative z-10 mt-8">
          <SectionTitle title="Featured this week" href="/featured" />
          <div data-swipe-zone className="no-scrollbar mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 pt-2">
            {featuredWeek.slice(0, 10).map((s, i) => (
              <FramedCard key={`${s.placementId ?? s.demand!.id}-${i}`} slide={s} />
            ))}
          </div>
        </section>
      )}

      {/* Category sections: tinted tiles, 4 per row */}
      {CATEGORY_SECTIONS.map((section) => (
        <section key={section.title} className="relative z-10 mt-8">
          <SectionTitle title={section.title} />
          <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4 px-4">
            {section.ids.map((id) => {
              const cat = categories.find((c) => c.id === id);
              if (!cat) return null;
              const t = tintFor(id);
              return (
                <Link key={id} href={`/niche/${id}`} className="press group flex flex-col items-center text-center">
                  <span
                    className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-[16px] ring-1 ring-inset ring-white/[0.08]"
                    style={{ background: `linear-gradient(180deg, ${alpha(t, 0.22)}, ${alpha(t, 0.06)})` }}
                  >
                    <CatIcon id={id} className="h-[62%] w-[62%] transition-transform duration-300 ease-[var(--ease-out-quint)] group-hover:-translate-y-0.5" />
                  </span>
                  <span className="mt-2 line-clamp-2 text-[12px] leading-4 text-white/75">{cat.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      {/* Cities in spotlight: real city photos, tap to set your area */}
      <section className="relative z-10 mt-8">
        <SectionTitle title="Cities in spotlight" subtitle="Tap a city to see posts there" />
        <div data-swipe-zone className="no-scrollbar mt-3 flex snap-x scroll-pl-4 gap-2.5 overflow-x-auto px-4 pb-1">
          {CITY_SPOTLIGHT.map((c) => {
            const isCurrent = loc.saved?.name?.toLowerCase().includes(c.name.toLowerCase());
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => {
                  void haptic("light");
                  setUserLocation({ name: c.name, secondary: c.secondary, lat: c.lat, lng: c.lng });
                }}
                className={cn(
                  "press relative flex aspect-[3/4] w-[108px] shrink-0 snap-start flex-col overflow-hidden rounded-[16px] bg-[#161618] text-left ring-inset",
                  isCurrent ? "ring-2 ring-white" : "ring-1 ring-white/[0.08]",
                )}
              >
                <span className="relative z-10 px-3 pt-3 text-[13px] font-semibold leading-4 text-white">{c.name}</span>
                <span className="relative z-10 truncate px-3 text-[11px] leading-4 text-white/50">{c.secondary}</span>
                <FadeImg src={`/cities/${c.slug}.jpg`} className="absolute inset-x-0 bottom-0 h-[62%] w-full object-cover" />
                <span className="absolute inset-x-0 bottom-[30%] h-[34%] bg-gradient-to-b from-[#161618] to-transparent" />
                {isCurrent && (
                  <span className="absolute bottom-2 left-2 z-10 rounded-[6px] bg-white px-1.5 py-0.5 text-[11px] font-medium text-neutral-900">Your city</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Picks for your lifestyle: app areas as stores */}
      <section className="relative z-10 mt-8">
        <SectionTitle title="Picks for your lifestyle" />
        <div className="mt-3 grid grid-cols-4 gap-2 px-4">
          {STORES.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="press relative aspect-[4/5] overflow-hidden rounded-[16px] p-2.5 ring-1 ring-inset ring-white/[0.08]"
              style={{ background: `linear-gradient(180deg, ${alpha(s.tint, 0.26)}, ${alpha(s.tint, 0.06)})` }}
            >
              <span className="block text-[12px] font-medium leading-4 text-white">{s.label}</span>
              <FeatureIcon name={s.icon} className="absolute bottom-1 right-1 h-[58%] w-[58%]" />
            </Link>
          ))}
        </div>
      </section>

      {/* Promo banners */}
      <section className="relative z-10 mt-8">
        <div data-swipe-zone className="no-scrollbar flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
          {PROMOS.map((p) => {
            const dark = p.ink === "dark";
            return (
              <Link
                key={p.href}
                href={p.href}
                onClick={(e) => {
                  if (p.href === "/post") {
                    e.preventDefault();
                    postModal.openPostModal();
                  }
                }}
                className="press relative flex h-[168px] w-[84%] shrink-0 snap-start overflow-hidden rounded-[20px] p-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]"
                style={{ background: `linear-gradient(180deg, ${p.from}, ${p.to})` }}
              >
                <div className="relative z-10 flex max-w-[58%] flex-col">
                  <p className={cn("whitespace-pre-line text-[20px] font-semibold leading-6 tracking-[-0.02em]", dark ? "text-[#141008]" : "text-white")}>
                    {p.title}
                  </p>
                  <p className={cn("mt-1 text-[12px] leading-4", dark ? "text-black/60" : "text-white/80")}>{p.body}</p>
                  <span
                    className={cn(
                      "mt-auto inline-flex h-8 w-fit items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-medium",
                      dark ? "bg-[#141008] text-white" : "bg-white text-neutral-900",
                    )}
                  >
                    {p.cta} <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                </div>
                <FeatureIcon name={p.icon} className="absolute -bottom-2 right-2 aspect-square h-[78%] w-auto drop-shadow-[0_14px_20px_rgb(0_0_0/0.3)]" />
              </Link>
            );
          })}
        </div>
      </section>

      {concierge && <div className="relative z-10 mt-8 px-4">{concierge}</div>}

      {/* Posts */}
      <div className="relative z-10 mt-8">
        <FeedInteractiveSection
          categoryCards={categories}
          showCategoryShelf={false}
          category={tab}
          onCategoryChange={setTab}
          postsTitle={parent ? `${parent.name} posts` : "All posts"}
        />
      </div>

      {/* Sign-off */}
      <footer className="relative z-10 px-5 pb-6 pt-10">
        <p className="text-[40px] font-semibold leading-[42px] tracking-[-0.03em] text-white/[0.16]">
          Find the
          <br />
          right person <Heart className="inline h-8 w-8 -translate-y-1 fill-[#e5484d] text-[#e5484d]" strokeWidth={0} />
        </p>
        <p className="mt-3 text-[12px] text-white/35">Made in India · xivago</p>
      </footer>

      {search.drawer}
    </main>
  );
}

/* Tall featured card in the deals grid. */
function FeaturedTall({ slide }: { slide: HeroSlideData }) {
  const d = slide.demand!;
  const budget = formatBudgetRange(d.budgetMin, d.budgetMax);
  const tint = tintFor(slide.nicheId);
  const cover = d.mediaUrls[0];
  const onClick = () => slide.kind === "sponsored" && trackFeatured(slide.placementId, "click");
  React.useEffect(() => {
    if (slide.kind === "sponsored") trackFeatured(slide.placementId, "impression");
  }, [slide]);
  return (
    <Link
      href={`/demands/${d.id}`}
      onClick={onClick}
      className="press relative row-span-2 flex flex-col overflow-hidden rounded-[16px] bg-[#161618]/90 p-2 text-left ring-1 ring-inset ring-white/[0.08]"
    >
      <span className="truncate px-1 pt-1 text-[11px] leading-4 text-white/50">
        {slide.kind === "sponsored" ? "Paid placement" : "Top pick"} · {slide.nicheName}
      </span>
      {budget && (
        <span className="mt-1 px-1 text-[14px] font-semibold leading-5 tabular-nums text-[#4cc38a]">{budget}</span>
      )}
      <span className="mt-0.5 line-clamp-3 px-1 text-[12px] leading-4 text-white/80">{d.summary}</span>
      <span
        className="relative mt-auto grid aspect-square w-full place-items-center overflow-hidden rounded-[8px]"
        style={{ background: `linear-gradient(180deg, ${alpha(tint, 0.24)}, ${alpha(tint, 0.08)})` }}
      >
        {cover ? (
          <FadeImg src={cover} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <CatIcon id={slide.nicheId} className="h-[70%] w-[70%]" />
        )}
      </span>
    </Link>
  );
}

/* "Featured this week" card: coloured frame, tag notched into the top edge. */
function FramedCard({ slide }: { slide: HeroSlideData }) {
  const d = slide.demand!;
  const tint = tintFor(slide.nicheId);
  const cover = d.mediaUrls[0];
  const tag = slide.kind === "sponsored" ? "Paid placement" : "Top pick";
  return (
    <Link
      href={`/demands/${d.id}`}
      onClick={() => slide.kind === "sponsored" && trackFeatured(slide.placementId, "click")}
      className="press relative block w-[116px] shrink-0 snap-start rounded-[18px] p-[2px]"
      style={{ background: `linear-gradient(180deg, ${tint}, ${alpha(tint, 0.35)})` }}
    >
      <span className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-[6px] bg-[#f4f4f5] px-2 py-0.5 text-[11px] font-medium leading-4 text-neutral-900 shadow-[0_4px_10px_-4px_rgb(0_0_0/0.8)]">
        {tag}
      </span>
      <span className="relative flex aspect-[3/4] flex-col overflow-hidden rounded-[16px] bg-[#111113]">
        {cover ? (
          <FadeImg src={cover} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <span className="absolute bottom-3 left-1/2 aspect-square h-[50%] -translate-x-1/2">
            <CatIcon id={slide.nicheId} className="h-full w-full" />
          </span>
        )}
        <span className="absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-black/85 via-black/40 to-transparent" />
        <span className="relative px-2 pt-4 text-center text-[13px] font-semibold leading-4 text-white">{slide.nicheName}</span>
        <span className="relative mt-1 line-clamp-2 px-2 text-center text-[11px] leading-4 text-white/65">{d.summary}</span>
      </span>
    </Link>
  );
}
