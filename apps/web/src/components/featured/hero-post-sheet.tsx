"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Crown, Loader2, Lock, Zap } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { CreditPaymentDrawer, type PaymentInvoice } from "@/components/credit-payment-drawer";
import { cn } from "@/lib/utils";
import type { CreditAuth } from "@/lib/validation/tpin";

/** GET /api/demands/[id]/hero */
export interface HeroStatus {
  enabled: boolean;
  boostActive: boolean;
  balance?: number;
  live: { rank: number; endsAt: string } | null;
  cycle: { startsAt: string; endsAt: string } | null;
  niche: { id: string; name: string; mode: "FIXED" | "AUCTION"; heroPrice: number; reservePrice: number; heroTaken: boolean } | null;
  bid: { id: string; amount: number; wantsHero: boolean } | null;
  otherPostBid: boolean;
  otherBidAmount?: number;
  reason: string | null;
}

/** True when the post holds (or is about to hold) a hero / ranked spot. */
export const isHeroBooked = (s: HeroStatus | null) => Boolean(s?.bid || s?.live);

/** Loads the hero booking for one of your posts. `null` until loaded. */
export function useHeroStatus(demandId: string | null, enabled = true) {
  const [status, setStatus] = useState<HeroStatus | null>(null);
  const load = useCallback(async () => {
    if (!demandId) return;
    const res = await fetch(`/api/demands/${demandId}/hero`).catch(() => null);
    if (res?.ok) setStatus((await res.json()) as HeroStatus);
  }, [demandId]);
  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);
  return { status, reload: load };
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Make one of your posts the Hero: the big card at the top of the home page
 * in its category for the next featured window. A post is either Featured
 * (pinned in lists) or the Hero, never both: the sheet explains which one is
 * on and offers no booking while the other runs.
 */
export function HeroPostSheet({
  open,
  onClose,
  demandId,
  summary,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  demandId: string;
  summary: string;
  onDone?: () => void;
}) {
  const { status, reload } = useHeroStatus(demandId, open);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState<{ body: { wantsHero: true; amount?: number }; charge: number } | null>(null);

  useEffect(() => {
    if (!open) setPaying(null);
  }, [open]);
  useEffect(() => {
    if (status?.niche) setAmount(String(status.bid?.amount ?? status.niche.reservePrice));
  }, [status?.niche, status?.bid?.amount]);

  const niche = status?.niche ?? null;
  const auction = niche?.mode === "AUCTION";
  const booked = status?.bid ?? null;
  const blocked = status && !status.enabled ? "Hero posts are paused right now. Check back soon." : (status?.reason ?? null);

  const post = (body: { wantsHero: true; amount?: number }, auth?: CreditAuth) =>
    fetch("/api/featured/bids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demandId, ...body, auth }),
    });

  const book = async () => {
    if (!niche) return;
    const body = auction ? { wantsHero: true as const, amount: Number(amount) } : { wantsHero: true as const };
    const price = auction ? Number(amount) : niche.heroPrice;
    // New credits going out go through the payment drawer; the server applies the same rule.
    const held = booked?.amount ?? status?.otherBidAmount ?? 0;
    const charge = price - held;
    if (charge > 0) return setPaying({ body, charge });
    setBusy(true);
    try {
      const res = await post(body);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message ?? "Could not book the hero spot.");
      toast.success(auction ? "Bid updated." : "Your post is booked as the Hero.");
      await reload();
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not book the hero spot.");
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    if (!booked) return;
    setBusy(true);
    const res = await fetch(`/api/featured/bids/${booked.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      toast.error((await res?.json().catch(() => null))?.error?.message ?? "Could not stop the booking.");
      return;
    }
    toast.success("Hero booking stopped. Your credits are back in your wallet.");
    await reload();
    onDone?.();
  };

  return (
    <>
      <Drawer open={open && !paying} onOpenChange={(next) => !next && onClose()}>
        <DrawerContent
          onClick={(e) => e.stopPropagation()}
          className="!z-[65] mx-auto max-w-md rounded-t-3xl border-neutral-800 bg-[#0a0a0a] text-white light:border-neutral-200 light:bg-neutral-50 light:text-neutral-900"
        >
          <DrawerHeader className="text-left">
            <DrawerTitle className="flex items-center gap-2 text-lg font-bold text-white light:text-neutral-900">
              <Crown className="h-4 w-4 text-[#B8A9FF]" /> Hero post
            </DrawerTitle>
            <DrawerDescription className="text-neutral-400 light:text-neutral-500">
              The big card at the top of the home page{niche ? ` in ${niche.name}` : ""}, seen first by everyone browsing it.
            </DrawerDescription>
          </DrawerHeader>

          <div className="space-y-3 px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <p className="line-clamp-2 text-sm text-neutral-300 light:text-neutral-700">{summary}</p>

            {!status ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
              </div>
            ) : (
              <>
                {/* What this post has now */}
                {status.live && (
                  <StatusLine tone="good" icon={Crown}>
                    Live as #{status.live.rank} until {fmt(status.live.endsAt)}
                  </StatusLine>
                )}
                {booked && (
                  <StatusLine tone="good" icon={CalendarClock}>
                    {auction
                      ? `Your sealed bid: ${booked.amount} credits (held until the window opens)`
                      : booked.wantsHero
                        ? `Booked as the Hero · ${booked.amount} credits`
                        : `Booked a ranked spot · ${booked.amount} credits`}
                  </StatusLine>
                )}

                {blocked && !booked ? (
                  <StatusLine tone={status.boostActive ? "warn" : "muted"} icon={status.boostActive ? Zap : Lock}>
                    {blocked}
                  </StatusLine>
                ) : niche && status.cycle ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <Fact label="Goes live" value={fmt(status.cycle.startsAt)} />
                      <Fact label="Ends" value={fmt(status.cycle.endsAt)} />
                    </div>

                    {status.otherPostBid && (
                      <p className="text-[12.5px] leading-snug text-neutral-400 light:text-neutral-500">
                        You already booked a spot in {niche.name} on another post. Booking here moves it to this post.
                      </p>
                    )}

                    {auction ? (
                      <div>
                        <label htmlFor="hero-bid" className="mb-1.5 block text-[12.5px] text-neutral-400 light:text-neutral-500">
                          Your sealed bid (min {niche.reservePrice} credits)
                        </label>
                        <input
                          id="hero-bid"
                          type="number"
                          inputMode="numeric"
                          min={niche.reservePrice}
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="h-12 w-full rounded-2xl bg-neutral-900 px-4 text-[16px] outline-none ring-1 ring-inset ring-white/10 focus:ring-[#8E7CF0] light:bg-white light:ring-black/10"
                        />
                        <p className="mt-1.5 text-[11.5px] leading-4 text-neutral-500">
                          The highest bid gets the hero. Winners pay just above the next bid; the rest of the hold comes back.
                        </p>
                      </div>
                    ) : null}

                    {!(booked && !auction && booked.wantsHero) && (
                      <button
                        type="button"
                        onClick={() => void book()}
                        disabled={busy || (!auction && niche.heroTaken) || (auction && Number(amount) < niche.reservePrice)}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#5B45E8] text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-45"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : !auction && niche.heroTaken ? (
                          "Hero spot taken for this window"
                        ) : auction ? (
                          booked ? "Update bid" : `Bid ${Number(amount || 0).toLocaleString("en-IN")} credits`
                        ) : (
                          `Make it the Hero · ${niche.heroPrice.toLocaleString("en-IN")} credits`
                        )}
                      </button>
                    )}
                  </>
                ) : null}

                {booked && (
                  <button
                    type="button"
                    onClick={() => void stop()}
                    disabled={busy}
                    className="h-11 w-full rounded-full text-sm font-semibold text-red-400 transition active:scale-[0.98] disabled:opacity-50"
                  >
                    Stop hero booking
                  </button>
                )}

                <p className="text-[11px] leading-4 text-neutral-500">
                  A post can be Featured or the Hero, not both. Featured pins it in lists; the Hero puts it at the top of home.
                </p>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {paying && (
        <CreditPaymentDrawer<{ invoice: PaymentInvoice }>
          open={open}
          onClose={() => setPaying(null)}
          title={summary}
          items={[{ label: auction ? "Hero bid hold" : "Hero spot", credits: paying.charge }]}
          request={(auth) => post(paying.body, auth)}
          onDone={() => {
            setPaying(null);
            toast.success(auction ? "Bid placed. Credits are held until the window opens." : "Your post is booked as the Hero.");
            void reload();
            onDone?.();
          }}
        />
      )}
    </>
  );
}

function StatusLine({
  tone,
  icon: Icon,
  children,
}: {
  tone: "good" | "warn" | "muted";
  icon: typeof Crown;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-2xl px-3.5 py-3 text-[13px] leading-snug",
        tone === "good" && "bg-emerald-500/10 text-emerald-300 light:text-emerald-700",
        tone === "warn" && "bg-amber-500/10 text-amber-200 light:text-amber-800",
        tone === "muted" && "bg-white/[0.05] text-neutral-400 light:bg-black/[0.04] light:text-neutral-600",
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.05] px-3.5 py-2.5 light:bg-black/[0.04]">
      <p className="text-[11.5px] text-neutral-500">{label}</p>
      <p className="mt-0.5 text-[14px] font-semibold">{value}</p>
    </div>
  );
}
