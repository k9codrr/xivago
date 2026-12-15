"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Images,
  MapPin,
  Play,
  Share2,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type { DemandCardData } from "@/components/demand-card";
import { CountdownBadge } from "@/components/countdown-badge";
import { TierMark } from "@/components/tier-mark";
import { TagChips } from "@/components/category-flow/chips";
import { SlotStrip } from "@/components/slot-strip";
import { DemandStatsPanel } from "@/components/demand-stats-panel";
import { OfferInterestsPanel } from "@/components/interested-people";
import { ScreenshotGuard } from "@/components/screenshot-guard";
import { FinePrint } from "@/components/ui/fine-print";
import { CatIcon } from "@/components/home/shared";
import { alpha, tintFor } from "@/components/home/home-theme";
import { duskSans } from "@/components/home/dusk-fonts";
import { CinemaActions, CINEMA_VIOLET, useCinemaBids } from "@/components/cinema/cinema-actions";
import { DISCLAIMERS, isHealthCategory, isRegulatedCategory } from "@/lib/disclaimers";
import { describeDemandCategory } from "@/lib/category-selection";
import { resolveCategoryId } from "@/lib/categories";
import { demandTypeLabel } from "@/lib/demand-type";
import { formatBudgetRange } from "@/lib/money";
import { withPriceUnit } from "@/lib/price-units";
import { serviceAreaLabel } from "@/lib/service-area";
import { useOfferSlotsEnabled } from "@/lib/use-platform-settings";
import { calculateSlotPrice } from "@/lib/slot-pricing";
import { isVideoUrl, videoFirst, videoThumbSrc } from "@/lib/media";
import { haptic } from "@/lib/haptics";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

/* ───────────────────────── Public API ───────────────────────── */

/** One post in the drawer. Give `demand` when you have the full card data; otherwise it is fetched. */
export interface CinemaItem {
  id: string;
  demand?: DemandCardData;
  /** Shown while the full post loads, so the card's photo is there from the first frame. */
  preview?: { summary: string; image?: string | null; title?: string | null; categoryId?: string | null };
}

export interface SavedStore {
  has: (id: string) => boolean;
  set: (id: string, on: boolean) => void;
}

interface OpenRequest {
  items: CinemaItem[];
  index: number;
  origin?: Element | null;
}

const CinemaContext = React.createContext<{ open: (req: OpenRequest) => void } | null>(null);

/** Opens the Cinema drawer, or null outside a CinemaProvider. */
export function useCinema() {
  return React.useContext(CinemaContext);
}

/** The posts listed around a card (a feed page), so the drawer can swipe to its neighbours. */
export const CinemaListContext = React.createContext<DemandCardData[] | null>(null);

/** Gives its children `useCinema().open(...)`, and draws the drawer while it is open. */
export function CinemaProvider({ children, saved }: { children: React.ReactNode; saved?: SavedStore }) {
  const [req, setReq] = React.useState<(OpenRequest & { key: number }) | null>(null);
  const value = React.useMemo(
    () => ({ open: (r: OpenRequest) => r.items.length > 0 && setReq({ ...r, key: Date.now() }) }),
    [],
  );
  return (
    <CinemaContext.Provider value={value}>
      {children}
      {req && (
        <CinemaDrawer
          key={req.key}
          items={req.items}
          startIndex={req.index}
          origin={req.origin}
          saved={saved}
          onClosed={() => setReq(null)}
        />
      )}
    </CinemaContext.Provider>
  );
}

/** Click handler for a card link: opens the drawer unless the user wants a new tab. */
export function cinemaClick(
  cinema: ReturnType<typeof useCinema>,
  items: CinemaItem[],
  index: number,
  before?: () => void,
) {
  return (e: React.MouseEvent<HTMLElement>) => {
    before?.();
    if (!cinema || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void haptic("light");
    cinema.open({ items, index, origin: e.currentTarget });
  };
}

/* ───────────────────────── Drawer ───────────────────────── */

const GAP = 12;
const MAX_W = 448;
const EASE = [0.32, 0.72, 0, 1] as const;
const PANEL = "#1A191F";
const SURFACE = "#232129";

type Rect = { top: number; left: number; width: number; height: number };

function rectOf(el: Element | null | undefined): Rect | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > window.innerHeight) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** The card on screen that shows this post, to grow out of and shrink back into. */
function findCard(id: string): Element | null {
  for (const el of document.querySelectorAll(`[data-cinema-id="${CSS.escape(id)}"]`)) {
    if (rectOf(el)) return el;
  }
  return null;
}

/**
 * Full-screen post viewer that grows out of the tapped card. Each post is a
 * page: its media fills the top (videos first, muted, playing), the details
 * panel slides up over it as you scroll, and a ticket-style action bar stays
 * at the bottom. Swipe sideways below the media to go to the next or previous
 * post; swipe on the media to go through that post's photos and videos.
 */
export function CinemaDrawer({
  items,
  startIndex,
  origin,
  saved,
  onClosed,
}: {
  items: CinemaItem[];
  startIndex: number;
  origin?: Element | null;
  saved?: SavedStore;
  onClosed: () => void;
}) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const [index, setIndex] = React.useState(() => Math.max(0, Math.min(items.length - 1, startIndex)));
  const [width, setWidth] = React.useState(MAX_W);
  const [settled, setSettled] = React.useState(false);
  const closing = React.useRef(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const tx = useMotionValue(0);
  const step = width + GAP;

  // Open / close: the page is clipped to the card's box and grows to full screen.
  const progress = useMotionValue(0);
  const fromRect = React.useRef<Rect | null>(null);
  const clipPath = useTransform(progress, (p) => {
    const r = fromRect.current;
    if (!r || typeof window === "undefined") return "none";
    if (p >= 0.999) return "none";
    const q = 1 - p;
    const top = r.top * q;
    const left = r.left * q;
    const right = (window.innerWidth - r.left - r.width) * q;
    const bottom = (window.innerHeight - r.top - r.height) * q;
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${18 * q}px)`;
  });
  // Pull down (from the top of a post) to dismiss: the whole drawer follows the finger.
  const dismissY = useMotionValue(0);
  const dismissScale = useTransform(dismissY, [0, 700], [1, 0.86]);
  const dismissRadius = useTransform(dismissY, (d) => (d > 1 ? Math.min(28, d / 4) : 0));
  const backdrop = useTransform([progress, dismissY], ([p, d]: number[]) => {
    const h = typeof window === "undefined" ? 800 : window.innerHeight;
    return p! * (1 - Math.min(1, d! / h) * 0.85);
  });

  React.useLayoutEffect(() => {
    setMounted(true);
    const w = Math.min(window.innerWidth, MAX_W);
    setWidth(w);
    tx.set(-index * (w + GAP));
    fromRect.current = rectOf(origin) ?? rectOf(findCard(items[index]!.id)) ?? {
      top: window.innerHeight * 0.3,
      left: window.innerWidth * 0.15,
      width: window.innerWidth * 0.7,
      height: window.innerHeight * 0.4,
    };
    const ctrl = animate(progress, 1, reduce ? { duration: 0 } : { duration: 0.5, ease: EASE });
    void ctrl.then(() => setSettled(true));
    return () => ctrl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const onResize = () => {
      const w = Math.min(window.innerWidth, MAX_W);
      setWidth(w);
      tx.set(-indexRef.current * (w + GAP));
    };
    window.addEventListener("resize", onResize);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = prev;
    };
  }, [tx]);

  const indexRef = React.useRef(index);
  indexRef.current = index;

  const close = React.useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const current = items[indexRef.current]!;
    const back = (indexRef.current === startIndex ? rectOf(origin) : null) ?? rectOf(findCard(current.id));
    if (back && !reduce) {
      fromRect.current = back;
      void animate(progress, 0, { duration: 0.42, ease: EASE }).then(onClosed);
    } else {
      // The card isn't on screen any more: shrink towards the middle instead.
      fromRect.current = {
        top: window.innerHeight * 0.35,
        left: window.innerWidth * 0.2,
        width: window.innerWidth * 0.6,
        height: window.innerHeight * 0.3,
      };
      void animate(progress, 0, { duration: reduce ? 0 : 0.3, ease: "easeIn" }).then(onClosed);
    }
  }, [items, startIndex, origin, reduce, progress, onClosed]);

  /* Swipe down to close, like a native sheet. Starts only when the post is
     scrolled to its top and the finger moves down more than sideways, so normal
     scrolling, photo swipes and post-to-post swipes are untouched. Native touch
     listeners (not pointer events): the browser would otherwise claim the
     vertical gesture as a scroll and cancel the pointer. */
  React.useEffect(() => {
    const root = rootRef.current;
    if (!mounted || !root) return;
    let g: { x0: number; y0: number; scroller: HTMLElement | null; on: boolean; samples: { t: number; y: number }[] } | null =
      null;
    const onStart = (e: TouchEvent) => {
      g = null;
      if (closing.current || e.touches.length !== 1) return;
      const target = e.target as Element;
      if (target.closest("input,textarea,select,[contenteditable],[data-no-dismiss]")) return;
      const t = e.touches[0]!;
      g = {
        x0: t.clientX,
        y0: t.clientY,
        scroller: target.closest<HTMLElement>("[data-cinema-scroll]"),
        on: false,
        samples: [{ t: e.timeStamp, y: t.clientY }],
      };
    };
    const onMove = (e: TouchEvent) => {
      if (!g) return;
      if (e.touches.length !== 1) {
        g = null;
        return;
      }
      const t = e.touches[0]!;
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (!g.on) {
        const atTop = !g.scroller || g.scroller.scrollTop <= 0;
        if (dy > 0 && atTop && dy > Math.abs(dx) * 1.2) {
          g.on = true;
          // Re-anchor so the drawer doesn't jump by the slop distance.
          g.y0 = t.clientY;
        } else if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          g = null;
          return;
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      dismissY.set(Math.max(0, t.clientY - g.y0));
      g.samples.push({ t: e.timeStamp, y: t.clientY });
      if (g.samples.length > 6) g.samples.shift();
    };
    const onEnd = () => {
      const s = g;
      g = null;
      if (!s?.on) return;
      const first = s.samples[0]!;
      const last = s.samples[s.samples.length - 1]!;
      const v = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0; // px per ms
      const d = dismissY.get();
      if (d > 120 || (v > 0.5 && d > 24)) {
        closing.current = true;
        void haptic("selection");
        void animate(dismissY, window.innerHeight, {
          duration: reduce ? 0 : 0.26,
          ease: [0.4, 0, 1, 1],
          velocity: v * 1000,
        }).then(onClosed);
      } else {
        void animate(dismissY, 0, { type: "spring", stiffness: 420, damping: 36 });
      }
    };
    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd);
    root.addEventListener("touchcancel", onEnd);
    return () => {
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchmove", onMove);
      root.removeEventListener("touchend", onEnd);
      root.removeEventListener("touchcancel", onEnd);
    };
  }, [mounted, dismissY, reduce, onClosed]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") goTo(indexRef.current + 1);
      if (e.key === "ArrowLeft") goTo(indexRef.current - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [close, step]);

  function goTo(target: number, velocity = 0) {
    const t = Math.max(0, Math.min(items.length - 1, target));
    if (t !== indexRef.current) void haptic("selection");
    setIndex(t);
    void animate(tx, -t * step, reduce ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 34, velocity });
  }

  /* Sideways swipe between posts. Swipes that start on a post's media (or any
     other sideways scroller) are left alone, so they move through that post's
     photos and never jump to another post. */
  const drag = React.useRef<{
    id: number;
    x0: number;
    y0: number;
    axis: "x" | "y" | null;
    base: number;
    samples: { t: number; x: number }[];
  } | null>(null);
  const swallowClick = React.useRef(false);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as Element;
    // Sheets opened from a page are portals: their events bubble here through React, not the DOM.
    if (!rootRef.current?.contains(target)) return;
    if (target.closest("[data-media-zone],[data-swipe-zone],input,textarea,select,[contenteditable]")) return;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, axis: null, base: tx.get(), samples: [] };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      d.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
      if (d.axis === "y") {
        drag.current = null;
        return;
      }
      tx.stop();
      d.base = tx.get();
      d.x0 = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    let off = e.clientX - d.x0;
    const i = indexRef.current;
    if ((i === 0 && off > 0) || (i === items.length - 1 && off < 0)) off *= 0.3;
    tx.set(d.base + off);
    d.samples.push({ t: e.timeStamp, x: e.clientX });
    if (d.samples.length > 6) d.samples.shift();
  }

  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.axis !== "x") return;
    swallowClick.current = true;
    window.setTimeout(() => (swallowClick.current = false), 50);
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const v = first && last && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0; // px per ms
    const moved = tx.get() - d.base;
    const i = indexRef.current;
    let target = i;
    if (!cancelled) {
      if ((moved < -width * 0.2 || v < -0.4) && moved < 0) target = i + 1;
      else if ((moved > width * 0.2 || v > 0.4) && moved > 0) target = i - 1;
    }
    goTo(target, v * 1000);
  }

  if (!mounted) return null;

  const lo = Math.max(0, index - 1);
  const hi = Math.min(items.length - 1, index + 1);
  const visible = items.slice(lo, hi + 1).map((item, n) => ({ item, k: lo + n }));

  return <>{createPortal(
    <div className={cn(duskSans.variable, "dark [font-family:var(--font-dusk)]")}>
      <motion.div aria-hidden className="fixed inset-0 z-[60] bg-black" style={{ opacity: backdrop }} />
      <motion.div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label="Post details"
        data-app-sheet=""
        className="fixed inset-0 z-[60] overflow-hidden text-white antialiased"
        style={{ clipPath, WebkitClipPath: clipPath, y: dismissY, scale: dismissScale, borderRadius: dismissRadius }}
        onClickCapture={(e) => {
          if (swallowClick.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div
          className="relative mx-auto h-full overflow-hidden"
          style={{ width, touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => onPointerEnd(e)}
          onPointerCancel={(e) => onPointerEnd(e, true)}
        >
          <motion.div className="absolute inset-y-0 left-0" style={{ x: tx, width }}>
            {visible.map(({ item, k }) => (
              <CinemaPage
                key={item.id + ":" + k}
                item={item}
                k={k}
                step={step}
                width={width}
                tx={tx}
                active={k === index}
                settled={settled}
                saved={saved}
                onClose={close}
                position={{ n: k + 1, of: items.length }}
              />
            ))}
          </motion.div>
        </div>
      </motion.div>
    </div>,
    document.body,
  )}</>;
}

/* ───────────────────────── One post ───────────────────────── */

async function fetchDemand(id: string): Promise<DemandCardData> {
  const res = await fetch(`/api/demands/${id}`);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.demand) throw new Error(data?.error?.message ?? "This post is no longer available.");
  return data.demand as DemandCardData;
}

function CinemaPage({
  item,
  k,
  step,
  width,
  tx,
  active,
  settled,
  saved,
  onClose,
  position,
}: {
  item: CinemaItem;
  k: number;
  step: number;
  width: number;
  tx: MotionValue<number>;
  active: boolean;
  settled: boolean;
  saved?: SavedStore;
  onClose: () => void;
  position: { n: number; of: number };
}) {
  const query = useQuery({
    queryKey: ["cinema-demand", item.id],
    queryFn: () => fetchDemand(item.id),
    enabled: !item.demand,
    staleTime: 60_000,
    retry: 1,
  });
  const demand = item.demand ?? query.data ?? null;
  const [boughtSlot, setBoughtSlot] = React.useState<number | null>(null);

  // While dragging between posts, each page shrinks a little and rounds its corners.
  const dist = useTransform(tx, (v) => Math.min(1, Math.abs(v + k * step) / step));
  const scale = useTransform(dist, [0, 1], [1, 0.9]);
  const radius = useTransform(dist, (p) => (p > 0.002 ? 26 : 0));

  const media = React.useMemo(
    () => videoFirst(demand?.mediaUrls ?? (item.preview?.image ? [item.preview.image] : [])),
    [demand?.mediaUrls, item.preview?.image],
  );
  const title =
    demand?.subCategoryName ?? demand?.categoryName ?? item.preview?.title ?? (demand ? demandTypeLabel(demand) : null) ?? "Post";
  const categoryId = item.preview?.categoryId ?? (demand?.categoryParentId ? resolveCategoryId(demand.categoryParentId) : null);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const sy = useMotionValue(0);
  const [heroH, setHeroH] = React.useState(480);
  React.useLayoutEffect(() => setHeroH(Math.round(window.innerHeight * 0.6)), []);
  const dim = useTransform(sy, [0, heroH], [0, 0.75]);
  const headerBg = useTransform(sy, [heroH - 150, heroH - 70], [0, 1]);
  const [collapsed, setCollapsed] = React.useState(false);
  const [gallery, setGallery] = React.useState<number | null>(null);

  // Back to the top when a page scrolls out of view, so it opens fresh next time.
  React.useEffect(() => {
    if (!active && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [active]);

  return (
    <motion.section
      aria-label={title}
      aria-hidden={!active}
      className="absolute inset-y-0 overflow-hidden"
      style={{ left: k * step, width, scale, borderRadius: radius, backgroundColor: PANEL }}
    >
      <ScreenshotGuard className="h-full">
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const y = e.currentTarget.scrollTop;
            sy.set(y);
            const c = y > heroH - 110;
            if (c !== collapsed) setCollapsed(c);
          }}
          data-cinema-scroll=""
          className="no-scrollbar h-full overflow-y-auto overscroll-contain"
          style={{ touchAction: "pan-y" }}
        >
          {/* Media: stays put while the panel slides up over it */}
          <div className="sticky top-0 z-0" style={{ height: heroH }}>
            <Hero
              media={media}
              categoryId={categoryId}
              active={active && settled}
              onOpen={(i) => setGallery(i)}
            />
            <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: dim }} />
          </div>

          {/* Details panel */}
          <div
            className="relative z-10 -mt-6 min-h-[60dvh] rounded-t-[24px] pb-48"
            style={{ backgroundColor: PANEL, boxShadow: "0 -18px 40px -20px rgb(0 0 0 / 0.8)" }}
          >
            <div className="flex justify-center pt-2.5">
              <span className="h-1 w-9 rounded-full bg-white/25" />
            </div>
            {demand ? (
              <Details
                demand={demand}
                title={title}
                saved={saved}
                boughtSlot={boughtSlot}
                onClose={onClose}
                active={active}
                media={media}
                onOpenMedia={setGallery}
              />
            ) : query.isError ? (
              <div className="px-5 pt-8 text-center">
                <p className="text-[17px] font-semibold">{item.preview?.summary ?? "Post"}</p>
                <p className="mt-2 text-[14px] text-white/60">{(query.error as Error).message}</p>
              </div>
            ) : (
              <DetailsSkeleton summary={item.preview?.summary} title={item.preview?.title ?? undefined} />
            )}
          </div>
        </div>

        {/* Top bar: close · title (once scrolled) · share */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20">
          <motion.div
            aria-hidden
            className="absolute inset-0 border-b border-white/[0.06] backdrop-blur-xl"
            style={{ opacity: headerBg, backgroundColor: alpha(PANEL, 0.82) }}
          />
          <div className="relative flex items-center gap-3 px-3 pb-2.5 pt-[max(env(safe-area-inset-top),0.75rem)]">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/40 ring-1 ring-inset ring-white/15 backdrop-blur-md"
            >
              <ChevronDown className="h-5 w-5" strokeWidth={2.25} />
            </button>
            <p
              className={cn(
                "min-w-0 flex-1 truncate text-center text-[15px] font-semibold transition-[opacity,transform] duration-300",
                collapsed ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
              )}
            >
              {title}
            </p>
            {position.of > 1 && !collapsed && (
              <span className="rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white/80 ring-1 ring-inset ring-white/15 backdrop-blur-md">
                {position.n} / {position.of}
              </span>
            )}
            <button
              type="button"
              onClick={() => void share(item.id, title)}
              aria-label="Share"
              className="press pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/40 ring-1 ring-inset ring-white/15 backdrop-blur-md"
            >
              <Share2 className="h-[17px] w-[17px]" strokeWidth={2.25} />
            </button>
          </div>
        </div>

        {demand && (
          <CinemaActions demand={demand} coverUrl={media.find((m) => !isVideoUrl(m))} onClose={onClose} boughtSlot={boughtSlot} onBought={setBoughtSlot} />
        )}
      </ScreenshotGuard>

      <Gallery media={media} title={title} index={gallery} onIndex={setGallery} onClose={() => setGallery(null)} />
    </motion.section>
  );
}

async function share(id: string, title: string) {
  const url = `${window.location.origin}/demands/${id}`;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    }
  } catch {
    // dismissed
  }
}

/* ───────────────────────── Media hero ───────────────────────── */

function Hero({
  media,
  categoryId,
  active,
  onOpen,
}: {
  media: string[];
  categoryId: string | null;
  active: boolean;
  onOpen: (i: number) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [slide, setSlide] = React.useState(0);
  const [muted, setMuted] = React.useState(true);
  const tint = tintFor(categoryId);

  if (media.length === 0) {
    return (
      <div className="relative h-full w-full overflow-hidden" style={{ background: `radial-gradient(90% 70% at 50% 60%, ${alpha(tint, 0.55)}, ${alpha(tint, 0.08)} 70%), #121116` }}>
        {categoryId && (
          <span className="absolute left-1/2 top-[54%] aspect-square w-[46%] -translate-x-1/2 -translate-y-1/2">
            <CatIcon id={categoryId} className="h-full w-full drop-shadow-[0_18px_24px_rgb(0_0_0/0.5)]" />
          </span>
        )}
      </div>
    );
  }

  const many = media.length > 1;
  const current = media[slide] ?? media[0]!;
  const currentIsVideo = isVideoUrl(current);

  return (
    <div className="relative h-full w-full bg-[#0E0D12]" {...(many ? { "data-media-zone": "" } : {})}>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== slide) setSlide(i);
        }}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {media.map((url, i) => (
          <button
            key={url + i}
            type="button"
            onClick={() => onOpen(i)}
            aria-label={`Open ${isVideoUrl(url) ? "video" : "photo"} ${i + 1} of ${media.length}`}
            className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden"
          >
            {isVideoUrl(url) ? (
              <HeroVideo url={url} playing={active && i === slide} muted={muted} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="" draggable={false} className="h-full w-full select-none object-cover" />
            )}
          </button>
        ))}
      </div>

      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 to-transparent" />

      <div className="absolute inset-x-3 bottom-9 flex items-center justify-between gap-2">
        {currentIsVideo ? (
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Turn sound on" : "Mute"}
            className="press grid h-9 w-9 place-items-center rounded-full bg-black/45 ring-1 ring-inset ring-white/15 backdrop-blur-md"
          >
            {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
          </button>
        ) : (
          <span />
        )}
        {many && (
          <span className="flex items-center gap-1.5">
            {media.map((_, i) => (
              <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === slide ? "w-4 bg-white" : "w-1.5 bg-white/40")} />
            ))}
          </span>
        )}
        <button
          type="button"
          onClick={() => onOpen(slide)}
          className="press flex h-9 items-center gap-1.5 rounded-full bg-black/45 px-3 text-[13px] font-medium ring-1 ring-inset ring-white/15 backdrop-blur-md"
        >
          {currentIsVideo ? <Play className="h-3.5 w-3.5 fill-white" /> : <Images className="h-3.5 w-3.5" />}
          {currentIsVideo ? "Watch full video" : many ? `View all ${media.length}` : "View photo"}
        </button>
      </div>
    </div>
  );
}

function HeroVideo({ url, playing, muted }: { url: string; playing: boolean; muted: boolean }) {
  const ref = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = muted;
    if (playing) void v.play().catch(() => undefined);
    else v.pause();
  }, [playing, muted]);
  return (
    <video
      ref={ref}
      src={videoThumbSrc(url)}
      muted={muted}
      loop
      playsInline
      preload="metadata"
      className="pointer-events-none h-full w-full object-cover"
    />
  );
}

/* ───────────────────────── Details ───────────────────────── */

function Details({
  demand,
  title,
  saved,
  boughtSlot,
  onClose,
  active,
  media,
  onOpenMedia,
}: {
  demand: DemandCardData;
  title: string;
  saved?: SavedStore;
  boughtSlot: number | null;
  onClose: () => void;
  active: boolean;
  media: string[];
  onOpenMedia: (i: number) => void;
}) {
  const [more, setMore] = React.useState(false);
  const { me, bids } = useCinemaBids(demand, boughtSlot);
  const offerSlotsEnabled = useOfferSlotsEnabled();
  const isOffer = demand.postType === "PROMOTE";
  const isOwnPost = Boolean(me && demand.author.id === me.id);
  const isOpen = demand.status === "OPEN";
  const slotsEnabled = !isOffer || offerSlotsEnabled;
  const maxSlots = demand.maxSlots ?? 3;
  const slotPrice = calculateSlotPrice(demand.budgetMax, demand.budgetMin);
  const budget = withPriceUnit(formatBudgetRange(demand.budgetMin, demand.budgetMax), demand.priceUnit);
  const typeLabel = demandTypeLabel(demand);
  const { provider, problems } = describeDemandCategory(demand.categoryProviderId, demand.categoryProblemIds);
  const providerName = provider?.name ?? demand.customProviderName ?? undefined;
  const place = serviceAreaLabel(demand, 3) ?? demand.locationName ?? demand.author.location;
  const shortPlace = place?.split(",")[0];
  const displayName = demand.author.companyName ?? demand.author.name;
  const specs = Object.entries(demand.selectedTechInputs ?? {}).filter(([, v]) => v !== null && v !== "" && v !== undefined);
  const meta = [typeLabel, providerName, shortPlace].filter(Boolean).join("  |  ");
  const long = demand.summary.length > 140;

  return (
    <div className="px-4 pt-3">
      {/* Title block */}
      <h2 className="text-[24px] font-semibold leading-7 tracking-[-0.02em]">{title}</h2>
      {meta && <p className="mt-1 text-[13px] leading-5 text-white/60">{meta}</p>}
      <p className="text-[13px] leading-5 text-white/45">
        {demand.createdAt ? `Posted ${timeAgo(demand.createdAt)}` : "Posted recently"}
        {!isOpen && " · Closed"}
      </p>

      {/* Hype line */}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
        <p className="min-w-0 truncate text-[13px] font-medium text-[#F2A93B]">
          {slotsEnabled
            ? bids.length === 0
              ? "Be the first to respond!"
              : `${bids.length} of ${maxSlots} spots taken`
            : isOffer
              ? "Open offer · chat free"
              : "Open request"}
        </p>
        <SaveButton demandId={demand.id} saved={saved} />
      </div>

      {/* Description */}
      <p className={cn("mt-3 text-[14px] leading-5 text-white/75 [overflow-wrap:anywhere]", !more && long && "line-clamp-3")}>
        {demand.summary}
      </p>
      {long && (
        <button type="button" onClick={() => setMore((m) => !m)} className="mt-0.5 text-[14px] font-semibold text-white">
          {more ? "Read less" : "View more"}
        </button>
      )}

      {/* Genre-style chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {demand.isPriority && <Chip icon={Sparkles}>Priority</Chip>}
        {demand.categoryName && <Chip icon={Tag}>{demand.categoryName}</Chip>}
        {demand.serviceOnline && <Chip>Online</Chip>}
      </div>
      {demand.tags && demand.tags.length > 0 && <TagChips tags={demand.tags} tone="dark" className="mt-2" />}

      {/* Budget row */}
      <div className="mt-4 flex h-12 items-center gap-2.5 rounded-[14px] px-3.5 ring-1 ring-inset ring-white/[0.06]" style={{ backgroundColor: SURFACE }}>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px]" style={{ backgroundColor: CINEMA_VIOLET }}>
          <Wallet className="h-3.5 w-3.5" strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{budget ? `Budget ${budget}` : "Open budget"}</span>
        <span className="flex shrink-0 items-center gap-1 text-[12px] text-white/70 [&>span]:bg-white/10 [&>span]:text-white/85">
          <CountdownBadge timelineEnd={demand.timelineEnd} />
        </span>
      </div>

      {/* What it's about: problems and specifications as cards */}
      {(problems.length > 0 || specs.length > 0) && (
        <section className="mt-7">
          <h3 className="text-[16px] font-semibold">{isOffer ? "What's offered" : "What they need"}</h3>
          <div data-swipe-zone className="no-scrollbar -mx-4 mt-3 flex snap-x scroll-pl-4 gap-2.5 overflow-x-auto px-4 pb-1">
            {problems.map((p) => (
              <InfoCard key={p.id} icon={Sparkles} title={p.title}>
                {p.tags.length > 0 ? p.tags.slice(0, 4).join(" · ") : providerName}
              </InfoCard>
            ))}
            {specs.map(([key, value]) => (
              <InfoCard key={key} icon={Clock} title={key}>
                {String(value)}
              </InfoCard>
            ))}
          </div>
        </section>
      )}

      {/* Who's involved */}
      <section className="mt-7">
        <h3 className="text-[16px] font-semibold">{isOffer ? "Provider" : "Posted by"}{bids.length > 0 ? " & responders" : ""}</h3>
        <div data-swipe-zone className="no-scrollbar -mx-4 mt-3 flex gap-5 overflow-x-auto px-4 pb-1">
          <Person
            href={demand.authorHidden ? undefined : `/u/${demand.author.id}`}
            avatar={demand.authorHidden ? null : demand.author.avatarUrl}
            name={demand.authorHidden ? "Hidden" : displayName}
            sub={demand.authorHidden ? "Take a spot to see" : isOffer ? "Provider" : "Poster"}
            tier={demand.author.trust?.[0]?.tier}
            onNavigate={onClose}
          />
          {bids.map((b) => (
            <Person
              key={b.slot}
              href={`/u/${b.bidder.id}`}
              avatar={b.bidder.avatarUrl}
              name={b.bidder.name}
              sub={`Spot ${b.slot}`}
              onNavigate={onClose}
            />
          ))}
        </div>
      </section>

      {/* Spots */}
      {slotsEnabled && (
        <section className="mt-7">
          <div className="flex items-baseline justify-between">
            <h3 className="text-[16px] font-semibold">Response spots</h3>
            <span className="text-[13px] font-medium text-[#F2A93B]">{slotPrice.credits.toLocaleString("en-IN")} credits / spot</span>
          </div>
          <div className="mt-3 rounded-[16px] p-3 ring-1 ring-inset ring-white/[0.06]" style={{ backgroundColor: SURFACE }}>
            <SlotStrip demandId={demand.id} bids={bids} maxSlots={maxSlots} budgetMax={demand.budgetMax} budgetMin={demand.budgetMin} disabled={!isOpen} />
          </div>
        </section>
      )}

      {/* Where */}
      {place && (
        <section className="mt-7">
          <h3 className="text-[16px] font-semibold">{serviceAreaLabel(demand) ? "Serves" : "Where"}</h3>
          <div className="mt-3 flex items-center gap-3 rounded-[16px] p-3.5 ring-1 ring-inset ring-white/[0.06]" style={{ backgroundColor: SURFACE }}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.07]">
              <MapPin className="h-[18px] w-[18px] text-[#9BE5A8]" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-medium">{place}</span>
              {demand.distanceKm != null && <span className="block text-[12px] text-white/55">{demand.distanceKm} km away</span>}
            </span>
          </div>
        </section>
      )}

      {isOffer && isOwnPost && <OfferInterestsPanel demandId={demand.id} onNavigate={onClose} className="mt-7" />}

      {!isOwnPost && (
        <div className="mt-7 space-y-2">
          {isRegulatedCategory(demand.categoryName, demand.subCategoryName) && (
            <FinePrint
              onDark
              d={DISCLAIMERS.regulatedAdvice}
              strong={isHealthCategory(demand.categoryName, demand.subCategoryName) ? DISCLAIMERS.emergency.body : undefined}
            />
          )}
          <FinePrint onDark d={DISCLAIMERS.verifyBeforeHire} />
        </div>
      )}

      {/* Last section, as in the reference: every photo and video stacked as a poster wall */}
      {media.length > 0 && (
        <section className="mt-7">
          <h3 className="text-[16px] font-semibold">Photos and videos</h3>
          <MediaStack media={media} onOpen={onOpenMedia} />
        </section>
      )}

      <Link
        href={`/demands/${demand.id}`}
        onClick={onClose}
        className="press mt-5 flex h-12 w-full items-center justify-center gap-1 rounded-[14px] bg-white/[0.07] text-[15px] font-semibold ring-1 ring-inset ring-white/[0.08]"
      >
        Open full post page <ChevronRight className="h-4 w-4" />
      </Link>

      {/* Counts a view only for the post on screen; only the poster sees the numbers. */}
      {active && <DemandStatsPanel demandId={demand.id} openedFromCard tone="glass" className="mt-5" />}
    </div>
  );
}

/**
 * A post's media stacked as a poster wall: the first one big on the left, the
 * next two stacked beside it, then up to three in a row underneath. Past six,
 * the last tile says how many more there are. Fewer items fall back to
 * simpler rows so there are never empty holes.
 */
function MediaStack({ media, onOpen }: { media: string[]; onOpen: (i: number) => void }) {
  const shown = media.slice(0, 6);
  const extra = media.length - shown.length;
  const tile = (i: number, className: string) => (
    <MediaTile key={i} url={shown[i]!} index={i} more={i === shown.length - 1 && extra > 0 ? extra : 0} onOpen={onOpen} className={className} />
  );

  if (shown.length === 1) return <div className="mt-3">{tile(0, "aspect-[4/3] w-full")}</div>;
  if (shown.length === 2) return <div className="mt-3 grid grid-cols-2 gap-1.5">{[0, 1].map((i) => tile(i, "aspect-[3/4]"))}</div>;

  const rest = shown.slice(3);
  return (
    <div className="mt-3 space-y-1.5">
      <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
        {tile(0, "col-span-2 row-span-2")}
        {tile(1, "aspect-square")}
        {tile(2, "aspect-square")}
      </div>
      {rest.length > 0 && (
        <div className={cn("grid gap-1.5", rest.length === 1 ? "grid-cols-1" : rest.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
          {rest.map((_, n) => tile(3 + n, rest.length === 1 ? "aspect-[2/1]" : "aspect-square"))}
        </div>
      )}
    </div>
  );
}

function MediaTile({
  url,
  index,
  more,
  onOpen,
  className,
}: {
  url: string;
  index: number;
  more: number;
  onOpen: (i: number) => void;
  className?: string;
}) {
  const video = isVideoUrl(url);
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      aria-label={more ? `Show all, ${more} more` : `Open ${video ? "video" : "photo"} ${index + 1}`}
      className={cn("press relative block overflow-hidden rounded-[10px] bg-white/[0.06] ring-1 ring-inset ring-white/[0.06]", className)}
    >
      {video ? (
        <video src={videoThumbSrc(url)} muted playsInline preload="metadata" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full select-none object-cover" />
      )}
      {video && !more && (
        <span className="absolute bottom-1.5 left-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/55 backdrop-blur-md">
          <Play className="h-3 w-3 fill-white" />
        </span>
      )}
      {more > 0 && (
        <span className="absolute inset-0 grid place-items-center bg-black/55 text-[18px] font-semibold backdrop-blur-[2px]">+{more}</span>
      )}
    </button>
  );
}

function Chip({ icon: Icon, children }: { icon?: typeof Tag; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1 rounded-[8px] bg-white/[0.06] px-2 py-1 text-[12px] font-medium text-white/80 ring-1 ring-inset ring-white/[0.06]">
      {Icon && <Icon className="h-3 w-3" strokeWidth={2.2} />}
      {children}
    </span>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: typeof Tag; title: string; children?: React.ReactNode }) {
  return (
    <div
      className="flex w-[150px] shrink-0 snap-start flex-col rounded-[16px] p-3 ring-1 ring-inset ring-white/[0.07]"
      style={{ background: `linear-gradient(160deg, #2C2933, ${SURFACE} 60%)` }}
    >
      <Icon className="h-6 w-6 text-[#D8B26A]" strokeWidth={1.8} />
      <p className="mt-3 line-clamp-2 text-[14px] font-semibold leading-[18px]">{title}</p>
      {children && <p className="mt-1.5 line-clamp-4 text-[12px] leading-4 text-white/60">{children}</p>}
    </div>
  );
}

function Person({
  href,
  avatar,
  name,
  sub,
  tier,
  onNavigate,
}: {
  href?: string;
  avatar: string | null;
  name: string;
  sub: string;
  tier?: Parameters<typeof TierMark>[0]["tier"];
  onNavigate: () => void;
}) {
  const body = (
    <>
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" className="h-10 w-10 shrink-0 rounded-full bg-white/10 object-cover" />
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-[13px] font-semibold text-white/80">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className="block max-w-[110px] truncate text-[13px] font-medium">
          {name}
          {tier && <TierMark tier={tier} className="ml-1 align-middle" />}
        </span>
        <span className="block text-[12px] text-white/50">{sub}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} onClick={onNavigate} className="press flex shrink-0 items-center gap-2.5">
      {body}
    </Link>
  ) : (
    <div className="flex shrink-0 items-center gap-2.5">{body}</div>
  );
}

function SaveButton({ demandId, saved }: { demandId: string; saved?: SavedStore }) {
  const [local, setLocal] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const on = saved ? saved.has(demandId) : local;
  const set = (v: boolean) => (saved ? saved.set(demandId, v) : setLocal(v));
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={busy}
      onClick={async () => {
        void haptic("light");
        setBusy(true);
        set(!on);
        try {
          const res = await fetch(on ? `/api/bookmarks?demandId=${encodeURIComponent(demandId)}` : "/api/bookmarks", {
            method: on ? "DELETE" : "POST",
            headers: { "Content-Type": "application/json" },
            body: on ? undefined : JSON.stringify({ demandId }),
          });
          if (res.status === 401) {
            set(on);
            toast.info("Log in to save posts.");
            return;
          }
          if (!res.ok) throw new Error(String(res.status));
          toast.success(on ? "Removed from saved" : "Saved");
        } catch {
          set(on);
          toast.error("Couldn't save. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
      className={cn(
        "press flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium ring-1 ring-inset transition-colors disabled:opacity-60",
        on ? "bg-white text-[#17161B] ring-white" : "ring-white/25",
      )}
    >
      <Bookmark className={cn("h-3.5 w-3.5", on && "fill-current")} strokeWidth={2.2} />
      {on ? "Saved" : "Save"}
    </button>
  );
}

function DetailsSkeleton({ summary, title }: { summary?: string; title?: string }) {
  return (
    <div className="px-4 pt-3" aria-busy="true">
      {title ? <p className="text-[24px] font-semibold leading-7 tracking-[-0.02em]">{title}</p> : <div className="h-7 w-2/5 animate-pulse rounded-[8px] bg-white/10" />}
      <div className="mt-2 h-3.5 w-3/5 animate-pulse rounded-[6px] bg-white/[0.07]" />
      <div className="mt-1.5 h-3.5 w-2/5 animate-pulse rounded-[6px] bg-white/[0.07]" />
      <div className="mt-4 h-px bg-white/[0.07]" />
      {summary ? (
        <p className="mt-3 line-clamp-3 text-[14px] leading-5 text-white/75">{summary}</p>
      ) : (
        <div className="mt-3 space-y-1.5">
          <div className="h-3.5 w-full animate-pulse rounded-[6px] bg-white/[0.07]" />
          <div className="h-3.5 w-4/5 animate-pulse rounded-[6px] bg-white/[0.07]" />
        </div>
      )}
      <div className="mt-5 h-12 animate-pulse rounded-[14px] bg-white/[0.06]" />
      <div className="mt-7 flex gap-2.5">
        <div className="h-36 w-[150px] animate-pulse rounded-[16px] bg-white/[0.06]" />
        <div className="h-36 w-[150px] animate-pulse rounded-[16px] bg-white/[0.06]" />
      </div>
    </div>
  );
}

/* ───────────────────────── Gallery ───────────────────────── */

/**
 * Every photo and video of one post, full screen: the open one in the middle
 * over a blurred copy of itself, "‹ 2/6 ›" under it, and a thumbnail strip.
 */
function Gallery({
  media,
  title,
  index,
  onIndex,
  onClose,
}: {
  media: string[];
  title: string;
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const open = index !== null && media[index] !== undefined;
  const fromScroll = React.useRef(false);

  // Jump the stage to the picked item (not when the user scrolled there themselves).
  React.useLayoutEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (el && !fromScroll.current) el.scrollTo({ left: index! * el.clientWidth, behavior: el.scrollLeft === 0 && index === 0 ? "auto" : "smooth" });
    fromScroll.current = false;
    const thumb = stripRef.current?.children[index!] as HTMLElement | undefined;
    thumb?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [open, index]);

  React.useLayoutEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (el) el.scrollLeft = index! * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex(Math.min(media.length - 1, index! + 1));
      else if (e.key === "ArrowLeft") onIndex(Math.max(0, index! - 1));
      else return;
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, index, media.length, onClose, onIndex]);

  if (!open) return null;
  const current = media[index!]!;

  return <>{createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${title}: photos and videos`}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25, ease: EASE }}
      className={cn(duskSans.variable, "fixed inset-0 z-[120] flex flex-col overflow-hidden bg-[#0E0D12] text-white [font-family:var(--font-dusk)]")}
    >
      {!isVideoUrl(current) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img aria-hidden src={current} alt="" className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-35 blur-3xl" />
      )}
      <div className="relative z-10 flex items-center gap-3 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="press grid h-9 w-9 place-items-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15 backdrop-blur-md"
        >
          <ChevronDown className="h-5 w-5" strokeWidth={2.25} />
        </button>
        <p className="min-w-0 truncate text-[15px] font-semibold">Photos &amp; videos</p>
      </div>

      <div
        ref={stageRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== index && i >= 0 && i < media.length) {
            fromScroll.current = true;
            onIndex(i);
          }
        }}
        className="no-scrollbar relative z-10 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {media.map((url, i) => (
          <div key={url + i} className="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center px-6">
            {isVideoUrl(url) ? (
              <GalleryVideo url={url} playing={i === index} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt=""
                draggable={false}
                className="max-h-full max-w-full select-none rounded-[10px] object-contain shadow-[0_24px_60px_-20px_rgb(0_0_0/0.9)]"
              />
            )}
          </div>
        ))}
      </div>

      <div className="relative z-10 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3">
        <div className="flex items-center justify-center gap-2 text-[13px] font-medium tabular-nums text-white/85">
          <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => onIndex(index! - 1)} className="press grid h-7 w-7 place-items-center disabled:opacity-30">
            <ChevronLeft className="h-4 w-4" />
          </button>
          {index! + 1}/{media.length}
          <button
            type="button"
            aria-label="Next"
            disabled={index === media.length - 1}
            onClick={() => onIndex(index! + 1)}
            className="press grid h-7 w-7 place-items-center disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div ref={stripRef} className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4 py-1">
          {media.map((url, i) => (
            <button
              key={url + i}
              type="button"
              onClick={() => onIndex(i)}
              aria-label={`Show ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative h-[60px] w-[46px] shrink-0 overflow-hidden rounded-[8px] ring-2 transition-[box-shadow,opacity] duration-200",
                i === index ? "opacity-100 ring-white" : "opacity-60 ring-transparent",
              )}
            >
              {isVideoUrl(url) ? (
                <>
                  <video src={videoThumbSrc(url)} muted playsInline preload="metadata" className="pointer-events-none h-full w-full object-cover" />
                  <Play className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 fill-white" />
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt="" className="h-full w-full object-cover" />
              )}
            </button>
          ))}
        </div>
      </div>
    </motion.div>,
    document.body,
  )}</>;
}

function GalleryVideo({ url, playing }: { url: string; playing: boolean }) {
  const ref = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) void v.play().catch(() => undefined);
    else v.pause();
  }, [playing]);
  return <video ref={ref} src={url} controls playsInline className="max-h-full max-w-full rounded-[10px]" />;
}
