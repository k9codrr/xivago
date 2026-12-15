"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, ChevronDown, ChevronRight, Clock, MapPin, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";
import { isVideoUrl, videoThumbSrc } from "@/lib/media";
import { haptic } from "@/lib/haptics";
import { timeAgo } from "@/lib/time";
import { formatBudgetRange } from "@/lib/money";
import { useUserLocation, setUserLocation } from "@/lib/user-location";
import { QrScannerModal } from "@/components/qr-scanner-modal";
import { CityPickerModal } from "@/components/location-header";
import type { StorefrontPost } from "@/lib/home-storefront";
import { useExploreIcons, EXPLORE_ICON_BASE, isExploreMetalStyle } from "@/lib/explore-icons";
import { useCategoryIcons } from "@/lib/category-icons";
import { ExploreMetalSvg } from "@/components/explore/explore-icon-art";
import { CategoryIcon } from "@/components/category-icons/category-icon";
import { alpha, tintFor, type FeatureIconName } from "@/components/home/home-theme";
import { AppleGlass } from "@/components/ui/apple-glass";

/* ───────────────────────── Scroll state ───────────────────────── */

/**
 * Window scroll position and direction for a page in the keep-alive tab shell.
 * Ignores scrolls while the page is hidden so background tabs don't react.
 */
export function useScrollState(anchorRef: React.RefObject<HTMLElement | null>, threshold = 24) {
  const [state, setState] = React.useState({ y: 0, past: false, up: false });
  React.useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      const el = anchorRef.current;
      if (el && el.getClientRects().length === 0) return; // hidden tab
      const y = window.scrollY;
      const up = y < lastY - 3 ? true : y > lastY + 3 ? false : undefined;
      lastY = y;
      setState((s) => {
        const next = { y, past: y > threshold, up: up ?? s.up };
        return next.past === s.past && next.up === s.up && Math.abs(next.y - s.y) < 1 ? s : next;
      });
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [anchorRef, threshold]);
  return state;
}

/* ───────────────────────── Rotating search hint ───────────────────────── */

/** `Search "a divorce lawyer"`: the quoted part rolls up to the next hint every few seconds. */
export function RotatingHint({
  hints,
  prefix = "Search",
  className,
  interval = 2600,
}: {
  hints: string[];
  prefix?: string;
  className?: string;
  interval?: number;
}) {
  const [i, setI] = React.useState(0);
  const reduce = useReducedMotion();
  React.useEffect(() => {
    if (hints.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % hints.length), interval);
    return () => clearInterval(t);
  }, [hints.length, interval]);

  return (
    <span className={cn("flex min-w-0 flex-1 items-center gap-[0.3em] overflow-hidden whitespace-nowrap", className)}>
      <span className="shrink-0">{prefix}</span>
      <span className="relative block h-[1.3em] min-w-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.span
            key={i}
            initial={reduce ? { opacity: 0 } : { y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: "-110%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="absolute inset-0 truncate leading-[1.3em]"
          >
            &ldquo;{hints[i]}&rdquo;
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}

/* ───────────────────────── Images ───────────────────────── */

/** <img> that fades and settles in once loaded, instead of popping. */
export function FadeImg({ className, alt = "", ...rest }: React.ImgHTMLAttributes<HTMLImageElement>) {
  const [loaded, setLoaded] = React.useState(false);
  const ref = React.useRef<HTMLImageElement>(null);
  // Cached images can finish before React attaches onLoad.
  React.useEffect(() => {
    if (ref.current?.complete) setLoaded(true);
  }, []);
  // A post whose first attachment is a video: show its first frame as the thumbnail.
  if (typeof rest.src === "string" && isVideoUrl(rest.src)) {
    return (
      <video
        src={videoThumbSrc(rest.src)}
        muted
        playsInline
        preload="metadata"
        aria-label={alt || undefined}
        onLoadedData={() => setLoaded(true)}
        onError={rest.onError as unknown as React.ReactEventHandler<HTMLVideoElement>}
        className={cn(
          "pointer-events-none transition-[opacity,transform] duration-500 ease-[var(--ease-out-quint)]",
          loaded ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
          className,
        )}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      onLoad={() => setLoaded(true)}
      className={cn(
        "transition-[opacity,transform] duration-500 ease-[var(--ease-out-quint)]",
        loaded ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
        className,
      )}
      {...rest}
    />
  );
}

/* ───────────────────────── Icons ───────────────────────── */

/**
 * Feature icon (megaphone, rocket, coin…) in the set chosen in Settings → Explore
 * icons. Sizes to its className; transparent background.
 */
export function FeatureIcon({ name, className }: { name: FeatureIconName; className?: string }) {
  const set = useExploreIcons();
  if (isExploreMetalStyle(set)) {
    return (
      <ExploreMetalSvg
        name={name}
        style={set}
        className={cn("pointer-events-none shrink-0 select-none drop-shadow-[0_4px_6px_rgb(0_0_0/0.45)]", className)}
      />
    );
  }
  return (
    <FadeImg
      src={`${EXPLORE_ICON_BASE[set]}/${name}.png`}
      className={cn("pointer-events-none shrink-0 select-none object-contain drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)]", className)}
    />
  );
}

/**
 * Category icon in the style and per-category design chosen in Settings →
 * Category icons, the same icons the classic home shelf draws.
 */
export function CatIcon({ id, className }: { id: string; className?: string }) {
  const prefs = useCategoryIcons();
  return (
    <CategoryIcon
      categoryId={id}
      style={prefs.style}
      variant={prefs.picks[id] ?? 0}
      className={cn("pointer-events-none shrink-0 select-none", className)}
    />
  );
}

/* ───────────────────────── Buttons & headings ───────────────────────── */

export function QrButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Scan a QR code"
        onClick={() => {
          void haptic("light");
          setOpen(true);
        }}
        className={cn("grid place-items-center transition-transform active:scale-90", className)}
      >
        <ScanLine className={cn("h-[19px] w-[19px]", iconClassName)} strokeWidth={2.1} />
      </button>
      <QrScannerModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function SectionTitle({
  title,
  subtitle,
  href,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  href?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4 px-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold leading-6 tracking-[-0.015em] text-white light:text-neutral-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] leading-5 text-white/50 light:text-black/50">{subtitle}</p>}
      </div>
      {href && (
        <Link
          href={href}
          aria-label={`See all: ${title}`}
          className="press -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-[8px] px-2 text-[13px] font-medium text-white/60 transition-colors hover:text-white light:text-black/60 light:hover:text-neutral-900"
        >
          See all
          <ChevronRight className="h-4 w-4" strokeWidth={2} />
        </Link>
      )}
    </div>
  );
}

/**
 * Live count, the one detail both storefront designs share: a steady green dot
 * next to a tabular number of posts that are open right now.
 */
export function LiveCount({ value, label = "open", className }: { value: string; label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 tabular-nums", className)}>
      <span aria-hidden className="relative grid h-2 w-2 place-items-center">
        <span className="absolute inset-0 rounded-full bg-[#4cc38a]/25" />
        <span className="h-[5px] w-[5px] rounded-full bg-[#4cc38a]" />
      </span>
      <span>
        {value} {label}
      </span>
    </span>
  );
}

/** Round chip for the category tabs: a neutral disc that lifts when selected. */
/** Liquid-glass disc behind a category icon; the selected one is brighter. */
export function TabImage({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <AppleGlass
      variant="control"
      radius={22}
      display="grid"
      className={cn(
        "h-11 w-11 place-items-center rounded-full transition-[background-color,transform] duration-300 ease-[var(--ease-out-quint)]",
        active && "scale-105 bg-white/[0.2] light:bg-white/80",
      )}
    >
      {children}
    </AppleGlass>
  );
}

/** Pill that slides down under a sticky header once you scroll back up a long way. */
export function BackToTopPill({ show, top }: { show: boolean; top: number | string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="back-to-top"
          initial={{ opacity: 0, y: -14, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -14, scale: 0.92 }}
          transition={{ type: "spring", stiffness: 520, damping: 34 }}
          className="pointer-events-none sticky z-30 flex h-0 justify-center"
          style={{ top }}
        >
          <button
            type="button"
            onClick={() => {
              void haptic("light");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="pointer-events-auto mt-2 flex h-0 py-1 items-center gap-2 rounded-full bg-[#1c1c1f]/95 pl-1.5 pr-3.5 text-[13px] font-medium text-white shadow-[0_8px_24px_-8px_rgb(0_0_0/0.8),inset_0_1px_0_rgb(255_255_255/0.08)] ring-1 ring-inset ring-white/10 backdrop-blur-xl transition-transform active:scale-[0.97] light:bg-white/95 light:text-neutral-900 light:ring-black/10"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.12] light:bg-black/[0.07]">
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.25} />
            </span>
            Back to top
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────── Location ───────────────────────── */

/** Saved location name + an opener for the city / GPS picker. */
export function useLocationPicker() {
  const saved = useUserLocation();
  const [open, setOpen] = React.useState(false);
  const name = saved?.name?.split(",")[0]?.trim() || "Set your location";
  const picker = (
    <CityPickerModal
      open={open}
      selectedName={saved?.name}
      onClose={() => setOpen(false)}
      onPick={(loc) => {
        setUserLocation({ name: loc.name, secondary: loc.secondary, lat: loc.lat, lng: loc.lng });
        setOpen(false);
      }}
    />
  );
  return { saved, name, open: () => setOpen(true), picker };
}

export function LocationBar({ tint, className }: { tint: string; className?: string }) {
  const loc = useLocationPicker();
  return (
    <>
      <button
        type="button"
        onClick={loc.open}
        className={cn(
          "press flex h-11 w-full items-center gap-2.5 rounded-[12px] bg-black/25 px-3 text-left ring-1 ring-inset ring-white/[0.08] backdrop-blur-md transition-colors hover:bg-black/35 light:bg-white/70 light:ring-black/[0.06] light:hover:bg-white",
          className,
        )}
      >
        <span
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full transition-[background-color] duration-700"
          style={{ backgroundColor: alpha(tint, 0.22) }}
        >
          <MapPin className="h-3.5 w-3.5 text-white light:text-neutral-900" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] text-white/60 light:text-black/60">
          Posts near <span className="font-medium text-white light:text-neutral-900">{loc.name}</span>
          {loc.saved?.secondary ? <span className="text-white/45 light:text-black/45"> · {loc.saved.secondary}</span> : null}
        </span>
        <span className="shrink-0 text-[12px] font-medium text-white/50 light:text-black/50">Change</span>
        <ChevronDown className="-ml-1 h-4 w-4 shrink-0 text-white/45 light:text-black/45" strokeWidth={2} />
      </button>
      {loc.picker}
    </>
  );
}

/* ───────────────────────── Post cards ───────────────────────── */

function typeLabel(p: StorefrontPost) {
  return p.postType === "PROMOTE" ? "Offer" : "Request";
}

/** Aisle: product-style card. Photo square, overlapped action, price first. */
export function FreshPostCard({ post, className }: { post: StorefrontPost; className?: string }) {
  const tint = tintFor(post.categoryId);
  const budget = formatBudgetRange(post.budgetMin, post.budgetMax);
  return (
    <Link href={`/demands/${post.id}`} className={cn("press group block w-[140px] shrink-0 snap-start", className)}>
      <div className="relative">
        <div
          className="relative aspect-square overflow-hidden rounded-[16px] ring-1 ring-inset ring-white/[0.08] light:ring-black/[0.08]"
          style={{ backgroundColor: alpha(tint, 0.12) }}
        >
          <FadeImg src={post.image} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/45 to-transparent" />
          <span className="absolute left-2 top-2 rounded-[6px] bg-black/50 px-1.5 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-md">
            {typeLabel(post)}
          </span>
        </div>
        <span className="absolute -bottom-3 right-2 flex h-7 items-center rounded-[8px] bg-[#f4f4f5] px-3 text-[12px] font-semibold text-neutral-900 shadow-[0_6px_14px_-6px_rgb(0_0_0/0.9)] transition-colors group-hover:bg-white light:bg-neutral-900 light:text-white light:shadow-[0_6px_14px_-6px_rgb(0_0_0/0.4)] light:group-hover:bg-neutral-700">
          View
        </span>
      </div>
      <div className="mt-4 px-0.5">
        <p className="text-[15px] font-semibold leading-5 tabular-nums tracking-[-0.01em] text-white light:text-neutral-900">{budget ?? "Open budget"}</p>
        {post.subCategoryName && (
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] leading-4 text-white/60 light:text-black/60">
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tint }} />
            <span className="truncate">{post.subCategoryName}</span>
          </p>
        )}
        <p className="mt-1 line-clamp-2 text-[13px] leading-[18px] text-white/80 light:text-black/80">{post.summary}</p>
        <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] leading-4 text-white/45 light:text-black/45">
          <Clock className="h-3 w-3 shrink-0" strokeWidth={2} />
          <span className="truncate">
            {timeAgo(post.createdAt)}
            {post.locationName ? ` · ${post.locationName.split(",")[0]}` : ""}
          </span>
        </p>
      </div>
    </Link>
  );
}

/** Bazaar: compact grid tile. Photo on a soft tint, caption and meta under it. */
export function GridPostTile({ post }: { post: StorefrontPost }) {
  const tint = tintFor(post.categoryId);
  const budget = formatBudgetRange(post.budgetMin, post.budgetMax);
  return (
    <Link href={`/demands/${post.id}`} className="press group block min-w-0">
      <div
        className="relative aspect-square overflow-hidden rounded-[16px] ring-1 ring-inset ring-white/[0.08] light:ring-black/[0.08]"
        style={{ backgroundColor: alpha(tint, 0.14) }}
      >
        <FadeImg
          src={post.image}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out-quint)] group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
        <span className="absolute bottom-2 left-2 right-2 truncate text-[12px] font-semibold tabular-nums text-white light:text-neutral-900">
          {budget ?? typeLabel(post)}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] leading-[18px] text-white/80 light:text-black/80">{post.summary}</p>
      <p className="mt-1 truncate text-[11px] leading-4 text-white/45 light:text-black/45">
        {post.subCategoryName ?? post.categoryName ?? typeLabel(post)} · {timeAgo(post.createdAt)}
      </p>
    </Link>
  );
}

/* ───────────────────────── Auto-rotating rails ───────────────────────── */

/** Same pace as the Bazaar hero. */
export const HERO_AUTOPLAY_MS = 5200;

/**
 * Moves a horizontal hero rail on to its next card every few seconds, like the
 * Bazaar hero: it waits while a finger is on the rail (and for one round after),
 * while the rail is off screen or the tab hidden, and while a sheet or drawer is
 * open. Wraps back to the first card at the end. Off under reduced motion.
 */
export function useAutoRotate(
  ref: React.RefObject<HTMLElement | null>,
  count: number,
  ms: number = HERO_AUTOPLAY_MS,
) {
  const reduce = useReducedMotion();

  React.useEffect(() => {
    const el = ref.current;
    if (!el || count < 2 || reduce) return;

    let touching = false;
    let lastTouch = 0;
    const down = () => {
      touching = true;
      lastTouch = Date.now();
    };
    const up = () => {
      touching = false;
      lastTouch = Date.now();
    };
    el.addEventListener("pointerdown", down, { passive: true });
    el.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    window.addEventListener("pointercancel", up, { passive: true });

    const t = window.setInterval(() => {
      if (touching || Date.now() - lastTouch < ms || document.hidden) return;
      if (el.getClientRects().length === 0) return; // hidden tab panel
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return; // scrolled away
      if (document.querySelector("[data-vaul-drawer],[data-app-sheet]")) return;

      const cards = Array.from(el.children) as HTMLElement[];
      if (cards.length < 2) return;
      const step = cards[1]!.offsetLeft - cards[0]!.offsetLeft || cards[0]!.offsetWidth;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      const i = Math.round(el.scrollLeft / step);
      const next = atEnd || i + 1 >= count ? 0 : i + 1;
      el.scrollTo({ left: next * step, behavior: "smooth" });
    }, ms);

    return () => {
      window.clearInterval(t);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("touchstart", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("touchend", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [ref, count, ms, reduce]);
}
