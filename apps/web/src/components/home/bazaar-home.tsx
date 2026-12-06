"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronRight, MapPin, Pause, Play, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { formatBudgetRange } from "@/lib/money";
import { formatCount } from "@/lib/format-count";
import { useSearchDrawer } from "@/components/fast-scroll-search";
import { usePostModal } from "@/components/post-modal-provider";
import { trackFeatured } from "@/components/featured/track";
import { FeedInteractiveSection, type CategoryCardItem } from "@/components/feed-interactive-section";
import type { HeroSlideData } from "@/components/featured/hero-slider";
import type { Storefront } from "@/lib/home-storefront";
import { getParentCategoryById } from "@/lib/categories";
import {
  BRAND_TINT,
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
  GridPostTile,
  LiveCount,
  LocationBar,
  QrButton,
  RotatingHint,
  SectionTitle,
  TabImage,
  useLocationPicker,
  useScrollState,
} from "@/components/home/shared";

export interface StorefrontHomeProps {
  /** Server-rendered header (side menu + logo), or the Aisle header data below. */
  header?: React.ReactNode;
  sideMenu?: React.ReactNode;
  greeting: string;
  credits: number;
  slides: HeroSlideData[];
  storefront: Storefront;
  categories: CategoryCardItem[];
  conciergeEnabled: boolean;
  /** "Ask xivago" entry, shown above the posts when the assistant is on. */
  concierge?: React.ReactNode;
}

/* Row of app shortcuts at the very top, each a real 3D image in a soft tile. */
const SHORTCUTS: { label: string; href: string; icon: FeatureIconName }[] = [
  { label: "Post", href: "/post", icon: FEATURE_ICON.post },
  { label: "Featured", href: "/featured", icon: FEATURE_ICON.featured },
  { label: "Spin", href: "/spin", icon: FEATURE_ICON.spin },
  { label: "Groups", href: "/communities", icon: FEATURE_ICON.groups },
  { label: "Reels", href: "/reels", icon: FEATURE_ICON.reels },
  { label: "Forum", href: "/forum", icon: FEATURE_ICON.ideas },
  { label: "Invite", href: "/invite", icon: FEATURE_ICON.invite },
];

/* Round quick-links row between the rails. */
const QUICK_LINKS: { label: string; href: string; icon: FeatureIconName }[] = [
  { label: "Credits", href: "/credits", icon: FEATURE_ICON.credits },
  { label: "My slots", href: "/my-slots", icon: FEATURE_ICON.slots },
  { label: "Chats", href: "/chats", icon: FEATURE_ICON.chats },
  { label: "Saved", href: "/bookmarks", icon: FEATURE_ICON.saved },
  { label: "Activity", href: "/activity", icon: FEATURE_ICON.bell },
  { label: "Spends", href: "/spends", icon: FEATURE_ICON.spends },
  { label: "Invoices", href: "/invoices", icon: FEATURE_ICON.history },
];

const AUTOPLAY_MS = 5200;

/**
 * "Bazaar" home: a marketplace storefront. Shortcut tiles, a full search bar
 * that pins on scroll, category tabs, and a peeking hero carousel whose colour
 * washes the top of the page and follows the active slide.
 */
export function BazaarHome(props: StorefrontHomeProps) {
  const { header, slides, storefront, categories, conciergeEnabled, concierge } = props;
  const rootRef = React.useRef<HTMLElement>(null);
  const search = useSearchDrawer(rootRef);
  const scroll = useScrollState(rootRef, 120);
  const postModal = usePostModal();

  const [category, setCategory] = React.useState<string | null>(null);
  const [slideIndex, setSlideIndex] = React.useState(0);

  // Slides for the selected category first, so the hero follows the tab.
  const orderedSlides = React.useMemo(() => {
    if (!category) return slides;
    return [...slides.filter((s) => s.nicheId === category), ...slides.filter((s) => s.nicheId !== category)];
  }, [slides, category]);

  const activeSlide = orderedSlides[slideIndex];
  const wash = category ? tintFor(category) : activeSlide ? slideTint(activeSlide) : BRAND_TINT;

  const totalOpen = Object.values(storefront.openByCategory).reduce((a, b) => a + b, 0);
  const topCategories = React.useMemo(
    () =>
      [...categories]
        .sort((a, b) => (storefront.openByCategory[b.id] ?? 0) - (storefront.openByCategory[a.id] ?? 0))
        .slice(0, 4),
    [categories, storefront.openByCategory],
  );
  const selectedParent = category ? getParentCategoryById(category) : undefined;

  const pickCategory = (id: string | null) => {
    void haptic("light");
    setCategory(id);
    setSlideIndex(0);
  };

  const scrollToPosts = () => document.getElementById("bazaar-posts")?.scrollIntoView({ behavior: "smooth" });

  return (
    <main ref={rootRef} className="relative min-h-dvh bg-[#0b0b0c] pb-8 text-white antialiased">
      {/* Page wash: the active slide's colour, fading into black. Colour change animates. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[820px] transition-[background-color] duration-[900ms] ease-[var(--ease-out-quint)]"
        style={{
          backgroundColor: alpha(wash, 0.34),
          maskImage: "linear-gradient(to bottom, black 0%, rgb(0 0 0 / 0.7) 28%, rgb(0 0 0 / 0.28) 62%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, rgb(0 0 0 / 0.7) 28%, rgb(0 0 0 / 0.28) 62%, transparent 100%)",
        }}
      />
      {/* A faint top light so the wash reads as evening light, not a flat fill */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-gradient-to-b from-white/[0.06] to-transparent"
      />

      {/* Header: menu + logo */}
      <header className="relative z-20 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">{header}</header>

      {/* Shortcut tiles */}
      <nav aria-label="Shortcuts" data-swipe-zone className="no-scrollbar relative z-10 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {SHORTCUTS.map((s, i) => (
          <Link
            key={s.href}
            href={s.href}
            onClick={(e) => {
              if (s.href === "/post") {
                e.preventDefault();
                postModal.openPostModal();
              }
            }}
            style={{ ["--i" as string]: Math.min(i, 6) }}
            className="press rise flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-[16px] bg-black/20 pb-2 pt-2.5 ring-1 ring-inset ring-white/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] backdrop-blur-md transition-colors hover:bg-black/30"
          >
            <FeatureIcon name={s.icon} className="h-9 w-9" />
            <span className="text-[12px] font-medium leading-4 text-white/85">{s.label}</span>
          </Link>
        ))}
      </nav>

      {/* Search: pins to the top on scroll and picks up the wash colour */}
      <div
        className={cn(
          "sticky top-0 z-40 px-4 pb-3 pt-3 transition-[background-color,box-shadow] duration-500 ease-[var(--ease-out-quint)]",
          scroll.past ? "pt-[max(env(safe-area-inset-top),0.75rem)] shadow-[0_1px_0_rgb(255_255_255/0.06),0_16px_32px_-20px_rgb(0_0_0/0.9)] backdrop-blur-2xl" : "",
        )}
        style={scroll.past ? { backgroundColor: `color-mix(in srgb, ${alpha(wash, 0.22)}, rgb(11 11 12 / 0.86))` } : undefined}
      >
        <div className="flex h-12 items-center gap-2 rounded-[12px] bg-[#f6f6f7] pl-4 pr-1.5 text-neutral-900 shadow-[0_1px_0_rgb(255_255_255/0.6)_inset,0_10px_24px_-12px_rgb(0_0_0/0.7)]">
          <button
            type="button"
            onClick={search.open}
            data-search-origin="header"
            aria-label="Search"
            className="flex min-w-0 flex-1 items-center gap-2.5 self-stretch text-left"
          >
            <Search className="h-[18px] w-[18px] shrink-0 text-neutral-500" strokeWidth={2} />
            <RotatingHint hints={SEARCH_HINTS} prefix="Search" className="text-[15px] text-neutral-500" />
          </button>
          <span className="h-5 w-px bg-neutral-300" />
          <QrButton className="h-9 w-9 rounded-[8px] text-neutral-600 hover:bg-neutral-200/70" iconClassName="h-[18px] w-[18px]" />
        </div>
      </div>

      <div className="relative z-10 px-4">
        <LocationBar tint={wash} />
      </div>

      {/* Category tabs: a real image over each label; the active one gets the underline */}
      <div data-swipe-zone className="no-scrollbar relative z-10 mt-4 flex gap-1 overflow-x-auto px-2">
        {[{ id: null as string | null, name: "For you" }, ...categories].map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id ?? "all"}
              type="button"
              onClick={() => pickCategory(c.id)}
              aria-pressed={active}
              className="relative flex w-[68px] shrink-0 flex-col items-center gap-1.5 pb-3 pt-1"
            >
              <TabImage active={active}>
                {c.id ? <CatIcon id={c.id} className="h-8 w-8" /> : <FeatureIcon name={FEATURE_ICON.trending} className="h-7 w-7" />}
              </TabImage>
              <span
                className={cn(
                  "max-w-full truncate text-[11px] leading-4 transition-colors",
                  active ? "font-semibold text-white" : "font-medium text-white/55",
                )}
              >
                {c.name}
              </span>
              {active && (
                <motion.span
                  layoutId="bazaar-tab-underline"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                  className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-white"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Hero carousel */}
      <section className="relative z-10 mt-2">
        <HeroCarousel key={category ?? "all"} slides={orderedSlides} onActive={setSlideIndex} />
      </section>

      {/* Inside the selected category: its sub categories */}
      {selectedParent && (
        <section className="relative z-10 mt-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <SectionTitle
            title={`Inside ${selectedParent.name}`}
            subtitle={<LiveCount value={formatCount(storefront.openByCategory[selectedParent.id] ?? 0)} label="open posts" />}
            href={`/niche/${selectedParent.id}`}
          />
          <div data-swipe-zone className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
            {selectedParent.subCategories.map((sub) => (
              <Link
                key={sub.id}
                href={`/niche/${selectedParent.id}/${sub.id}`}
                className="press flex h-9 shrink-0 items-center gap-2 rounded-[10px] bg-white/[0.06] px-3.5 text-[13px] font-medium text-white ring-1 ring-inset ring-white/[0.08] transition-colors hover:bg-white/[0.1]"
              >
                <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tintFor(selectedParent.id) }} />
                {sub.name}
                {storefront.openBySub[sub.id] ? (
                  <span className="tabular-nums text-white/45">{formatCount(storefront.openBySub[sub.id]!)}</span>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* "For you" rail: titled cards, each with a real picture */}
      <section className="relative z-10 mt-8">
        <div data-swipe-zone className="no-scrollbar flex snap-x snap-mandatory scroll-pl-4 gap-2 overflow-x-auto px-4 pb-1">
          <RailCard
            title={storefront.newToday > 0 ? "New today" : "Newest posts"}
            caption={storefront.newToday > 0 ? `${formatCount(storefront.newToday)} new posts` : "See the latest"}
            photo={storefront.fresh[0]?.image}
            icon={<FeatureIcon name={FEATURE_ICON.trending} className="h-[64%] w-[64%]" />}
            onClick={scrollToPosts}
          />
          {topCategories[0] && (
            <RailCard
              title={`Busiest: ${topCategories[0].name}`}
              caption={`${formatCount(storefront.openByCategory[topCategories[0].id] ?? 0)} open`}
              icon={<CatIcon id={topCategories[0].id} className="h-[64%] w-[64%]" />}
              tint={tintFor(topCategories[0].id)}
              href={`/niche/${topCategories[0].id}`}
            />
          )}
          <NearYouCard />
          <RailCard title="Get seen first" caption="Feature your post" icon={<FeatureIcon name={FEATURE_ICON.featured} className="h-[64%] w-[64%]" />} tint="#F5B83D" href="/featured" />
          <RailCard title="Your posts" caption="Replies & slots" icon={<FeatureIcon name={FEATURE_ICON.pkg} className="h-[64%] w-[64%]" />} tint="#8E7CF0" href="/my-demands" />
        </div>
      </section>

      {/* Round quick links */}
      <nav aria-label="Quick links" data-swipe-zone className="no-scrollbar relative z-10 mt-8 flex gap-3 overflow-x-auto px-4">
        {QUICK_LINKS.map((q) => (
          <Link key={q.href} href={q.href} className="press group flex w-[60px] shrink-0 flex-col items-center gap-2">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-[#161618] ring-1 ring-inset ring-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] transition-colors group-hover:bg-[#1f1f22]">
              <FeatureIcon name={q.icon} className="h-8 w-8" />
            </span>
            <span className="text-[12px] leading-4 text-white/65">{q.label}</span>
          </Link>
        ))}
      </nav>

      {/* Busiest categories: 2×2 tiles on a radial wash */}
      <section className="relative z-10 mt-8">
        <SectionTitle
          title="Busiest categories"
          subtitle={<LiveCount value={formatCount(totalOpen)} label="open across xivago" />}
          href="/categories"
        />
        <div className="mt-3 grid grid-cols-2 gap-3 px-4">
          {topCategories.map((c) => {
            const tint = tintFor(c.id);
            return (
              <Link key={c.id} href={`/niche/${c.id}`} className="press group block">
                <div
                  className="relative grid aspect-square place-items-center overflow-hidden rounded-[16px] ring-1 ring-inset ring-white/[0.08]"
                  style={{ background: `linear-gradient(180deg, ${alpha(tint, 0.3)}, ${alpha(tint, 0.08)})` }}
                >
                  {/* Floor shadow so the object stands on the tile instead of floating */}
                  <span aria-hidden className="absolute bottom-[14%] left-1/2 h-3 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/35 blur-md" />
                  <span className="relative h-[62%] w-[62%] transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:-translate-y-1">
                    <CatIcon id={c.id} className="h-full w-full" />
                  </span>
                </div>
                <p className="mt-2 text-[14px] font-medium leading-5 text-white">{c.name}</p>
                <p className="text-[12px] leading-4 text-white/50">
                  <LiveCount value={formatCount(storefront.openByCategory[c.id] ?? 0)} label="open" />
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Ask / post banner */}
      <section className="relative z-10 mt-8 px-4">
        <button
          type="button"
          onClick={() => {
            void haptic("light");
            if (conciergeEnabled) window.location.assign("/assistant");
            else postModal.openPostModal();
          }}
          className="press relative flex w-full items-center gap-4 overflow-hidden rounded-[20px] bg-[#F2A93B] p-5 text-left shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]"
        >
          {/* One-hue tone shift: lighter at the top, like a lit shop sign */}
          <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#F7BE55] to-[#E99A2C]" />
          <span className="relative min-w-0 flex-1">
            <span className="text-[13px] font-medium text-black/60">
              {conciergeEnabled ? "Ask xivago" : "Post a request"}
            </span>
            <span className="mt-1 block text-[22px] font-semibold leading-[26px] tracking-[-0.02em] text-[#1a1206]">
              Say what you need.
              <br />
              We find who fits.
            </span>
            <span className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#1a1206] px-3.5 text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]">
              {conciergeEnabled ? "Start a chat" : "Post in 30 seconds"} <ArrowRight className="h-4 w-4" strokeWidth={2} />
            </span>
          </span>
          <FeatureIcon name={FEATURE_ICON.ideas} className="relative h-24 w-24 drop-shadow-[0_12px_14px_rgb(90_50_0/0.35)]" />
        </button>
      </section>

      {/* Earn credits */}
      <section className="relative z-10 mt-8">
        <SectionTitle title="Earn credits on every step" href="/credits" />
        <div className="mt-3 grid grid-cols-3 gap-2 px-4">
          {[
            { big: "300", unit: "per invite", href: "/invite", icon: FEATURE_ICON.invite },
            { big: "500", unit: "daily spin, at most", href: "/spin", icon: FEATURE_ICON.spin },
            { big: `${formatCount(props.credits)}`, unit: "your balance", href: "/credits", icon: FEATURE_ICON.credits },
          ].map((e) => (
            <Link
              key={e.href}
              href={e.href}
              className="press relative flex flex-col overflow-hidden rounded-[16px] bg-[#161618] p-3 ring-1 ring-inset ring-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] transition-colors hover:bg-[#1c1c1f]"
            >
              <p className="text-[24px] font-semibold leading-7 tabular-nums tracking-[-0.02em] text-white">{e.big}</p>
              <p className="mt-0.5 text-[12px] leading-4 text-white/50">{e.unit}</p>
              <FeatureIcon name={e.icon} className="ml-auto mt-3 h-12 w-12" />
            </Link>
          ))}
        </div>
      </section>

      {/* Fresh posts with photos: 2×2 grid */}
      {storefront.fresh.length >= 2 && (
        <section className="relative z-10 mt-8">
          <SectionTitle title="Fresh with photos" subtitle="Newest open posts" />
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 px-4">
            {storefront.fresh.slice(0, 4).map((p) => (
              <GridPostTile key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}

      {concierge && <div className="relative z-10 mt-8 px-4">{concierge}</div>}

      {/* Posts */}
      <div id="bazaar-posts" className="relative z-10 mt-8 scroll-mt-20">
        <FeedInteractiveSection
          categoryCards={categories}
          showCategoryShelf={false}
          category={category}
          onCategoryChange={setCategory}
          postsTitle={selectedParent ? `${selectedParent.name} posts` : "Latest posts"}
        />
      </div>

      {search.drawer}
    </main>
  );
}

function slideTint(s: HeroSlideData) {
  return s.kind === "promo" ? "#F5B83D" : tintFor(s.nicheId);
}

/* ───────────────────────── Hero carousel ───────────────────────── */

function HeroCarousel({ slides, onActive }: { slides: HeroSlideData[]; onActive: (i: number) => void }) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [tick, setTick] = React.useState(0);
  const holdRef = React.useRef(false);
  const reduce = useReducedMotion();

  // Reduced motion: no autoplay, and the control says so.
  React.useEffect(() => {
    if (reduce) setPlaying(false);
  }, [reduce]);

  const step = React.useCallback(() => {
    const el = trackRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + 12 : 1;
  }, []);

  const goTo = React.useCallback(
    (i: number) => trackRef.current?.scrollTo({ left: i * step(), behavior: "smooth" }),
    [step],
  );

  React.useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => {
      const i = Math.max(0, Math.min(slides.length - 1, Math.round(el.scrollLeft / step())));
      setActive(i);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [slides.length, step]);

  React.useEffect(() => onActive(active), [active, onActive]);

  React.useEffect(() => {
    const s = slides[active];
    if (s?.kind === "sponsored") trackFeatured(s.placementId, "impression");
  }, [active, slides]);

  React.useEffect(() => {
    if (!playing || slides.length < 2 || reduce) return;
    const t = setTimeout(() => {
      const el = trackRef.current;
      const hidden = !el || el.getClientRects().length === 0;
      if (holdRef.current || hidden || document.querySelector("[data-vaul-drawer],[data-app-sheet]")) {
        setTick((t) => t + 1); // held or hidden: wait another round
        return;
      }
      goTo((active + 1) % slides.length);
    }, AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [active, playing, tick, slides.length, goTo, reduce]);

  if (!slides.length) return null;

  return (
    <div
      className="relative"
      onPointerDown={() => (holdRef.current = true)}
      onPointerUp={() => (holdRef.current = false)}
      onPointerCancel={() => (holdRef.current = false)}
      onPointerLeave={() => (holdRef.current = false)}
    >
      <div
        ref={trackRef}
        data-swipe-zone
        className="no-scrollbar flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4"
      >
        {slides.map((s, i) => (
          <HeroCard key={`${s.kind}-${s.placementId ?? s.demand?.id ?? i}`} slide={s} active={i === active} />
        ))}
      </div>

      {slides.length > 1 && (
        <div className="pointer-events-none absolute bottom-3 left-7 right-7 flex items-center justify-between">
          <button
            type="button"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            onClick={() => {
              void haptic("light");
              setPlaying((p) => !p);
            }}
            className="pointer-events-auto relative grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white ring-1 ring-inset ring-white/15 backdrop-blur-md transition-transform active:scale-[0.94]"
          >
            {/* Progress ring for the current slide */}
            {/* Same markup on server and client; reduced motion hides it with CSS */}
            {playing && (
              <svg className="absolute inset-0 -rotate-90 motion-reduce:hidden" viewBox="0 0 36 36" aria-hidden>
                <circle
                  key={`${active}-${tick}`}
                  cx="18"
                  cy="18"
                  r="16.5"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  className="[animation:bazaar-ring_var(--d)_linear_forwards]"
                  style={{ ["--d" as string]: `${AUTOPLAY_MS}ms` }}
                />
              </svg>
            )}
            {playing ? <Pause className="h-3 w-3 fill-white" strokeWidth={0} /> : <Play className="ml-0.5 h-3 w-3 fill-white" strokeWidth={0} />}
          </button>
          {/* Segment dots: the current one stretches */}
          <span className="flex h-9 items-center gap-1 rounded-full bg-black/45 px-3 ring-1 ring-inset ring-white/10 backdrop-blur-md" aria-label={`Slide ${active + 1} of ${slides.length}`}>
            {slides.slice(0, 8).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 rounded-full transition-[width,background-color] duration-300 ease-[var(--ease-out-quint)]",
                  i === Math.min(active, 7) ? "w-4 bg-white" : "w-1.5 bg-white/35",
                )}
              />
            ))}
          </span>
        </div>
      )}
      <style>{`@keyframes bazaar-ring { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }`}</style>
    </div>
  );
}

function HeroCard({ slide, active }: { slide: HeroSlideData; active: boolean }) {
  const base =
    "relative flex aspect-[4/5] w-[calc(100%-48px)] shrink-0 snap-start flex-col overflow-hidden rounded-[24px] ring-1 ring-inset ring-white/10 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.8)] transition-[transform,opacity] duration-500 ease-[var(--ease-out-quint)]";
  const state = active ? "scale-100 opacity-100" : "scale-[0.96] opacity-60";

  if (slide.kind === "promo") {
    return (
      <Link
        href="/featured"
        className={cn(base, state, "bg-gradient-to-b from-[#F7C14E] to-[#E39A2F] p-6 text-[#1a1206]")}
      >
        <span className="w-fit rounded-[6px] bg-black/10 px-2 py-1 text-[12px] font-medium leading-4">Featured</span>
        <h3 className="mt-4 text-[32px] font-semibold leading-[34px] tracking-[-0.03em]">
          Be the first
          <br />
          thing they see
        </h3>
        <p className="mt-3 max-w-[240px] text-[14px] leading-5 text-black/65">
          Your request at the top of its category for five days.
        </p>
        <FeatureIcon
          name={FEATURE_ICON.featured}
          className="absolute -bottom-2 right-2 aspect-square h-[52%] w-auto drop-shadow-[0_18px_24px_rgb(90_50_0/0.4)]"
        />
        <span className="relative mt-auto inline-flex h-11 w-fit items-center gap-1.5 rounded-[12px] bg-[#1a1206] px-4 text-[14px] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]">
          Get featured <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </span>
      </Link>
    );
  }

  const d = slide.demand!;
  const cover = d.mediaUrls[0];
  const tint = tintFor(slide.nicheId);
  const budget = formatBudgetRange(d.budgetMin, d.budgetMax);
  const onClick = () => slide.kind === "sponsored" && trackFeatured(slide.placementId, "click");

  return (
    <Link href={`/demands/${d.id}`} onClick={onClick} className={cn(base, state, "group")} style={{ backgroundColor: alpha(tint, 0.3) }}>
      {cover ? (
        <FadeImg src={cover} className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] ease-[var(--ease-out-quint)] group-hover:scale-[1.03]" />
      ) : (
        <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${alpha(tint, 0.2)}, ${alpha(tint, 0.55)})` }}>
          {/* Floor shadow under the object */}
          <span aria-hidden className="absolute bottom-[12%] left-1/2 h-6 w-[44%] -translate-x-1/2 rounded-[50%] bg-black/40 blur-xl" />
          <span className="absolute bottom-[16%] left-1/2 aspect-square h-[46%] -translate-x-1/2">
            {slide.nicheId ? (
              <CatIcon id={slide.nicheId} className="h-full w-full" />
            ) : (
              <FeatureIcon name={FEATURE_ICON.trending} className="h-full w-full" />
            )}
          </span>
        </div>
      )}
      {/* Text sits on top, over a top-down shade, like a printed poster */}
      <div className="absolute inset-x-0 top-0 h-[64%] bg-gradient-to-b from-black/80 via-black/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/50 to-transparent" />

      <div className="relative p-6">
        <p className="flex items-center gap-2 text-[12px] font-medium leading-4 text-white/70">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tint }} />
          <span className="truncate">
            {slide.kind === "sponsored" ? "Paid placement · " : ""}
            {slide.nicheName}
            {d.subCategoryName ? ` · ${d.subCategoryName}` : ""}
          </span>
        </p>
        <h3 className="mt-2 line-clamp-3 text-[26px] font-semibold leading-[30px] tracking-[-0.025em] text-white [text-wrap:balance]">
          {d.summary}
        </h3>
        {(budget || d.author.location) && (
          <p className="mt-3 flex items-center gap-3 text-[13px] leading-5 text-white/70">
            {budget && <span className="font-semibold tabular-nums text-white">{budget}</span>}
            {d.author.location && (
              <span className="flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span className="truncate">{d.author.location.split(",")[0]}</span>
              </span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}

/* ───────────────────────── Rail cards ───────────────────────── */

function RailCard({
  title,
  caption,
  photo,
  icon,
  tint,
  href,
  onClick,
}: {
  title: string;
  caption: string;
  /** Photo that fills the frame; without one the icon sits on a tint. */
  photo?: string;
  icon: React.ReactNode;
  tint?: string;
  href?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <p className="line-clamp-2 min-h-10 px-1 pt-1 text-[14px] font-medium leading-5 tracking-[-0.01em] text-white">{title}</p>
      <div
        className="relative mt-2 grid aspect-square place-items-center overflow-hidden rounded-[8px]"
        style={{ background: photo ? alpha(tint ?? BRAND_TINT, 0.1) : `linear-gradient(180deg, ${alpha(tint ?? BRAND_TINT, 0.26)}, ${alpha(tint ?? BRAND_TINT, 0.08)})` }}
      >
        {photo ? <FadeImg src={photo} className="absolute inset-0 h-full w-full object-cover" /> : icon}
      </div>
      <p className="mt-2 flex items-center justify-between gap-1 px-1 text-[12px] leading-4 text-white/55">
        <span className="truncate tabular-nums">{caption}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-white/40" strokeWidth={2} />
      </p>
    </>
  );
  const cls =
    "press block w-[148px] shrink-0 snap-start rounded-[16px] bg-[#161618]/90 p-2 pb-2.5 text-left ring-1 ring-inset ring-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] backdrop-blur-md transition-colors hover:bg-[#1c1c1f]";
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** Uses the saved city's photo when we have one. */
function NearYouCard() {
  const loc = useLocationPicker();
  const savedName = loc.saved?.name?.toLowerCase() ?? "";
  const city = CITY_SPOTLIGHT.find((c) => savedName.includes(c.name.toLowerCase()) || savedName.includes(c.slug));
  return (
    <>
      <RailCard
        title={loc.saved ? `Near ${loc.name}` : "Set your area"}
        caption={loc.saved ? "Within 25 km" : "Pick a city"}
        photo={city ? `/cities/${city.slug}.jpg` : undefined}
        icon={<FeatureIcon name={FEATURE_ICON.near} className="h-[64%] w-[64%]" />}
        tint="#2DB4E3"
        href={loc.saved ? "/?local=true" : undefined}
        onClick={loc.saved ? undefined : loc.open}
      />
      {loc.picker}
    </>
  );
}
