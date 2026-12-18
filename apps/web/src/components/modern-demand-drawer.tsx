"use client";

import { confirmSpotTerms } from "@/components/purpose-consent";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { animate, motion, useMotionValue } from "motion/react";
import {
  Check,
  ChevronRight,
  Clock,
  Hand,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  HandCoins,
  Play,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { DemandCardData } from "@/components/demand-card";
import { CountdownBadge } from "@/components/countdown-badge";
import { PriorityBadge } from "@/components/priority-badge";
import { FinePrint } from "@/components/ui/fine-print";
import { DISCLAIMERS, isHealthCategory, isRegulatedCategory } from "@/lib/disclaimers";
import { SlotStrip } from "@/components/slot-strip";
import { TierMark } from "@/components/tier-mark";
import { TagChips } from "@/components/category-flow/chips";
import { DemandStatsPanel } from "@/components/demand-stats-panel";
import { ScreenshotGuard } from "@/components/screenshot-guard";
import { CreditPaymentDrawer, type PaymentInvoice } from "@/components/credit-payment-drawer";
import { MakeOfferDrawer } from "@/components/make-offer-drawer";
import { ShowInterestSheet } from "@/components/show-interest-sheet";
import { OfferInterestsPanel } from "@/components/interested-people";
import { describeDemandCategory } from "@/lib/category-selection";
import { useOfferSlotsEnabled } from "@/lib/use-platform-settings";
import { demandTypeLabel } from "@/lib/demand-type";
import { formatBudgetRange } from "@/lib/money";
import { withPriceUnit } from "@/lib/price-units";
import { serviceAreaLabel } from "@/lib/service-area";
import { calculateSlotPrice } from "@/lib/slot-pricing";
import { cn } from "@/lib/utils";
import { AuroraSlider } from "@/components/ui/aurora-slider";
import { MediaViewer, type ViewerItem } from "@/components/chat/media-viewer";
import type { CreditAuth } from "@/lib/validation/tpin";
import { SheetGlass } from "@/components/ui/apple-glass";

const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

const SPRING = { type: "spring", stiffness: 380, damping: 38, mass: 0.9 } as const;
const EXIT = { duration: 0.26, ease: [0.32, 0.72, 0, 1] } as const;
/** Share of the screen height the drawer fills, half open and fully open. */
const HALF_RATIO = 0.52;
const FULL_RATIO = 0.94;
/** Movement (px) before a touch counts as a drag rather than a tap. */
const SLOP = 6;

function drawerSizes() {
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  return { half: Math.round(vh * HALF_RATIO), full: Math.round(vh * FULL_RATIO) };
}

type Snap = "half" | "full";

interface ModernDemandDrawerProps {
  demand: DemandCardData;
  open: boolean;
  onClose: () => void;
}

/**
 * Modern Pinterest-style demand drawer:
 * - Half-open: first image straddles the top edge of the drawer (~60-65% outside, ~35-40% inside)
 *   over a blurred liquid-glass backdrop, with top-left X and top-right ... buttons.
 * - Full-open (swipe up): expands to full width and ~94% height, and the first image
 *   moves inside the drawer alongside the other media attachments.
 * - Uses genuine translucent liquid glass CSS (-webkit-backdrop-filter + backdrop-filter)
 *   so it renders properly on both laptop Chromium and iPhone PWA.
 * - Fixed bottom bar with Grab Spot / Chat + Make Offer buttons.
 */
export function ModernDemandDrawer({ demand, open, onClose }: ModernDemandDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(open);
  const [snap, setSnapState] = useState<Snap>("half");
  const [purchasing, setPurchasing] = useState(false);
  const [boughtSlot, setBoughtSlot] = useState<number | null>(null);
  const [openingChat, setOpeningChat] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [interestOpen, setInterestOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const router = useRouter();
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  /** Drawer height in px. Driven by springs and the finger, never by a CSS transition. */
  const height = useMotionValue(drawerSizes().half);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const justDragged = useRef(false);

  useEffect(() => setMounted(true), []);

  const setSnap = useCallback(
    (target: Snap) => {
      setSnapState(target);
      animate(height, drawerSizes()[target], SPRING);
      animate(y, 0, SPRING);
    },
    [height, y],
  );

  useEffect(() => {
    if (open) {
      setVisible(true);
      setSnapState("half");
      height.set(drawerSizes().half);
      y.set(typeof window !== "undefined" ? window.innerHeight : 800);
      const ctrl = animate(y, 0, SPRING);
      return () => ctrl.stop();
    }
    if (!visible) return;
    const ctrl = animate(y, typeof window !== "undefined" ? window.innerHeight : 800, EXIT);
    ctrl.then(() => setVisible(false));
    return () => ctrl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Rotation / browser bars: keep the height right.
  useEffect(() => {
    if (!visible) return;
    const onResize = () => height.set(drawerSizes()[snapRef.current]);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [visible, height]);

  // Drag: the drawer follows the finger (half <-> full, and down to close), then
  // springs to where the swipe was heading. Native listeners so a drag can stop
  // the page behind from scrolling.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!visible || !sheet) return;
    type G = {
      x0: number; y0: number; origin: number; extent0: number; startSnap: Snap;
      mode: "pending" | "drag" | "native"; lastY: number; lastT: number; v: number;
    };
    let g: G | null = null;

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) { g = null; return; }
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("[data-sheet-no-drag], input[type='range'], [data-zoomable]")) { g = null; return; }
      const t = e.touches[0]!;
      height.stop();
      y.stop();
      g = {
        x0: t.clientX, y0: t.clientY, origin: t.clientY, extent0: height.get() - y.get(),
        startSnap: snapRef.current, mode: "pending", lastY: t.clientY, lastT: e.timeStamp, v: 0,
      };
    };

    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!g || !t || g.mode === "native") return;
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (g.mode === "pending") {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
        if (Math.abs(dx) > Math.abs(dy)) { g.mode = "native"; return; } // sliders, carousels
        const sc = scrollRef.current;
        const canScroll = !!sc && snapRef.current === "full" && sc.scrollHeight > sc.clientHeight + 1;
        // Expanded: the content scrolls first; only a pull down from its top moves the drawer.
        if (canScroll && (dy < 0 || sc!.scrollTop > 0)) { g.mode = "native"; return; }
        g.mode = "drag";
        g.origin = t.clientY;
        g.lastY = t.clientY;
        g.lastT = e.timeStamp;
      }
      const { half, full } = drawerSizes();
      let extent = g.extent0 - (t.clientY - g.origin);
      if (extent > full) extent = full + (extent - full) * 0.2; // rubber band past full
      if (extent >= half) {
        height.set(extent);
        y.set(0);
      } else {
        height.set(half);
        y.set(half - extent);
      }
      const dt = Math.max(1, e.timeStamp - g.lastT);
      g.v = g.v * 0.6 + ((t.clientY - g.lastY) / dt) * 0.4;
      g.lastY = t.clientY;
      g.lastT = e.timeStamp;
      if (e.cancelable) e.preventDefault();
    };

    const onEnd = () => {
      const cur = g;
      g = null;
      if (!cur || cur.mode !== "drag") return;
      justDragged.current = true;
      window.setTimeout(() => (justDragged.current = false), 60);
      const { half, full } = drawerSizes();
      const extent = height.get() - y.get();
      const projected = extent - cur.v * 180;
      if (projected < half * 0.62 && !(cur.startSnap === "full" && extent >= half * 0.85)) {
        onCloseRef.current();
        return;
      }
      setSnap(projected > (half + full) / 2 ? "full" : "half");
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
    };
  }, [visible, height, y, setSnap]);

  // Close the media viewer along with the drawer.
  useEffect(() => {
    if (!open) setViewerIndex(null);
  }, [open]);

  useEffect(() => {
    if (!visible || !open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // Escape closes the media viewer first, not the drawer under it.
      if (e.key === "Escape" && viewerIndex === null) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [visible, open, onClose, viewerIndex]);

  const me = session?.user;
  const bids =
    boughtSlot !== null && me && !demand.bids.some((b) => b.bidder.id === me.id)
      ? [...demand.bids, { slot: boughtSlot, bidder: { id: me.id, name: me.name ?? "You", avatarUrl: me.image ?? null } }]
      : demand.bids;

  const alreadyHolds = Boolean(me && bids.some((b) => b.bidder.id === me.id));
  const offerSlotsEnabled = useOfferSlotsEnabled();
  const slotsEnabled = demand.postType !== "PROMOTE" || offerSlotsEnabled;
  const maxSlots = demand.maxSlots ?? 3;
  const isFilled = bids.length >= maxSlots;
  const isOpen = demand.status === "OPEN";
  const slotPrice = calculateSlotPrice(demand.budgetMax, demand.budgetMin);
  const isOffer = demand.postType === "PROMOTE";
  const isOwnPost = Boolean(me && demand.author.id === me.id);
  // Offer posts can be chatted with directly when the provider is visible.
  const canDirectChat = isOffer && !demand.authorHidden && Boolean(demand.author.id);

  // Has the viewer already shown interest in this offer? (Button reads "Interested" then.)
  const { data: myInterest } = useQuery({
    queryKey: ["my-offer-interest", demand.id],
    queryFn: async () => {
      const res = await fetch(`/api/demands/${demand.id}/interest`);
      if (!res.ok) return null;
      const data = (await res.json()) as { mine?: { updatedAt: string } | null };
      return data.mine ?? null;
    },
    enabled: open && isOffer && !isOwnPost && Boolean(me) && canDirectChat,
    staleTime: 60_000,
  });

  const budgetLabel = withPriceUnit(formatBudgetRange(demand.budgetMin, demand.budgetMax), demand.priceUnit);
  const displayName = demand.author.companyName ?? demand.author.name;
  const { provider, problems } = describeDemandCategory(demand.categoryProviderId, demand.categoryProblemIds);
  const providerName = provider?.name ?? demand.customProviderName ?? undefined;
  const typeLabel = demandTypeLabel(demand);

  const coverUrl = demand.mediaUrls?.[0];
  const hasMedia = Boolean(demand.mediaUrls && demand.mediaUrls.length > 0);
  const viewerItems: ViewerItem[] = (demand.mediaUrls ?? []).map((url, i) => ({
    id: `${i}:${url}`,
    url,
    contentType: isVideoUrl(url) ? "video/mp4" : "image/*",
    meta: demand.summary,
  }));

  function handleGrabSpot() {
    if (!me) {
      toast.info("Log in to take a response spot.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return;
    }
    void confirmSpotTerms(demand.id, isOffer).then((ok) => ok && setPurchasing(true));
  }

  function requestSlot(auth: CreditAuth) {
    return fetch(`/api/demands/${demand.id}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ auth }),
    });
  }

  // After "Done" on the receipt, take them to the post's full details page
  // (the "View invoice" button goes to the invoice instead).
  function handleSlotPaid(data: { slot: number }, toInvoice: boolean) {
    setBoughtSlot(data.slot);
    setPurchasing(false);
    for (const key of ["demands-feed", "demands-deck", "niche-demands", "bookmarks"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    if (toInvoice) {
      router.refresh();
      return;
    }
    onClose();
    router.push(`/demands/${demand.id}`);
  }

  /** Opens the chat that came with this post's response spot. Resolves whether it worked. */
  async function handleChat(): Promise<boolean> {
    if (openingChat) return false;
    setOpeningChat(true);
    try {
      const res = await fetch(`/api/demands/${demand.id}/conversation`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not open this chat.");
        return false;
      }
      onClose();
      router.push(`/chats/${data.conversation.id}`);
      return true;
    } catch {
      toast.error("Could not open chat.");
      return false;
    } finally {
      setOpeningChat(false);
    }
  }

  /** Offer posts: a direct chat with the provider, no response spot needed. */
  async function handleDirectChat(): Promise<boolean> {
    if (!me) {
      toast.info("Log in to chat with this provider.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return false;
    }
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: demand.author.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.conversation?.id) {
        toast.error(data?.error?.message ?? "Could not open this chat.");
        return false;
      }
      onClose();
      router.push(`/chats/${data.conversation.id}`);
      return true;
    } catch {
      toast.error("Could not open chat.");
      return false;
    }
  }

  function handleShowInterest() {
    if (!me) {
      toast.info("Log in to show interest in this offer.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return;
    }
    setInterestOpen(true);
  }

  function handleInterestSent(conversationId: string) {
    setInterestOpen(false);
    queryClient.setQueryData(["my-offer-interest", demand.id], { updatedAt: new Date().toISOString() });
    onClose();
    router.push(`/chats/${conversationId}`);
  }

  function handleMakeOffer() {
    if (!me) {
      toast.info("Log in and take a spot first to make an offer.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return;
    }
    if (!alreadyHolds) {
      toast.info("Grab a spot first to send an offer.");
      void confirmSpotTerms(demand.id, isOffer).then((ok) => ok && setPurchasing(true));
      return;
    }
    setOfferOpen(true);
  }

  if (!mounted || !visible) return null;

  const isFull = snap === "full";

  return <>{createPortal(
    <>
      {/* Backdrop with blurred cover image behind */}
      <motion.div
        aria-hidden
        className="fixed inset-0 z-[55] overflow-hidden bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
      >
        {coverUrl && !isVideoUrl(coverUrl) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-70 blur-xl"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/55" />
      </motion.div>

      {/* Top corner liquid-glass action buttons (matching Pinterest reference) */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[58] mx-auto flex max-w-md items-center justify-between px-4"
        style={{ paddingTop: "max(env(safe-area-inset-top), 1rem)" }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="liquid-glass-btn pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full text-white transition active:scale-90 light:text-neutral-900"
        >
          <X className="h-5 w-5" />
        </button>

        <Link
          href={`/demands/${demand.id}`}
          onClick={onClose}
          aria-label="Full post details"
          className="liquid-glass-btn pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full text-white transition active:scale-90 light:text-neutral-900"
        >
          <MoreHorizontal className="h-5 w-5" />
        </Link>
      </div>

      {/* Main Drawer Container */}
      <motion.div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={demand.summary}
        data-app-sheet=""
        data-snap={snap}
        onClickCapture={(e) => {
          // A drag ends with a click on whatever was under the finger: swallow it.
          if (justDragged.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        style={{
          y,
          height,
          // Only the corners ease between states: they repaint, they don't relayout.
          transition: "border-radius 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        className={cn(
          // Liquid glass: see .liquid-glass-sheet in globals.css. Same side gap in
          // both states, so the glass layer below never has to be rebuilt mid-drag.
          "liquid-glass-sheet fixed inset-x-1.5 bottom-0 z-[60] mx-auto mb-1.5 flex max-w-md flex-col text-white outline-none will-change-transform light:text-neutral-900",
          isFull ? "rounded-[44px]" : "rounded-[40px]",
        )}
      >
        {/* The glass is sized to the fully open drawer and clipped to the drawer's
            shape: its refraction map is built once, not on every frame the
            drawer grows or shrinks. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-[2] overflow-hidden rounded-[inherit]">
          <SheetGlass height={`${FULL_RATIO * 100}dvh`} />
        </div>

        {/* Peeking First Image (half mode only: ~60-65% outside above drawer, ~35-40% inside drawer) */}
        {!isFull && coverUrl && (
          <button
            type="button"
            onClick={() => setViewerIndex(0)}
            aria-label="View photo"
            className="pointer-events-auto absolute left-1/2 z-20 -translate-x-1/2 cursor-pointer overflow-hidden rounded-[18px] shadow-[0_18px_45px_rgba(0,0,0,0.65)] ring-1 ring-white/25 transition-all duration-300 light:ring-black/20"
            style={{
              width: "136px",
              height: "200px",
              top: "-126px", // 126/200 = 63% outside, 74/200 = 37% inside!
            }}
          >
            {isVideoUrl(coverUrl) ? (
              <video src={coverUrl} className="h-full w-full object-cover" muted playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt="" className="h-full w-full object-cover" />
            )}
          </button>
        )}

        {/* Drag handle & expand toggle */}
        <button
          type="button"
          onClick={() => setSnap(isFull ? "half" : "full")}
          aria-label={isFull ? "Collapse drawer" : "Expand drawer"}
          className="relative z-10 mx-auto flex h-7 w-20 shrink-0 items-center justify-center pt-1"
        >
          <span className="block h-1.5 w-11 rounded-full bg-white/40 light:bg-black/[0.24]" />
        </button>

        <ScreenshotGuard className="flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollRef}
            className={cn(
              "min-h-0 flex-1 space-y-5 px-4 pb-6 overscroll-contain",
              !isFull && coverUrl ? "pt-[76px]" : "pt-2",
              isFull ? "overflow-y-auto" : "overflow-hidden",
            )}
          >
            {/* ── Author block ── */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {demand.author.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={demand.author.avatarUrl}
                    alt={displayName}
                    className="h-11 w-11 shrink-0 rounded-full bg-white/[0.08] object-cover light:bg-black/5"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-sm font-semibold text-brand-400">
                    {displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[17px] font-semibold tracking-[-0.01em] text-white light:text-neutral-900">
                    {displayName}
                    <TierMark tier={demand.author.trust?.[0]?.tier} className="ml-1.5 align-middle" />
                  </p>
                  <p className="truncate text-[13px] text-[#EBEBF5]/65 light:text-[#3C3C43]/65">
                    {demand.authorHidden ? "Take a response spot to see who posted" : demand.author.name}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 [&>span]:bg-white/15 [&>span]:text-white/90 light:[&>span]:bg-black/[0.09] light:[&>span]:text-black/90">
                {demand.isPriority && <PriorityBadge postType={demand.postType} />}
                <CountdownBadge timelineEnd={demand.timelineEnd} />
              </div>
            </div>

            {/* ── Category + summary ── */}
            <div>
              {typeLabel && <p className="mb-1 text-[13px] font-semibold text-white/85 light:text-black/85">{typeLabel}</p>}
              {demand.subCategoryName && (
                <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-brand-400">
                  {demand.categoryName ? `${demand.categoryName} › ${demand.subCategoryName}` : demand.subCategoryName}
                  {providerName && ` › ${providerName}`}
                </p>
              )}
              <p className="text-[20px] font-semibold leading-[1.3] tracking-[-0.015em] text-white light:text-neutral-900">
                {demand.summary}
              </p>
              {problems.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {problems.map((problem) => (
                    <li key={problem.id} className="text-[14px] text-white/80 light:text-black/80">
                      {problem.title}
                      <TagChips tags={problem.tags} tone="dark" className="mt-1" />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {demand.tags && demand.tags.length > 0 && <TagChips tags={demand.tags} tone="dark" />}

            {/* ── All media inside drawer when expanded (full mode), or remaining media in half mode ── */}
            {isFull && hasMedia && (
              <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-[16px]">
                {demand.mediaUrls!.map((url, i) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setViewerIndex(i)}
                    aria-label={`View attachment ${i + 1}`}
                    className="relative aspect-square overflow-hidden rounded-[10px] bg-white/[0.08] transition active:scale-[0.97] light:bg-black/5"
                  >
                    {isVideoUrl(url) ? (
                      <>
                        <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <Play className="h-6 w-6 fill-white text-white light:fill-neutral-900 light:text-neutral-900" />
                        </span>
                      </>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={`Attachment ${i + 1}`} className="h-full w-full object-cover" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* ── Details: inset grouped list ── */}
            <div>
              <p className="mb-1.5 px-4 text-[13px] uppercase tracking-[0.02em] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">Details</p>
              <div className="divide-y divide-white/10 overflow-hidden rounded-[14px] bg-white/[0.08] light:divide-black/10 light:bg-black/5">
                {budgetLabel && (
                  <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                    <span className="flex items-center gap-2.5 text-white light:text-neutral-900">
                      <Wallet className="h-4 w-4 text-[#30D158]" /> Budget
                    </span>
                    <span className="text-[#EBEBF5]/70 light:text-[#3C3C43]/70">{budgetLabel}</span>
                  </div>
                )}
                {(serviceAreaLabel(demand) || demand.locationName || demand.author.location) && (
                  <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                    <span className="flex shrink-0 items-center gap-2.5 text-white light:text-neutral-900">
                      <MapPin className="h-4 w-4 text-brand-400" /> {serviceAreaLabel(demand) ? "Serves" : "Location"}
                    </span>
                    <span className="truncate text-[#EBEBF5]/70 light:text-[#3C3C43]/70">
                      {serviceAreaLabel(demand, 3) ?? demand.locationName ?? demand.author.location}
                    </span>
                  </div>
                )}
                {demand.createdAt && (
                  <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                    <span className="flex items-center gap-2.5 text-white light:text-neutral-900">
                      <Clock className="h-4 w-4 text-[#FF9F0A]" /> Posted
                    </span>
                    <span className="text-[#EBEBF5]/70 light:text-[#3C3C43]/70">{new Date(demand.createdAt).toLocaleDateString()}</span>
                  </div>
                )}
                {!isOpen && (
                  <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                    <span className="flex items-center gap-2.5 text-white light:text-neutral-900">
                      <Clock className="h-4 w-4 text-[#EBEBF5]/60 light:text-[#3C3C43]/60" /> Status
                    </span>
                    <span className="text-[#EBEBF5]/60 light:text-[#3C3C43]/60">Closed</span>
                  </div>
                )}
              </div>
            </div>

            {/* ── Tech inputs ── */}
            {demand.selectedTechInputs && Object.keys(demand.selectedTechInputs).length > 0 && (
              <div>
                <p className="mb-1.5 px-4 text-[13px] uppercase tracking-[0.02em] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">Specifications</p>
                <dl className="divide-y divide-white/10 overflow-hidden rounded-[14px] bg-white/[0.08] light:divide-black/10 light:bg-black/5">
                  {Object.entries(demand.selectedTechInputs).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                      <dt className="text-white light:text-neutral-900">{k}</dt>
                      <dd className="text-right text-[#EBEBF5]/70 light:text-[#3C3C43]/70">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* ── Bids & slot strip ── */}
            {slotsEnabled && (
              <div>
                <div className="mb-1.5 flex items-center justify-between px-4">
                  <p className="text-[13px] uppercase tracking-[0.02em] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">
                    Bids · {bids.length} of {maxSlots}
                  </p>
                  <span className="text-[13px] font-semibold text-[#FF9F0A]">
                    {slotPrice.credits.toLocaleString("en-IN")} credits / slot
                  </span>
                </div>
                <div className="rounded-[14px] bg-white/[0.08] p-3 light:bg-black/5">
                  <SlotStrip
                    demandId={demand.id}
                    bids={bids}
                    maxSlots={maxSlots}
                    budgetMax={demand.budgetMax}
                    budgetMin={demand.budgetMin}
                    disabled={!isOpen}
                  />
                </div>
              </div>
            )}

            {/* ── The provider's own offer: who showed interest ── */}
            {isOffer && isOwnPost && <OfferInterestsPanel demandId={demand.id} onNavigate={onClose} />}

            {/* Disclaimers #10 (legal / finance / health) and #3, as footnotes */}
            {!isOwnPost && (
              <div className="space-y-2">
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

            {/* ── View full post details link ── */}
            <Link
              href={`/demands/${demand.id}`}
              onClick={onClose}
              className={cn(
                "flex h-[48px] w-full items-center justify-center gap-1 rounded-[14px] bg-white/[0.1] text-[15px] font-semibold text-white transition active:opacity-70 light:bg-black/[0.06] light:text-neutral-900",
                !isOpen && "pointer-events-none opacity-40",
              )}
            >
              View Full Post Details <ChevronRight className="h-4 w-4" />
            </Link>

            {/* Recorded for every viewer; only the poster sees the numbers. */}
            <DemandStatsPanel demandId={demand.id} openedFromCard tone="glass" />
          </div>

          {/* ── Fixed bottom bar: slide to grab a spot (requests) or swipe to chat (offers / held spots) + Make Offer ── */}
          {isOpen && !isOwnPost && (alreadyHolds || canDirectChat || slotsEnabled) && (
            <div className="shrink-0 border-t border-white/15 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 light:border-black/15">
              <div className="flex items-center gap-2.5">
                {alreadyHolds || canDirectChat ? (
                  <AuroraSlider
                    className="min-w-0 flex-1"
                    label="Swipe to chat"
                    icon={<MessageCircle className="h-5 w-5" strokeWidth={2.4} />}
                    workingLabel="Opening chat…"
                    doneLabel="Chat open"
                    onComplete={alreadyHolds ? handleChat : handleDirectChat}
                  />
                ) : (
                  <AuroraSlider
                    className="min-w-0 flex-1"
                    label="Grab a spot"
                    detail={`${slotPrice.credits.toLocaleString("en-IN")} credits`}
                    stackDetail
                    icon={<Wallet className="h-5 w-5" strokeWidth={2.4} />}
                    workingLabel="Opening checkout…"
                    disabled={isFilled}
                    disabledLabel="Spots filled"
                    onComplete={() => {
                      handleGrabSpot();
                      return null;
                    }}
                  />
                )}

                {isOffer && canDirectChat ? (
                  <button
                    type="button"
                    onClick={handleShowInterest}
                    aria-label={myInterest ? "Interested, send another message" : "Show interest"}
                    title={myInterest ? "Interested" : "Show interest"}
                    className={cn(
                      "relative flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full transition active:scale-[0.94]",
                      myInterest
                        ? "border border-white/15 bg-white/[0.08] text-white light:border-black/15 light:bg-black/5 light:text-neutral-900"
                        : "bg-brand-600 text-white shadow-[0_6px_18px_rgba(10,132,255,0.4)]",
                    )}
                  >
                    <Hand className="h-5 w-5" strokeWidth={2.2} />
                    {myInterest && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#30D158] text-black ring-2 ring-[#121214]">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                ) : (
                <button
                  type="button"
                  onClick={handleMakeOffer}
                  aria-label="Make offer"
                  className={cn(
                    "flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full transition active:scale-[0.94]",
                    alreadyHolds
                      ? "bg-brand-600 text-white shadow-[0_6px_18px_rgba(10,132,255,0.4)]"
                      : "border border-white/15 bg-white/[0.08] text-white/85 light:border-black/15 light:bg-black/5 light:text-black/85",
                  )}
                >
                  <HandCoins className="h-5 w-5" />
                </button>
                )}
              </div>
            </div>
          )}
        </ScreenshotGuard>
      </motion.div>

      <CreditPaymentDrawer<{ invoice: PaymentInvoice; slot: number }>
        open={purchasing}
        onClose={() => setPurchasing(false)}
        title="Take a response spot on this request"
        items={[{ label: "1 response spot", credits: slotPrice.credits }]}
        request={requestSlot}
        onDone={handleSlotPaid}
      />

      {isOffer && (
        <ShowInterestSheet
          open={interestOpen}
          onClose={() => setInterestOpen(false)}
          demandId={demand.id}
          summary={demand.summary}
          coverUrl={coverUrl}
          providerName={displayName ?? undefined}
          onSent={handleInterestSent}
        />
      )}

      <MediaViewer
        items={viewerItems}
        index={open ? viewerIndex : null}
        onIndexChange={setViewerIndex}
        onClose={() => setViewerIndex(null)}
      />

      <MakeOfferDrawer
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        demandId={demand.id}
        recipientName={displayName}
      />
    </>,
    document.body,
  )}</>;
}
