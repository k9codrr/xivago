"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bookmark, ChevronDown, ChevronRight, Heart, MapPin, Tag, Ticket } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { formatBudgetRange } from "@/lib/money";
import { formatCount } from "@/lib/format-count";
import { timeAgo } from "@/lib/time";
import { getParentCategoryById } from "@/lib/categories";
import { usePostModal } from "@/components/post-modal-provider";
import { trackFeatured } from "@/components/featured/track";
import { FeedInteractiveSection } from "@/components/feed-interactive-section";
import { PromoSlot, usePromos } from "@/components/promos/promo-slot";
import { PromoCard, trackPromo } from "@/components/promos/promo-card";
import type { HeroSlideData } from "@/components/featured/hero-slider";
import type { StorefrontPost } from "@/lib/home-storefront";
import type { MyActivity, PersonalPost, PostVisitor } from "@/lib/home-personal";
import type { StorefrontHomeProps } from "@/components/home/bazaar-home";
import { CATEGORY_SECTIONS, FEATURE_ICON, type FeatureIconName, alpha, tintFor } from "@/components/home/home-theme";
import { BackToTopPill, CatIcon, FadeImg, FeatureIcon, useAutoRotate, useLocationPicker, useScrollState } from "@/components/home/shared";
import { duskPoster, duskSans } from "@/components/home/dusk-fonts";
import { CinemaProvider, cinemaClick, useCinema, type CinemaItem } from "@/components/cinema/cinema-drawer";

/*
 * "Dusk" home: a night-out guide look. Deep violet header that fades into a
 * charcoal page, dark tiles with 3D icons, a centred spotlight carousel, chip
 * filtered rails with a violet offer strip on every card, and full-width
 * "Explore all" buttons. Always drawn dark, whatever the app theme.
 */

const VIOLET = "#5B45E8"; // offer strips, active accents
const PAGE = "#111111"; // page below the header
const CARD = "#232129"; // card surface

/* Main tiles: six squares, then two wide ones. */
const TILES: { id: string; title: string; sub: string }[] = [
  { id: "14", title: "Legal", sub: "Talk to a lawyer" },
  { id: "13", title: "Health", sub: "See a doctor" },
  { id: "15", title: "Finance", sub: "Tax, loans & CA" },
  { id: "16", title: "Property", sub: "Rent or buy" },
  { id: "20", title: "Career", sub: "Coaches & jobs" },
  { id: "25", title: "Tech", sub: "Hire builders" },
];
const WIDE_TILES: { id: string; title: string; sub: string }[] = [
  { id: "24", title: "Travel", sub: "Plan your trip" },
  { id: "29", title: "Beauty", sub: "Book appointment" },
];

const SECTION_COPY: Record<string, string> = {
  "Expert help": "Lawyers, CAs and advisors who answer your post",
  "Life & home": "Doctors, pet care, family help and more",
  "Work & growth": "Coaches, tutors and builders near you",
};

/* Promo banner slides, poster style. */
const PROMOS: { big: string; pills: string[]; line: string; sub: string; cta: string; href: string }[] = [
  { big: "POST ONCE", pills: ["GET", "OFFERS"], line: "Providers come to you", sub: "you pick who to talk to", cta: "Post now", href: "/post" },
  { big: "SPIN DAILY", pills: ["WIN", "CREDITS"], line: "Up to 500 credits", sub: "one free spin every day", cta: "Spin now", href: "/spin" },
  { big: "BRING", pills: ["YOUR", "CREW"], line: "300 credits each", sub: "for every friend who joins", cta: "Invite", href: "/invite" },
];

/* "Welcome offers": coloured cards with a 3D icon. */
const OFFERS: { big: string; small: string; href: string; icon: FeatureIconName; from: string; to: string }[] = [
  { big: "300 credits", small: "for each friend you invite", href: "/invite", icon: FEATURE_ICON.invite, from: "#7A2E36", to: "#4E1D24" },
  { big: "Free spin", small: "daily, win up to 500", href: "/spin", icon: FEATURE_ICON.spin, from: "#22663F", to: "#173F29" },
  { big: "Top spot", small: "feature your post first", href: "/featured", icon: FEATURE_ICON.featured, from: "#2C4C8F", to: "#1B2F5C" },
];

export function DuskHome(props: StorefrontHomeProps) {
  const { header, slides, storefront, categories, personal } = props;
  const rootRef = React.useRef<HTMLElement>(null);
  const postsRef = React.useRef<HTMLDivElement>(null);
  const scroll = useScrollState(rootRef, 40);
  const loc = useLocationPicker();

  const spotlight = React.useMemo(() => slides.filter((s) => s.demand).slice(0, 8), [slides]);
  const adminOffers = usePromos("dusk_offers");
  const totalOpen = Object.values(storefront.openByCategory).reduce((a, b) => a + b, 0);
  const [area, ...rest] = (loc.saved?.name ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const region = loc.saved?.secondary || rest[0];

  const scrollToPosts = () => postsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <SavedProvider initial={personal?.savedIds}>
    <DuskCinema>
    <main
      ref={rootRef}
      // `dark` keeps every nested `light:` style off: this design is dark only.
      className={cn(duskSans.variable, duskPoster.variable, "dark relative min-h-dvh pb-28 text-white antialiased [font-family:var(--font-dusk)]")}
      style={{ backgroundColor: PAGE }}
    >
      {/* Violet header wash, fading into the charcoal page */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px]"
        style={{
          background: `radial-gradient(120% 55% at 50% 58%, #6A3FE0 0%, transparent 70%), linear-gradient(180deg, #2A1470 0%, #3B1D96 30%, #4B27B8 58%, ${PAGE} 100%)`,
        }}
      />

      {/* Shared top bar (same as the feed): avatar · logo · wallet · search, which docks under the notch on scroll */}
      <header className="relative z-40 px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        {header}
        <button type="button" onClick={loc.open} className="press mt-3 flex min-w-0 max-w-full items-center gap-2.5 text-left">
          <MapPin className="h-6 w-6 shrink-0 fill-white text-white [&>circle]:fill-[#3B1D96]" strokeWidth={1.5} />
          <span className="min-w-0">
            <span className="flex items-center gap-0.5 text-[16px] font-semibold leading-5">
              <span className="truncate">{area || "Set your location"}</span>
              <ChevronDown className="h-4 w-4 shrink-0" strokeWidth={2.25} />
            </span>
            {region && <span className="block truncate text-[13px] leading-4 text-white/75">{region}</span>}
          </span>
        </button>
      </header>
      {loc.picker}
      <BackToTopPill show={scroll.up && scroll.y > 1400} top="calc(max(env(safe-area-inset-top),0.75rem) + 64px)" />

      <PromoSlot placement="home_top" className="relative z-10 mt-4" />

      <PromoBanner />

      {/* Category tiles */}
      <section className="relative z-10 pt-8 px-4">
        <div className="grid grid-cols-3 gap-x-3 gap-y-7">
          {TILES.map((t) => (
            <Link
              key={t.id}
              href={`/niche/${t.id}`}
              className="press relative flex flex-col items-center rounded-[12px] px-1.5 pb-3 pt-[46px] text-center ring-1 ring-inset ring-white/[0.07]"
              style={{ backgroundColor: alpha("#FFFFFF", 0.92) }}
            >
              <span className="absolute -top-5 left-1/2 h-[58px] w-[58px] -translate-x-1/2">
                <CatIcon id={t.id} className="h-full w-full drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)]" />
              </span>
              <span className="text-[14px] font-semibold leading-5 text-[#222222]">{t.title}</span>
              <span className="mt-0.5 truncate text-[12px] leading-4 text-[#222222]">{t.sub}</span>
            </Link>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-3">
          {WIDE_TILES.map((t) => (
            <Link
              key={t.id}
              href={`/niche/${t.id}`}
              className="press relative flex h-[68px] items-center overflow-hidden rounded-[12px] pl-3.5 ring-1 ring-inset ring-white/[0.07]"
              style={{ backgroundColor: alpha("#FFFFFF", 0.92) }}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold leading-5 text-[#222]">{t.title}</span>
                <span className="mt-0.5 block truncate text-[12px] leading-4 text-[#222]">{t.sub}</span>
              </span>
              <CatIcon id={t.id} className="-mr-1 h-[58px] w-[58px] shrink-0 drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)]" />
            </Link>
          ))}
        </div>
        <Link
          href="/categories"
          className="press mx-auto mt-3 flex w-fit items-center gap-0.5 rounded-full px-3 py-1 text-[13px] font-medium text-white/75"
        >
          All {categories.length} categories · {formatCount(totalOpen)} open posts
          <ChevronRight className="h-4 w-4" strokeWidth={2} />
        </Link>
      </section>

      {/* In the spotlight */}
      {spotlight.length > 0 && <Spotlight slides={spotlight} />}

      {/* Admin ad slides (Banners & ads → "Dusk home: ad slides") */}
      <PromoSlot placement="dusk_ads" className="relative z-10 mt-10 text-white" />

      {/* Welcome offers */}
      <section className="relative z-10 mt-10">
        <div className="flex items-start justify-between px-4">
          <div>
            <h2 className="text-[24px] font-bold leading-7 tracking-[-0.02em]">Welcome offers</h2>
            <p className="mt-0.5 text-[15px] leading-5 text-white/70">Exclusively for you</p>
          </div>
          <span aria-hidden className="grid h-11 w-11 -rotate-12 place-items-center rounded-[12px] bg-[#2A4A2F] text-[22px] font-black text-[#7CF29A] shadow-[0_0_24px_-6px_rgb(124_242_154/0.6)]">
            %
          </span>
        </div>
        <div data-swipe-zone className="no-scrollbar mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
          {/* Admin offers (Banners & ads → "Dusk home: welcome offers") replace the built-in cards. */}
          {adminOffers.promos.map((o) => (
            <PromoCard
              key={o.id}
              promo={o}
              onDismiss={() => adminOffers.dismiss(o.id)}
              className="w-[260px] shrink-0 snap-start"
            />
          ))}
          {!adminOffers.loaded && <span aria-hidden className="h-[76px] w-px shrink-0" />}
          {adminOffers.loaded && adminOffers.promos.length === 0 && OFFERS.map((o) => (
            <Link
              key={o.href}
              href={o.href}
              className="press flex h-[76px] w-[208px] shrink-0 snap-start items-center gap-2.5 rounded-[16px] px-3 ring-1 ring-inset ring-white/[0.1]"
              style={{ background: `linear-gradient(180deg, ${o.from}, ${o.to})` }}
            >
              <FeatureIcon name={o.icon} className="h-12 w-12" />
              <span className="min-w-0">
                <span className="block text-[18px] font-semibold leading-6">{o.big}</span>
                <span className="block truncate text-[12px] leading-4 text-white/80">{o.small}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* The user's own: saved posts, their spots and interests, people on their posts */}
      {personal && personal.saved.length > 0 && (
        <section className="relative z-10 mt-10">
          <div className="px-4">
            <SectionHeading title="Recently saved" subtitle="Posts you saved" href="/bookmarks" />
          </div>
          <Rail>
            {personal.saved.map((p, i) => (
              <MiniPoster
                key={p.id}
                post={p}
                strip={budgetText(p)}
                meta={`Saved ${timeAgo(p.savedAt)}`}
                items={personal.saved.map(personalItem)}
                index={i}
              />
            ))}
          </Rail>
          <ExploreAll label="See all saved" href="/bookmarks" />
        </section>
      )}

      {personal && personal.activity.length > 0 && (
        <section className="relative z-10 mt-10">
          <div className="px-4">
            <SectionHeading title="Your spots & interests" subtitle="Posts you bought a spot on or showed interest in" />
          </div>
          <Rail>
            {personal.activity.map((a, i) => (
              <MiniPoster
                key={`${a.kind}-${a.post.id}-${a.slot ?? ""}`}
                items={personal.activity.map((x) => personalItem(x.post))}
                index={i}
                post={a.post}
                strip={activityText(a)}
                stripIcon={a.kind === "spot" ? "ticket" : "heart"}
                meta={`${a.kind === "spot" ? "Bought" : "Interested"} ${timeAgo(a.at)}`}
              />
            ))}
          </Rail>
          <ExploreAll label="See all your responses" href="/explore/buy" />
        </section>
      )}

      {personal && personal.visitors.length > 0 && <VisitorsShelf visitors={personal.visitors} />}

      {/* Fresh posts: poster cards */}
      {storefront.fresh.length > 0 && (
        <FreshShelf posts={storefront.fresh} onExploreAll={scrollToPosts} />
      )}

      {/* One shelf per category group, with chips */}
      {/* {CATEGORY_SECTIONS.map((s) => (
        <CategoryShelf
          key={s.title}
          title={s.title}
          subtitle={SECTION_COPY[s.title] ?? ""}
          cats={s.ids.flatMap((id) => {
            const c = categories.find((x) => x.id === id);
            return c ? [{ id, label: c.name }] : [];
          })}
          storefront={storefront}
        />
      ))} */}

      <PromoSlot placement="home_bottom" className="relative z-10 mt-8" />

      {/* All posts */}
      <div ref={postsRef} className="relative z-10 mt-10 scroll-mt-20">
        <FeedInteractiveSection categoryCards={categories} showCategoryShelf={false} postsTitle="All posts" />
      </div>

      <DuskSignOff />

    </main>
    </DuskCinema>
    </SavedProvider>
  );
}

/* ───────────────────────── Promo banner ───────────────────────── */

function BulbRow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("h-[10px] w-full bg-[length:22px_10px] bg-repeat-x", className)}
      style={{ backgroundImage: "radial-gradient(circle at 50% 70%, #CBBEFF 0 2.5px, rgb(160 140 255 / 0.35) 3px, transparent 5px)" }}
    />
  );
}

type Marquee = (typeof PROMOS)[number] & { id?: string; newTab?: boolean };

function PromoBanner() {
  const reduce = useReducedMotion();
  const postModal = usePostModal();
  // Admin slides (Banners & ads → "Dusk home: marquee slides") replace the built-in ones.
  const admin = usePromos("dusk_marquee");
  const items = React.useMemo<Marquee[]>(
    () =>
      admin.promos.length
        ? admin.promos.map((a) => ({
            id: a.id,
            big: a.title,
            pills: a.highlights,
            line: a.subtitle ?? "",
            sub: a.badge ?? "",
            cta: a.ctaText ?? "",
            href: a.ctaHref ?? "",
            newTab: a.newTab,
          }))
        : PROMOS,
    [admin.promos],
  );
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 4500);
    return () => clearInterval(t);
  }, [items.length]);
  const p = items[i % items.length]!;
  React.useEffect(() => {
    if (admin.loaded && p.id) trackPromo(p.id, "impression");
  }, [admin.loaded, p.id]);
  const external = !!p.href && (!p.href.startsWith("/") || p.newTab);

  return (
    <section className="relative z-10 mt-1 overflow-hidden px-4 pb-1 pt-2 text-center">
      <BulbRow />
      <div className="relative h-[136px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${p.id ?? "built-in"}-${i}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center"
          >
            <p
              className="text-[58px] leading-[0.95] tracking-[0.01em] text-white [font-family:var(--font-dusk-poster)] [text-shadow:0_3px_0_#2A1470,0_6px_18px_rgb(0_0_0/0.35)]"
            >
              {p.big}
            </p>
            <p className="mt-1.5 flex gap-1.5">
              {p.pills.map((w) => (
                <span
                  key={w}
                  className="rounded-[10px] border-2 border-white bg-[#3B1D96] px-2.5 pb-0.5 pt-1 text-[26px] leading-[1] text-white [font-family:var(--font-dusk-poster)]"
                >
                  {w}
                </span>
              ))}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
      <BulbRow className="rotate-180" />
      {p.line && <p className="mt-3 text-[13px] font-semibold uppercase tracking-[0.02em] text-white/90">{p.line}</p>}
      {p.sub && <p className="text-[12px] italic text-white/70">{p.sub}</p>}
      {p.cta && p.href && (
        <Link
          href={p.href}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          onClick={(e) => {
            if (p.id) trackPromo(p.id, "click");
            if (p.href === "/post") {
              e.preventDefault();
              postModal.openPostModal();
            }
          }}
          className="press mt-3 inline-flex h-8 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-semibold text-[#17161B] shadow-[0_6px_16px_-6px_rgb(0_0_0/0.6)]"
        >
          {p.cta} <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
        </Link>
      )}
    </section>
  );
}

/* ───────────────────────── Spotlight carousel ───────────────────────── */

const SPOT_W = 236;
const SPOT_GAP = 14;

function Spotlight({ slides }: { slides: HeroSlideData[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  useAutoRotate(ref, slides.length);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / (SPOT_W + SPOT_GAP));
    setActive(Math.max(0, Math.min(slides.length - 1, idx)));
  };

  // Count an impression when a paid slide becomes the centred one.
  React.useEffect(() => {
    const s = slides[active];
    if (s?.kind === "sponsored") trackFeatured(s.placementId, "impression");
  }, [active, slides]);

  const current = slides[active]!;
  const d = current.demand!;
  const items = React.useMemo<CinemaItem[]>(
    () =>
      slides.map((s) => ({
        id: s.demand!.id,
        preview: {
          summary: s.demand!.summary,
          image: s.demand!.mediaUrls[0] ?? null,
          title: s.demand!.subCategoryName ?? s.nicheName,
          categoryId: s.nicheId,
        },
      })),
    [slides],
  );

  return (
    <section className="relative z-10 mt-10">
      <h2 className="px-4 text-[22px] font-semibold leading-7 tracking-[-0.015em]">In the spotlight</h2>
      <div
        ref={ref}
        onScroll={onScroll}
        data-swipe-zone
        className="no-scrollbar mt-4 flex snap-x snap-mandatory overflow-x-auto py-2"
        style={{ gap: SPOT_GAP, paddingInline: `calc(50% - ${SPOT_W / 2}px)` }}
      >
        {slides.map((s, idx) => (
          <SpotCard key={`${s.placementId ?? s.demand!.id}-${idx}`} slide={s} active={idx === active} items={items} index={idx} />
        ))}
      </div>
      <div className="mx-auto mt-3 max-w-[300px] px-4 text-center">
        <p className="line-clamp-1 text-[17px] font-semibold leading-6">{d.subCategoryName ?? current.nicheName}</p>
        <p className="mt-1 line-clamp-2 text-[14px] leading-5 text-white/75">{d.summary}</p>
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {slides.map((_, idx) => (
            <span
              key={idx}
              className={cn("h-1.5 rounded-full transition-all duration-300", idx === active ? "w-4 bg-white" : "w-1.5 bg-white/30")}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function SpotCard({ slide, active, items, index }: { slide: HeroSlideData; active: boolean; items: CinemaItem[]; index: number }) {
  const cinema = useCinema();
  const d = slide.demand!;
  const cover = d.mediaUrls[0];
  const tint = tintFor(slide.nicheId);
  const budget = formatBudgetRange(d.budgetMin, d.budgetMax);
  return (
    <Link
      href={`/demands/${d.id}`}
      data-cinema-id={d.id}
      onClick={cinemaClick(cinema, items, index, () => slide.kind === "sponsored" && trackFeatured(slide.placementId, "click"))}
      className={cn(
        "press relative flex aspect-[3/4] shrink-0 snap-center flex-col overflow-hidden rounded-[18px] ring-1 ring-inset ring-white/10 transition-[transform,opacity] duration-300 ease-[var(--ease-out-quint)]",
        active ? "scale-100 opacity-100" : "scale-[0.9] opacity-55",
      )}
      style={{ width: SPOT_W, background: `linear-gradient(180deg, ${alpha(tint, 0.35)}, ${alpha(tint, 0.1)})` }}
    >
      {cover ? (
        <Photo src={cover} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-x-0 top-1/2 mx-auto aspect-square w-[64%] -translate-y-1/2">
          <CatIcon id={slide.nicheId} className="h-full w-full" />
        </span>
      )}
      <span className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/50 to-transparent" />
      <span className="relative m-2.5 w-fit rounded-[8px] bg-black/45 px-2 py-1 text-[12px] font-medium backdrop-blur-md">
        {slide.kind === "sponsored" ? "Paid placement" : "Top pick"} · {slide.nicheName}
      </span>
      <SaveIcon demandId={d.id} className="absolute right-2.5 top-2.5" />
      {budget && (
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium" style={{ backgroundColor: alpha(VIOLET, 0.92) }}>
          <Tag className="h-3.5 w-3.5 fill-white/30" strokeWidth={2} />
          Budget {budget}
        </span>
      )}
    </Link>
  );
}

/* ───────────────────────── Shelves ───────────────────────── */

function SectionHeading({ title, subtitle, href }: { title: string; subtitle?: string; href?: string }) {
  const head = (
    <span className="flex items-center gap-1 text-[22px] font-semibold leading-7 tracking-[-0.015em]">
      {title}
      {href && <ChevronRight className="h-5 w-5" strokeWidth={2.25} />}
    </span>
  );
  return (
    <div>
      {href ? <Link href={href} className="press inline-block">{head}</Link> : head}
      {subtitle && <p className="mt-1 text-[14px] leading-5 text-white/70">{subtitle}</p>}
    </div>
  );
}

function Chips({ items, value, onChange }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div data-swipe-zone className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4">
      {items.map((c) => {
        const on = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (on) return;
              void haptic("selection");
              onChange(c.id);
            }}
            className={cn(
              "h-1! shrink-0 rounded-full border py-1! px-3.5 text-[14px] transition-colors",
              on ? "border-white/80 bg-white/[0.1] font-medium text-white" : "border-white/15 text-white/80 hover:border-white/30",
            )}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

function ExploreAll({ label, href, onClick }: { label: string; href?: string; onClick?: () => void }) {
  const cls =
    "press mx-4 mt-4 flex h-12 items-center justify-center gap-1 rounded-[12px] border border-white/10 text-[15px] font-medium text-white/95 transition-colors hover:bg-white/[0.04]";
  const body = (
    <>
      {label} <ChevronRight className="h-4 w-4" strokeWidth={2.25} />
    </>
  );
  if (href) {
    return (
      <Link href={href} className={cls} style={{ backgroundColor: CARD }}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(cls, "w-[calc(100%-2rem)]")} style={{ backgroundColor: CARD }}>
      {body}
    </button>
  );
}

/** Newest posts with photos, as tall poster cards, filtered by category chip. */
function FreshShelf({ posts, onExploreAll }: { posts: StorefrontPost[]; onExploreAll: () => void }) {
  const cats = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of posts) if (p.categoryId && p.categoryName && !seen.has(p.categoryId)) seen.set(p.categoryId, p.categoryName);
    return [{ id: "all", label: "All" }, ...[...seen].map(([id, label]) => ({ id, label }))];
  }, [posts]);
  const [chip, setChip] = React.useState("all");
  const shown = chip === "all" ? posts : posts.filter((p) => p.categoryId === chip);

  return (
    <section className="relative z-10 mt-10">
      <div className="px-4">
        <SectionHeading title="Near you" subtitle="Newest open posts" />
      </div>
      {cats.length > 2 && <Chips items={cats} value={chip} onChange={setChip} />}
      <div data-swipe-zone className="no-scrollbar mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
        {shown.slice(0, 12).map((p, i, list) => (
          <PosterCard key={p.id} post={p} items={list.map(storefrontItem)} index={i} />
        ))}
      </div>
      <ExploreAll label="Explore all posts" onClick={onExploreAll} />
    </section>
  );
}

function PosterCard({ post, items, index }: { post: StorefrontPost; items: CinemaItem[]; index: number }) {
  const cinema = useCinema();
  const budget = formatBudgetRange(post.budgetMin, post.budgetMax);
  const tint = tintFor(post.categoryId);
  return (
    <Link
      href={`/demands/${post.id}`}
      data-cinema-id={post.id}
      onClick={cinemaClick(cinema, items, index)}
      className="press block w-[156px] shrink-0 snap-start"
    >
      <div className="relative overflow-hidden rounded-[12px] ring-1 ring-inset ring-white/[0.08]">
        <div className="relative aspect-[3/4]" style={{ backgroundColor: alpha(tint, 0.15) }}>
          <Photo src={post.image} className="absolute inset-0 h-full w-full object-cover" />
          <SaveIcon demandId={post.id} className="absolute right-2 top-2" />
        </div>
        <span className="flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium" style={{ backgroundColor: VIOLET }}>
          <Tag className="h-3.5 w-3.5 shrink-0 fill-white/30" strokeWidth={2} />
          <span className="truncate">{budget ?? (post.postType === "PROMOTE" ? "Offer" : "Open budget")}</span>
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[15px] font-semibold leading-5">{post.summary}</p>
      <p className="mt-1 truncate text-[12px] leading-4 text-white/55">
        {post.subCategoryName ?? post.categoryName ?? (post.postType === "PROMOTE" ? "Offer" : "Request")}
      </p>
      <p className="truncate text-[12px] leading-4 text-[#9BE5A8]">
        {timeAgo(post.createdAt)}
        {post.locationName ? ` · ${post.locationName.split(",")[0]}` : ""}
      </p>
    </Link>
  );
}

function Rail({ children }: { children: React.ReactNode }) {
  return (
    <div data-swipe-zone className="no-scrollbar mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
      {children}
    </div>
  );
}

const storefrontItem = (p: StorefrontPost): CinemaItem => ({
  id: p.id,
  preview: { summary: p.summary, image: p.image, title: p.subCategoryName ?? p.categoryName, categoryId: p.categoryId },
});
const personalItem = (p: PersonalPost): CinemaItem => ({
  id: p.id,
  preview: { summary: p.summary, image: p.image, title: p.subCategoryName, categoryId: p.categoryId },
});

const budgetText = (p: PersonalPost) => formatBudgetRange(p.budgetMin, p.budgetMax) ?? "Open budget";
const activityText = (a: MyActivity) => (a.kind === "spot" ? `Spot ${a.slot ?? ""} bought`.replace("  ", " ") : "You're interested");

/** Poster card for the user's own rows: photo or category art, violet strip, meta. */
function MiniPoster({
  post,
  strip,
  stripIcon = "tag",
  meta,
  items,
  index,
}: {
  post: PersonalPost;
  strip: string;
  stripIcon?: "tag" | "ticket" | "heart";
  meta: string;
  items: CinemaItem[];
  index: number;
}) {
  const cinema = useCinema();
  const tint = tintFor(post.categoryId);
  const Icon = stripIcon === "ticket" ? Ticket : stripIcon === "heart" ? Heart : Tag;
  return (
    <Link
      href={`/demands/${post.id}`}
      data-cinema-id={post.id}
      onClick={cinemaClick(cinema, items, index)}
      className="press block w-[148px] shrink-0 snap-start"
    >
      <div className="relative overflow-hidden rounded-[12px] ring-1 ring-inset ring-white/[0.08]">
        <div
          className="relative grid aspect-[4/5] place-items-center"
          style={{ background: `radial-gradient(80% 90% at 50% 100%, ${alpha(tint, 0.4)}, ${alpha(tint, 0.08)})` }}
        >
          {post.categoryId && <CatIcon id={post.categoryId} className="h-[58%] w-[58%] drop-shadow-[0_10px_14px_rgb(0_0_0/0.45)]" />}
          {post.image && <Photo src={post.image} className="absolute inset-0 h-full w-full object-cover" />}
          <SaveIcon demandId={post.id} className="absolute right-2 top-2" />
          {!post.open && (
            <span className="absolute left-2 top-2 rounded-[6px] bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-white/85 backdrop-blur-md">
              Closed
            </span>
          )}
        </div>
        <span className="flex items-center gap-1.5 px-2 py-1.5 text-[12px] font-medium" style={{ backgroundColor: VIOLET }}>
          <Icon className="h-3.5 w-3.5 shrink-0 fill-white/30" strokeWidth={2} />
          <span className="truncate">{strip}</span>
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[14px] font-semibold leading-[18px]">{post.summary}</p>
      {post.subCategoryName && <p className="mt-1 truncate text-[12px] leading-4 text-white/55">{post.subCategoryName}</p>}
      <p className="truncate text-[12px] leading-4 text-[#9BE5A8]">{meta}</p>
    </Link>
  );
}

/** People who bought a spot on, or showed interest in, the user's posts. */
function VisitorsShelf({ visitors }: { visitors: PostVisitor[] }) {
  return (
    <section className="relative z-10 mt-10">
      <div className="px-4">
        <SectionHeading title="On your posts" subtitle="People who bought a spot or showed interest" />
      </div>
      <Rail>
        {visitors.map((v) => {
          const href = v.kind === "interest" && v.conversationId ? `/chats/${v.conversationId}` : `/demands/${v.post.id}`;
          return (
            <Link
              key={`${v.kind}-${v.user.id}-${v.post.id}-${v.slot ?? ""}`}
              href={href}
              className="press flex w-[232px] shrink-0 snap-start flex-col rounded-[14px] p-3 ring-1 ring-inset ring-white/[0.08]"
              style={{ backgroundColor: CARD }}
            >
              <span className="flex items-center gap-2.5">
                <span className="relative h-11 w-11 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={v.user.avatarUrl || "/icons/avatar-placeholder.svg"}
                    alt=""
                    className="h-11 w-11 rounded-full object-cover ring-2 ring-white/10"
                  />
                  <span
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full ring-2 ring-[#232129]",
                      v.kind === "spot" ? "bg-[#5B45E8]" : "bg-[#E5484D]",
                    )}
                  >
                    {v.kind === "spot" ? <Ticket className="h-2.5 w-2.5" strokeWidth={2.5} /> : <Heart className="h-2.5 w-2.5 fill-white" strokeWidth={2.5} />}
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold leading-5">{v.user.name}</span>
                  <span className="block truncate text-[12px] leading-4 text-white/60">
                    {v.kind === "spot" ? `Bought spot ${v.slot ?? ""}`.trim() : "Showed interest"} · {timeAgo(v.at)}
                  </span>
                </span>
              </span>
              <span className="mt-2.5 line-clamp-2 rounded-[10px] bg-white/[0.05] px-2.5 py-2 text-[12px] leading-4 text-white/75">
                {v.post.summary}
              </span>
            </Link>
          );
        })}
      </Rail>
    </section>
  );
}

/** A group of categories: chips pick the category, cards are its sub categories. */
function CategoryShelf({
  title,
  subtitle,
  cats,
  storefront,
}: {
  title: string;
  subtitle: string;
  /** Categories in this group, with the short names the Home tiles use. */
  cats: { id: string; label: string }[];
  storefront: StorefrontHomeProps["storefront"];
}) {
  const [chip, setChip] = React.useState(cats[0]?.id ?? "");
  const parent = getParentCategoryById(chip);
  const shortName = cats.find((c) => c.id === chip)?.label ?? parent?.name;

  const subs = React.useMemo(
    () =>
      parent
        ? [...parent.subCategories].sort((a, b) => (storefront.openBySub[b.id] ?? 0) - (storefront.openBySub[a.id] ?? 0)).slice(0, 10)
        : [],
    [parent, storefront.openBySub],
  );

  if (!parent) return null;
  const tint = tintFor(parent.id);

  return (
    <section className="relative z-10 mt-10">
      <div className="px-4">
        <SectionHeading title={title} subtitle={subtitle} href="/categories" />
      </div>
      <Chips items={cats} value={chip} onChange={setChip} />
      <div data-swipe-zone className="no-scrollbar mt-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1">
        {subs.map((s) => {
          const open = storefront.openBySub[s.id] ?? 0;
          return (
            <Link
              key={s.id}
              href={`/niche/${parent.id}/${s.id}`}
              className="press block w-[200px] shrink-0 snap-start overflow-hidden rounded-[14px] ring-1 ring-inset ring-white/[0.08]"
              style={{ backgroundColor: CARD }}
            >
              <div
                className="relative grid h-[118px] place-items-center"
                style={{ background: `radial-gradient(80% 90% at 50% 100%, ${alpha(tint, 0.45)}, ${alpha(tint, 0.08)})` }}
              >
                <CatIcon id={parent.id} className="h-[84px] w-[84px] drop-shadow-[0_10px_14px_rgb(0_0_0/0.45)]" />
                {open > 0 && (
                  <span className="absolute bottom-2 left-2 rounded-[6px] bg-[#2F8F46] px-1.5 py-0.5 text-[12px] font-semibold tabular-nums">
                    {formatCount(open)} open
                  </span>
                )}
              </div>
              <div className="px-3 pb-3 pt-2">
                <p className="truncate text-[15px] font-semibold leading-5">{s.name}</p>
                <p className="mt-0.5 truncate text-[12px] leading-4 text-white/55">{shortName}</p>
                <p className="mt-1 flex items-center gap-1 truncate text-[12px] leading-4 text-[#B7A9FF]">
                  <Tag className="h-3 w-3 shrink-0 fill-[#B7A9FF]/30" strokeWidth={2} />
                  {open > 0 ? "Post to get offers" : "Be the first to post"}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
      <ExploreAll label={`Explore all ${shortName}`} href={`/niche/${parent.id}`} />
    </section>
  );
}

/* ───────────────────────── Bits ───────────────────────── */

/**
 * Post photo that leaves the tinted card behind it when the file fails to load,
 * instead of a broken-image icon. Also checks on mount, since an image can fail
 * before React attaches onError.
 */
function Photo({ src, className }: { src: string; className?: string }) {
  const [failed, setFailed] = React.useState(false);
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const img = ref.current?.querySelector("img");
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);
  if (failed) return null;
  return (
    <span ref={ref} className="contents">
      <FadeImg src={src} onError={() => setFailed(true)} className={className} />
    </span>
  );
}

/* Saved posts, shared by every card on the page so the same post shows the same
   state everywhere. Starts from the ids the server found saved. */
const SavedContext = React.createContext<{ has: (id: string) => boolean; set: (id: string, on: boolean) => void } | null>(null);

function SavedProvider({ initial, children }: { initial?: string[]; children: React.ReactNode }) {
  const [ids, setIds] = React.useState(() => new Set(initial ?? []));
  // A server refresh (e.g. after saving elsewhere) brings a newer list.
  const key = (initial ?? []).join(",");
  React.useEffect(() => setIds(new Set(key ? key.split(",") : [])), [key]);
  const value = React.useMemo(
    () => ({
      has: (id: string) => ids.has(id),
      set: (id: string, on: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        }),
    }),
    [ids],
  );
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

/** Posts tapped on this home always open in the Cinema drawer, sharing the page's saved state. */
function DuskCinema({ children }: { children: React.ReactNode }) {
  const saved = React.useContext(SavedContext) ?? undefined;
  return <CinemaProvider saved={saved}>{children}</CinemaProvider>;
}

/** Bookmark toggle on a card: filled when the post is already saved. */
function SaveIcon({ demandId, className }: { demandId: string; className?: string }) {
  const ctx = React.useContext(SavedContext);
  const saved = ctx?.has(demandId) ?? false;
  const [busy, setBusy] = React.useState(false);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save"}
      disabled={busy}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        void haptic("light");
        setBusy(true);
        ctx?.set(demandId, !saved); // show it straight away; undone below on failure
        try {
          const res = await fetch(saved ? `/api/bookmarks?demandId=${encodeURIComponent(demandId)}` : "/api/bookmarks", {
            method: saved ? "DELETE" : "POST",
            headers: { "Content-Type": "application/json" },
            body: saved ? undefined : JSON.stringify({ demandId }),
          });
          if (!res.ok) throw new Error(String(res.status));
          toast.success(saved ? "Removed from saved" : "Saved");
        } catch {
          ctx?.set(demandId, saved);
          toast.error("Couldn't save. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        "grid h-8 w-8 place-items-center rounded-[8px] ring-1 ring-inset backdrop-blur-md transition-colors disabled:opacity-60",
        saved ? "bg-white text-[#17161B] ring-white" : "bg-black/40 ring-white/25",
        className,
      )}
    >
      <Bookmark className={cn("h-4 w-4", saved && "fill-current")} strokeWidth={2} />
    </button>
  );
}

/* Night street skyline, drawn here: buildings with warm lit windows. */
const BUILDINGS: { x: number; w: number; h: number }[] = [
  { x: 0, w: 46, h: 120 },
  { x: 44, w: 58, h: 170 },
  { x: 100, w: 40, h: 96 },
  { x: 138, w: 66, h: 150 },
  { x: 202, w: 44, h: 190 },
  { x: 244, w: 60, h: 118 },
  { x: 302, w: 50, h: 162 },
  { x: 350, w: 50, h: 104 },
];

function DuskSignOff() {
  return (
    <footer className="relative z-10 mt-14 overflow-hidden">
      <div className="relative h-[230px]" style={{ background: `linear-gradient(180deg, #2A1470 0%, #4B27B8 55%, ${PAGE} 100%)` }}>
        <svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden>
          <circle cx="320" cy="48" r="16" fill="#E9DFFF" opacity="0.9" />
          {BUILDINGS.map((b, i) => {
            const top = 230 - b.h;
            const cols = Math.max(2, Math.floor((b.w - 10) / 12));
            const rows = Math.floor((b.h - 24) / 18);
            return (
              <g key={i}>
                <rect x={b.x} y={top} width={b.w} height={b.h} fill="#1A0F3D" />
                <rect x={b.x} y={top} width={b.w} height="4" fill="#2B1A63" />
                {Array.from({ length: rows }).flatMap((_, r) =>
                  Array.from({ length: cols }).map((__, c) => {
                    const lit = (i * 7 + r * 3 + c * 5) % 4 !== 0;
                    return (
                      <rect
                        key={`${r}-${c}`}
                        x={b.x + 7 + c * 12}
                        y={top + 14 + r * 18}
                        width="6"
                        height="9"
                        rx="1"
                        fill={lit ? "#F7B955" : "#2B1A63"}
                        opacity={lit ? 0.55 + ((r + c + i) % 3) * 0.15 : 1}
                      />
                    );
                  }),
                )}
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#17161B] to-transparent" />
      </div>
      <div className="px-5 pb-8">
        <p className="text-[44px] uppercase leading-[0.98] tracking-[0.01em] text-[#6B55C8] [font-family:var(--font-dusk-poster)]">
          India&apos;s
          <br />
          find-anyone
          <br />
          app
        </p>
        <p className="mt-4 text-[28px] font-extrabold italic tracking-[-0.02em] text-white/25 [font-family:var(--font-wordmark)]">xivago</p>
      </div>
    </footer>
  );
}
