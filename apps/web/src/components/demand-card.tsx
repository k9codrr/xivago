"use client";

import { confirmSpotTerms } from "@/components/purpose-consent";
import { ScreenshotGuard } from "@/components/screenshot-guard";

import Link from "next/link";
import { useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin, Wallet, Clock, ChevronRight, MessageCircle, HandCoins } from "lucide-react";
import type { CardLayout } from "@/lib/card-layout";
import { CountdownBadge } from "@/components/countdown-badge";
import { PriorityBadge } from "@/components/priority-badge";
import { formatBudgetRange } from "@/lib/money";
import { withPriceUnit } from "@/lib/price-units";
import { serviceAreaLabel } from "@/lib/service-area";
import { cn } from "@/lib/utils";
import { videoThumbSrc } from "@/lib/media";
import { SnapSheet, SheetScrollArea } from "@/components/ui/snap-sheet";
import { useSheetStyle } from "@/lib/sheet-style";
import { useDrawerStyle } from "@/lib/drawer-style";
import { useOfferSlotsEnabled } from "@/lib/use-platform-settings";
import { ModernDemandDrawer } from "@/components/modern-demand-drawer";
import { CinemaDrawer, CinemaListContext } from "@/components/cinema/cinema-drawer";
import { CreditPaymentDrawer, type PaymentInvoice } from "@/components/credit-payment-drawer";
import type { CreditAuth } from "@/lib/validation/tpin";

import { SlotStrip } from "@/components/slot-strip";
import { TierMark } from "@/components/tier-mark";
import type { TrustTierCode } from "@/lib/trust-labels";
import { calculateSlotPrice } from "@/lib/slot-pricing";
import { describeDemandCategory } from "@/lib/category-selection";
import { TagChips } from "@/components/category-flow/chips";
import { DemandStatsPanel } from "@/components/demand-stats-panel";
import { demandTypeLabel } from "@/lib/demand-type";
import { PostCardDropdown } from "@/components/post-card-dropdown";
import { MakeOfferDrawer } from "@/components/make-offer-drawer";
import { toast } from "sonner";
import { ShimmerButton } from "@/components/ui/shimmer-button";

export interface DemandCardData {
  id: string;
  postType?: "PROMOTE" | "REQUIREMENT";
  requirementRole?: { id: string; name: string } | null;
  summary: string;
  budgetMin: number | null;
  budgetMax: number | null;
  timelineEnd: string;
  status: string;
  createdAt?: string;
  isPriority: boolean;
  shareContact: boolean;
  maxSlots?: number | null;
  categoryParentId?: string | null;
  categorySubId?: string | null;
  categoryName?: string | null;
  subCategoryName?: string | null;
  categoryProviderId?: string | null;
  categoryProblemIds?: string[];
  /** Typed provider type when the list didn't have it. */
  customProviderName?: string | null;
  tags?: string[];
  selectedTechInputs?: Record<string, unknown> | null;
  mediaUrls?: string[];
  lat?: number | null;
  lng?: number | null;
  /** Place picked when posting (e.g. "Koramangala, Bengaluru"). */
  locationName?: string | null;
  /** Offers: how the price is charged and where the service is available. */
  priceUnit?: string | null;
  serviceAreaType?: string | null;
  serviceAreas?: unknown;
  serviceRadiusKm?: number | null;
  serviceOnline?: boolean | null;
  distanceKm?: number | null;
  /** The viewer has no slot on this demand, so the server sent no identity in `author`. */
  authorHidden?: boolean;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
    companyName: string | null;
    location: string | null;
    trust?: Array<{ tier: TrustTierCode }>;
  };
  bids: Array<{ slot: number; bidder: { id: string; name: string; avatarUrl: string | null } }>;
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

/* Fallback artwork for demands without media: a quiet tone-on-tone poster.
   The category (or the poster's initials) is set as oversized type that
   bleeds off the edge, so a text-only demand still reads as designed. */
function FallbackArt({ demand, label, align = "bottom" }: { demand: DemandCardData; label: string; align?: "bottom" | "center" }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-neutral-900 light:bg-white">
      <div className="absolute inset-0 bg-[linear-gradient(160deg,rgb(255_255_255/0.06),transparent_45%)]" />
      <span
        aria-hidden
        className={cn(
          "absolute -left-1 select-none whitespace-nowrap font-semibold leading-[0.85] tracking-[-0.06em] text-white/[0.07] light:text-black/[0.07]",
          align === "center" ? "top-1/2 -translate-y-1/2 text-[88px]" : "top-10 text-[76px]",
        )}
      >
        {label}
      </span>
      {demand.isPriority && <span className="absolute inset-x-0 top-0 h-px bg-[#FF9F0A]/70" />}
    </div>
  );
}

function fallbackLabel(demand: DemandCardData, displayName: string): string {
  if (demand.subCategoryName) return demand.subCategoryName;
  if (demand.categoryName) return demand.categoryName;
  return demand.authorHidden ? "Request" : initials(displayName);
}

/* Rich fallback artwork for demands without media, picked deterministically per id */
const FALLBACK_GRADIENTS = [
  "from-[#0A84FF] via-[#5E5CE6] to-[#1C1C1E] light:to-white",
  "from-[#BF5AF2] via-[#FF375F] to-[#1C1C1E] light:to-white",
  "from-[#30D158] via-[#0A84FF] to-[#1C1C1E] light:to-white",
  "from-[#FF9F0A] via-[#FF375F] to-[#1C1C1E] light:to-white",
  "from-[#64D2FF] via-[#5E5CE6] to-[#1C1C1E] light:to-white",
  "from-[#FFD60A] via-[#FF9F0A] to-[#1C1C1E] light:to-white",
];

function fallbackGradient(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FALLBACK_GRADIENTS[h % FALLBACK_GRADIENTS.length] ?? FALLBACK_GRADIENTS[0]!;
}

/* ══════════════════════ COMPACT CARD (2-col grid) ══════════════════════ */
function CompactCard({ demand, onOpen }: { demand: DemandCardData; onOpen: () => void }) {
  const budgetLabel = withPriceUnit(formatBudgetRange(demand.budgetMin, demand.budgetMax), demand.priceUnit);
  const isOpen = demand.status === "OPEN";
  const displayName = demand.author.companyName ?? demand.author.name;
  const cover = demand.mediaUrls?.[0];
  const maxSlots = demand.maxSlots ?? 3;
  const filled = Math.min(demand.bids.length / maxSlots, 1);
  const typeLabel = demandTypeLabel(demand);

  return (
    <button
      type="button"
      onClick={onOpen}
      data-cinema-id={demand.id}
      className={cn(
        "press rise group relative flex aspect-[3/4.4] h-auto w-full flex-col justify-between overflow-hidden rounded-[24px] bg-neutral-900 p-0 text-left light:bg-white",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
        !isOpen && "opacity-55 saturate-50",
      )}
    >
      {/* ── Artwork ── */}
      <div className="absolute inset-0">
        {cover ? (
          isVideoUrl(cover) ? (
            <video src={videoThumbSrc(cover)} className="h-full w-full object-cover" muted playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          )
        ) : (
          <FallbackArt demand={demand} label={fallbackLabel(demand, displayName)} />
        )}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[68%] bg-gradient-to-t from-black via-black/80 to-transparent" />
      </div>

      {/* hairline edge; priority gets a crisp amber ring, no glow */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-10 rounded-[24px]",
          demand.isPriority ? "ring-[1.5px] ring-inset ring-[#FF9F0A]/80" : "ring-1 ring-inset ring-white/[0.07] light:ring-black/[0.07]",
        )}
      />

      {/* ── Top: countdown + media count ── */}
      <div className="relative z-10 flex items-start justify-between gap-1 p-2.5">
        <div className="[&>span]:border [&>span]:border-white/15 [&>span]:bg-black/55 [&>span]:px-2 [&>span]:py-[3px] [&>span]:text-[10px] [&>span]:font-semibold [&>span]:text-white">
          <CountdownBadge timelineEnd={demand.timelineEnd} />
        </div>
        {demand.mediaUrls && demand.mediaUrls.length > 1 && (
          <span className="rounded-full border border-white/15 bg-black/55 px-2 py-[3px] text-[10px] font-semibold text-white">
            +{demand.mediaUrls.length - 1}
          </span>
        )}
      </div>

      {/* ── Bottom: content ── */}
      <div className="relative z-10 p-3">
        <div className="mb-1.5 flex min-w-0 items-center gap-1.5">
          {demand.author.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={demand.author.avatarUrl} alt="" className="h-[18px] w-[18px] shrink-0 rounded-full object-cover ring-1 ring-white/30 light:ring-black/20" />
          ) : (
            <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white/20 text-[8px] font-bold text-white light:bg-black/[0.12] light:text-neutral-900">
              {initials(displayName)}
            </span>
          )}
          <span className="truncate text-[11px] font-medium text-white/70 light:text-black/70">{displayName}</span>
          {demand.isPriority && (
            <span className="ml-auto shrink-0 [&>span]:bg-[#FF9F0A] [&>span]:px-1.5 [&>span]:py-[1px] [&>span]:text-[9px] [&>span]:text-black [&_svg]:h-2.5 [&_svg]:w-2.5 [&_svg]:fill-black [&_svg]:text-black">
              <PriorityBadge postType={demand.postType} />
            </span>
          )}
        </div>

        <p className="line-clamp-2 text-[15px] font-semibold leading-[1.18] tracking-[-0.022em] text-white light:text-neutral-900">
          {demand.summary}
        </p>

        {(typeLabel || demand.subCategoryName || demand.distanceKm != null) && (
          <p className="mt-1 flex min-w-0 items-center gap-1 text-[11px] font-medium text-white/55 light:text-black/55">
            {typeLabel && <span className="shrink-0 font-semibold text-white/85 light:text-black/85">{typeLabel}</span>}
            {typeLabel && (demand.distanceKm != null || demand.subCategoryName) && <span className="shrink-0">·</span>}
            {demand.distanceKm != null && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[#30D158]">
                <MapPin className="h-2.5 w-2.5" /> {demand.distanceKm} km
              </span>
            )}
            {demand.distanceKm != null && demand.subCategoryName && <span className="shrink-0">·</span>}
            {demand.subCategoryName && <span className="truncate">{demand.subCategoryName}</span>}
          </p>
        )}

        {/* price + budget — clicking price opens grab spot drawer */}
        <div className="mt-2.5 flex items-center justify-between gap-1.5">
          {budgetLabel ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              className="truncate text-[12px] font-semibold text-[#30D158] active:opacity-70"
            >
              {budgetLabel}
            </button>
          ) : !isOpen ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/55 light:text-black/55">
              <Clock className="h-2.5 w-2.5" /> Closed
            </span>
          ) : (
            <span />
          )}
        </div>

        {/* slot progress */}
        <div className="mt-2.5 flex items-center gap-2">
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/15 light:bg-black/[0.09]">
            <div className="h-full rounded-full bg-white transition-[width] duration-700 ease-[var(--ease-out-quint)] light:bg-neutral-900" style={{ width: `${filled * 100}%` }} />
          </div>
          <span className="shrink-0 text-[10px] font-medium tabular-nums text-white/55 light:text-black/55">
            {demand.bids.length}/{maxSlots}
          </span>
        </div>
      </div>
    </button>
  );
}

/* ══════════════════════ PROFILE CARD (2-col grid, photo + footer) ══════════════════════ */
function ProfileCard({ demand, onOpen }: { demand: DemandCardData; onOpen: () => void }) {
  const budgetLabel = withPriceUnit(formatBudgetRange(demand.budgetMin, demand.budgetMax), demand.priceUnit);
  const isOpen = demand.status === "OPEN";
  const displayName = demand.author.companyName ?? demand.author.name;
  const cover = demand.mediaUrls?.[0];
  const maxSlots = demand.maxSlots ?? 3;
  const typeLabel = demandTypeLabel(demand);
  const subtitle = demand.subCategoryName ?? demand.categoryName ?? typeLabel;
  const area = demand.serviceAreaType && demand.serviceAreaType !== "NEARBY" ? serviceAreaLabel(demand, 1) : null;
  const place =
    area ??
    (demand.distanceKm != null
      ? `${demand.distanceKm} km away${demand.locationName ? ` · ${demand.locationName}` : ""}`
      : (demand.locationName ?? demand.author.location));
  const slotPrice = calculateSlotPrice(demand.budgetMax, demand.budgetMin).rupees;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      data-cinema-id={demand.id}
      className={cn(
        "group border-none relative flex h-auto w-full flex-col overflow-hidden bg-transparent p-0 text-left",
        "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97]",
        "animate-in fade-in slide-in-from-bottom-3 fill-mode-both duration-500",
      )}
    >
      {/* ── Photo ── */}
      <div className={cn("relative aspect-[1/1.08] w-full overflow-hidden rounded-lg", demand.isPriority && "border-[0.5px] border-[#FF9F0A]")}>
        {cover ? (
          isVideoUrl(cover) ? (
            <video src={videoThumbSrc(cover)} className="h-full w-full object-cover" muted playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          )
        ) : demand.author.avatarUrl && !demand.authorHidden ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={demand.author.avatarUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className={cn("relative h-full w-full bg-gradient-to-br", fallbackGradient(demand.id))}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_55%)]" />
            {!demand.authorHidden && (
              <span className="absolute inset-0 flex items-center justify-center text-[56px] font-bold tracking-[-0.05em] text-white/25 light:text-black/25">
                {initials(displayName)}
              </span>
            )}
          </div>
        )}
        <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/70 to-transparent" />

        {place && (
          <span className="absolute bottom-2 left-2 right-2 flex min-w-0 items-center gap-1 text-[10.5px] font-semibold text-white light:text-neutral-900">
            <MapPin className="h-2.5 w-2.5 shrink-0 text-[#30D158]" />
            <span className="truncate">{place}</span>
          </span>
        )}
      </div>

      {/* ── Identity ── */}
      <div className="px-1.5 pt-2">
        <p className="flex min-w-0 items-center gap-1 text-[14px] font-semibold leading-tight tracking-[-0.01em] text-white light:text-neutral-900">
          <span className="truncate">{demand.summary}</span>
        </p>
        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[11.5px] text-white/55 light:text-black/55">
          <span className="truncate">{demand.authorHidden ? subtitle ?? "Request" : displayName}</span>
          {!demand.authorHidden && <TierMark tier={demand.author.trust?.[0]?.tier} className="shrink-0" />}
        </p>

        {/* bidders + slot count, like "9 in common" */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="flex -space-x-1.5">
            {Array.from({ length: maxSlots }).slice(0, 8).map((_, i) => {
              const bid = demand.bids[i];
              return bid?.bidder.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={bid.bidder.avatarUrl} alt="" className="h-4 w-4 rounded-full object-cover ring-2 ring-[#1C1C1E] light:ring-neutral-200" />
              ) : (
                <span
                  key={i}
                  className={cn("h-4 w-4 rounded-full ring-2 ring-[#1C1C1E] light:ring-neutral-200", bid ? "bg-[#0A84FF]" : "bg-white/15 light:bg-black/[0.09]")}
                />
              );
            })}
          </span>
          <span className="truncate text-[11px] font-medium text-white/70 light:text-black/70">
            {demand.bids.length}/{maxSlots} slots
            {/* {budgetLabel && <span className="text-[#30D158]"> · {budgetLabel}</span>} */}
          </span>
        </div>
      </div>

      {/* ── Actions (visual only: the whole card opens the sheet) ── */}
      <div className="mt-2 flex items-center gap-1.5">
        <ShimmerButton
          className="flex !h-4 flex-1 items-center justify-center gap-1.5 rounded-[9px]! bg-white/[0.09] text-[13px] font-semibold text-white light:bg-black/5 light:text-neutral-900"
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            onOpen();
          }}
        >
          {isOpen ? <>
            {budgetLabel && <span className="text-[#30D158]">{budgetLabel}</span>}
          </> : <>
            <Clock className="h-3.5 w-3.5" /> Closed</>}
        </ShimmerButton>
        <PostCardDropdown demandId={demand.id} onViewFull={onOpen} />
      </div>
    </div>
  );
}

/** The poster's profile link, or plain content when their identity is hidden. */
function AuthorLink({ demand, className, children }: { demand: DemandCardData; className: string; children: React.ReactNode }) {
  if (demand.authorHidden) return <div className={className}>{children}</div>;
  return (
    <Link href={`/u/${demand.author.id}`} className={className} onClick={(e) => e.stopPropagation()}>
      {children}
    </Link>
  );
}

/* ══════════════════════ FULL DETAIL SHEET ══════════════════════ */
function DetailSheet({ demand, open, onClose }: { demand: DemandCardData; open: boolean; onClose: () => void }) {
  const drawerStyle = useDrawerStyle();
  const sheetStyle = useSheetStyle();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [purchasing, setPurchasing] = useState(false);
  const [boughtSlot, setBoughtSlot] = useState<number | null>(null);
  const [openingChat, setOpeningChat] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const offerSlotsEnabled = useOfferSlotsEnabled();

  const siblings = useContext(CinemaListContext);

  if (drawerStyle === "cinema") {
    if (!open) return null;
    // Swipe through the rest of the list this card sits in, when there is one.
    const list = siblings?.some((d) => d.id === demand.id) ? siblings : [demand];
    return (
      <CinemaDrawer
        items={list.map((d) => ({ id: d.id, demand: d }))}
        startIndex={list.findIndex((d) => d.id === demand.id)}
        onClosed={onClose}
      />
    );
  }

  if (drawerStyle === "modern") {
    return <ModernDemandDrawer demand={demand} open={open} onClose={onClose} />;
  }

  const me = session?.user;
  const bids =
    boughtSlot !== null && me && !demand.bids.some((b) => b.bidder.id === me.id)
      ? [...demand.bids, { slot: boughtSlot, bidder: { id: me.id, name: me.name ?? "You", avatarUrl: me.image ?? null } }]
      : demand.bids;

  const budgetLabel = withPriceUnit(formatBudgetRange(demand.budgetMin, demand.budgetMax), demand.priceUnit);
  const isOpen = demand.status === "OPEN";
  const displayName = demand.author.companyName ?? demand.author.name;
  const { provider, problems } = describeDemandCategory(demand.categoryProviderId, demand.categoryProblemIds);
  const providerName = provider?.name ?? demand.customProviderName ?? undefined;
  const typeLabel = demandTypeLabel(demand);
  const alreadyHolds = Boolean(me && bids.some((b) => b.bidder.id === me.id));
  const slotsEnabled = demand.postType !== "PROMOTE" || offerSlotsEnabled;
  const maxSlots = demand.maxSlots ?? 3;
  const isFilled = bids.length >= maxSlots;
  const slotPrice = calculateSlotPrice(demand.budgetMax, demand.budgetMin);

  function handleGrabSpot() {
    if (!me) {
      toast.info("Log in to take a response spot.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return;
    }
    void confirmSpotTerms(demand.id, demand.postType === "PROMOTE").then((ok) => ok && setPurchasing(true));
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

  async function handleChat() {
    if (openingChat) return;
    setOpeningChat(true);
    try {
      const res = await fetch(`/api/demands/${demand.id}/conversation`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not open this chat.");
        return;
      }
      onClose();
      router.push(`/chats/${data.conversation.id}`);
    } catch {
      toast.error("Could not open chat.");
    } finally {
      setOpeningChat(false);
    }
  }

  function handleMakeOffer() {
    if (!me) {
      toast.info("Log in and take a spot first to make an offer.");
      router.push(`/login?callbackUrl=/demands/${demand.id}`);
      return;
    }
    if (!alreadyHolds) {
      toast.info("Grab a spot first to send an offer.");
      void confirmSpotTerms(demand.id, demand.postType === "PROMOTE").then((ok) => ok && setPurchasing(true));
      return;
    }
    setOfferOpen(true);
  }

  return (
    // Same half / full snap sheet (and the same look from Settings) as the post and feed drawers.
    <SnapSheet open={open} onClose={onClose} label={demand.summary} theme={sheetStyle} className="text-white light:text-neutral-900">
      <ScreenshotGuard className="flex min-h-0 flex-1 flex-col">
        <SheetScrollArea className="space-y-5 px-4 pb-8 pt-2">
          {/* ── author block ── */}
          <div className="flex items-center justify-between gap-3">
            <AuthorLink demand={demand} className="flex min-w-0 items-center gap-3 transition-opacity active:opacity-60">
              {demand.author.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={demand.author.avatarUrl} alt={displayName} className="h-11 w-11 shrink-0 rounded-full bg-white/[0.08] object-cover light:bg-black/5" />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600/20 text-sm font-semibold text-brand-400">
                  {initials(displayName)}
                </span>
              )}
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[17px] font-semibold tracking-[-0.01em] text-white light:text-neutral-900">
                  {displayName}
                  <TierMark tier={demand.author.trust?.[0]?.tier} className="ml-1.5 align-middle" />
                </p>
                <p className="truncate text-[13px] text-[#EBEBF5]/60 light:text-[#3C3C43]/60">
                  {demand.authorHidden ? "Take a response spot to see who posted" : demand.author.name}
                </p>
              </div>
            </AuthorLink>
            <div className="flex shrink-0 items-center gap-1.5 [&>span]:bg-[#767680]/25 [&>span]:text-white/85 light:[&>span]:text-black/85">
              {demand.isPriority && <PriorityBadge postType={demand.postType} />}
              <CountdownBadge timelineEnd={demand.timelineEnd} />
            </div>
          </div>

          {/* ── category + summary ── */}
          <div>
            {typeLabel && <p className="mb-1 text-[13px] font-semibold text-white/85 light:text-black/85">{typeLabel}</p>}
            {demand.subCategoryName && (
              <p className="mb-2 text-[13px] font-medium text-brand-300">
                {demand.categoryName ? `${demand.categoryName} › ${demand.subCategoryName}` : demand.subCategoryName}
                {providerName && ` › ${providerName}`}
              </p>
            )}
            <p className="text-[26px] font-semibold leading-[1.12] tracking-[-0.03em] text-white light:text-neutral-900">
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

          {/* ── all media ── */}
          {demand.mediaUrls && demand.mediaUrls.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-[16px]">
              {demand.mediaUrls.map((url, i) => (
                <div key={url} className="aspect-square overflow-hidden rounded-[10px] bg-white/[0.08] light:bg-black/5">
                  {isVideoUrl(url) ? (
                    <video src={url} controls muted className="h-full w-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={`Attachment ${i + 1}`} className="h-full w-full object-cover" />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── details: inset grouped list ── */}
          <div>
            <p className="mb-2 px-4 text-[13px] font-medium text-white/50 light:text-black/50">Details</p>
            <div className="divide-y divide-white/[0.08] overflow-hidden rounded-[20px] bg-white/[0.06] light:divide-black/[0.08] light:bg-black/[0.04]">
              {budgetLabel && (
                <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                  <span className="flex items-center gap-2.5 text-white light:text-neutral-900"><Wallet className="h-4 w-4 text-[#30D158]" /> Budget</span>
                  <span className="text-[#EBEBF5]/60 light:text-[#3C3C43]/60">{budgetLabel}</span>
                </div>
              )}
              {(serviceAreaLabel(demand) || demand.locationName || demand.author.location) && (
                <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                  <span className="flex shrink-0 items-center gap-2.5 text-white light:text-neutral-900">
                    <MapPin className="h-4 w-4 text-brand-400" /> {serviceAreaLabel(demand) ? "Serves" : "Location"}
                  </span>
                  <span className="truncate text-[#EBEBF5]/60 light:text-[#3C3C43]/60">
                    {serviceAreaLabel(demand, 3) ?? demand.locationName ?? demand.author.location}
                  </span>
                </div>
              )}
              {demand.createdAt && (
                <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                  <span className="flex items-center gap-2.5 text-white light:text-neutral-900"><Clock className="h-4 w-4 text-[#FF9F0A]" /> Posted</span>
                  <span className="text-[#EBEBF5]/60 light:text-[#3C3C43]/60">{new Date(demand.createdAt).toLocaleDateString()}</span>
                </div>
              )}
              {!isOpen && (
                <div className="flex items-center justify-between px-4 py-3 text-[15px]">
                  <span className="flex items-center gap-2.5 text-white light:text-neutral-900"><Clock className="h-4 w-4 text-[#EBEBF5]/60 light:text-[#3C3C43]/60" /> Status</span>
                  <span className="text-[#EBEBF5]/60 light:text-[#3C3C43]/60">Closed</span>
                </div>
              )}
            </div>
          </div>

          {/* ── tech inputs ── */}
          {demand.selectedTechInputs && Object.keys(demand.selectedTechInputs).length > 0 && (
            <div>
              <p className="mb-2 px-4 text-[13px] font-medium text-white/50 light:text-black/50">Specifications</p>
              <dl className="divide-y divide-white/[0.08] overflow-hidden rounded-[20px] bg-white/[0.06] light:divide-black/[0.08] light:bg-black/[0.04]">
                {Object.entries(demand.selectedTechInputs).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                    <dt className="text-white light:text-neutral-900">{k}</dt>
                    <dd className="text-right text-[#EBEBF5]/60 light:text-[#3C3C43]/60">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* ── bids & slot strip ── */}
          {slotsEnabled && (
            <div>
              <div className="mb-1.5 flex items-center justify-between px-4">
                <p className="text-[13px] font-medium text-white/50 light:text-black/50">
                  Responses · {demand.bids.length} of {demand.maxSlots ?? 3}
                </p>
                <span className="text-[13px] font-semibold tabular-nums text-white/80 light:text-black/80">
                  ₹{calculateSlotPrice(demand.budgetMax, demand.budgetMin).rupees} / slot
                </span>
              </div>
              <div className="rounded-[20px] bg-white/[0.06] p-3 light:bg-black/[0.04]">
                <SlotStrip
                  demandId={demand.id}
                  bids={demand.bids}
                  maxSlots={demand.maxSlots ?? 3}
                  budgetMax={demand.budgetMax}
                  budgetMin={demand.budgetMin}
                  disabled={!isOpen}
                />
              </div>
            </div>
          )}

          {/* ── CTA ── */}
          <Link
            href={`/demands/${demand.id}`}
            onClick={onClose}
            className={cn(
              "press flex h-14 w-full items-center justify-between rounded-[20px] bg-white/[0.06] px-4 text-[15px] font-medium text-white light:bg-black/[0.04] light:text-neutral-900",
              !isOpen && "pointer-events-none text-white/40 light:text-black/40",
            )}
          >
            View full details <ChevronRight className="h-5 w-5 text-white/40 light:text-black/40" />
          </Link>

          <DemandStatsPanel demandId={demand.id} openedFromCard tone="glass" />
        </SheetScrollArea>

        {/* ── Fixed bottom buttons: Grab Spot / Chat + Make Offer ── */}
        {isOpen && (slotsEnabled || alreadyHolds) && (
          <div className="shrink-0 border-t border-white/[0.08] bg-black/40 light:border-black/[0.06] light:bg-white/70 px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-3 backdrop-blur-xl">
            <div className="flex items-center gap-2">
              {alreadyHolds ? (
                <button
                  type="button"
                  onClick={handleChat}
                  disabled={openingChat}
                  className="press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-white text-[16px] font-semibold tracking-[-0.01em] text-black light:bg-neutral-900 light:text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  {openingChat ? "Opening…" : "Chat"}
                </button>
              ) : slotsEnabled ? (
                <button
                  type="button"
                  onClick={handleGrabSpot}
                  disabled={isFilled}
                  className="press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-brand-600 text-[16px] font-semibold tracking-[-0.01em] text-white disabled:bg-white/10 disabled:text-white/40 light:disabled:bg-black/[0.06]"
                >
                  {isFilled ? "All spots taken" : <>Take a spot <span className="tabular-nums text-white/70 light:text-black/70">₹{slotPrice.rupees}</span></>}
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleMakeOffer}
                className={cn(
                  "press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-[16px] font-semibold tracking-[-0.01em]",
                  alreadyHolds ? "bg-brand-600 text-white" : "bg-white/[0.08] text-white light:bg-black/5 light:text-neutral-900",
                )}
              >
                <HandCoins className="h-4 w-4" />
                Make offer
              </button>
            </div>
          </div>
        )}

        <CreditPaymentDrawer<{ invoice: PaymentInvoice; slot: number }>
          open={purchasing}
          onClose={() => setPurchasing(false)}
          title="Take a response spot on this request"
          items={[{ label: "1 response spot", credits: slotPrice.credits }]}
          request={requestSlot}
          onDone={handleSlotPaid}
        />

        <MakeOfferDrawer
          open={offerOpen}
          onClose={() => setOfferOpen(false)}
          demandId={demand.id}
          recipientName={displayName}
        />
      </ScreenshotGuard>
    </SnapSheet>
  );
}

/* ══════════════════════ MAIN EXPORT ══════════════════════ */
export function DemandCard({ demand, layout = "classic" }: { demand: DemandCardData; layout?: CardLayout }) {
  // Controlled so "View Full Demand" can close the sheet as it navigates.
  const [sheetOpen, setSheetOpen] = useState(false);
  const openSheet = () => setSheetOpen(true);
  return (
    <>
      {layout === "profile" ? <ProfileCard demand={demand} onOpen={openSheet} /> : <CompactCard demand={demand} onOpen={openSheet} />}
      <DetailSheet demand={demand} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}
