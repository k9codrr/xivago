"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MessageCircle, Zap, CheckCircle2, Crown, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BoostDemandSheet } from "@/components/boost/boost-demand-sheet";
import { isBoostActive } from "@/lib/boost-shared";
import { HeroPostSheet, isHeroBooked, useHeroStatus } from "@/components/featured/hero-post-sheet";
import { cn } from "@/lib/utils";

interface DemandDetailActionsProps {
  demandId: string;
  isAuthor: boolean;
  isOpen: boolean;
  isPriority: boolean;
  /** End of the current / last featured boost (ISO), null if never featured. */
  priorityExpiresAt: string | null;
  shareContact: boolean;
  authorPhone: string | null;
  summary: string;
  viewerHoldsSlot: boolean;
}

export function DemandDetailActions({
  demandId,
  isAuthor,
  isOpen,
  isPriority,
  priorityExpiresAt,
  shareContact,
  authorPhone,
  summary,
  viewerHoldsSlot,
}: DemandDetailActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [boostOpen, setBoostOpen] = useState(false);
  const [heroOpen, setHeroOpen] = useState(false);
  const hero = useHeroStatus(demandId, isAuthor && isOpen);

  // Arrived from posting with "Hero post" switched on: open the booking straight away.
  useEffect(() => {
    if (!isAuthor || !isOpen) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("hero") !== "1") return;
    setHeroOpen(true);
    url.searchParams.delete("hero");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [isAuthor, isOpen]);

  async function handleClose() {
    setBusy(true);
    try {
      const res = await fetch(`/api/demands/${demandId}/close`, { method: "PATCH" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not close this request.");
        return;
      }
      toast.success("Request closed.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const boostRunning = isBoostActive(isPriority, priorityExpiresAt);
  const heroBooked = isHeroBooked(hero.status);

  // Only meaningful for a bidder chatting with the author -- the author's
  // side of things (potentially up to 3 separate conversations, one per
  // slot holder) is handled per-slot from the SlotStrip instead, since a
  // single "Chat" button here would be ambiguous about which bidder.
  async function handleChat() {
    setOpeningChat(true);
    try {
      const res = await fetch(`/api/demands/${demandId}/conversation`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not open this chat.");
        return;
      }
      router.push(`/chats/${data.conversation.id}`);
    } finally {
      setOpeningChat(false);
    }
  }

  function handleWhatsApp() {
    if (!authorPhone) return;
    const greeting = encodeURIComponent(`Hi! I found your request on xivago: "${summary.slice(0, 80)}"`);
    window.open(`https://wa.me/${authorPhone.replace("+", "")}?text=${greeting}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {!isAuthor && (
          <Button variant="outline" className="flex-1" onClick={handleChat} disabled={openingChat || !viewerHoldsSlot}>
            {openingChat ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
            {viewerHoldsSlot ? "Chat" : "Take a response spot to chat"}
          </Button>
        )}
        {shareContact && authorPhone && (
          <Button className="flex-1 bg-[#25D366] hover:bg-[#1ea952]" onClick={handleWhatsApp}>
            WhatsApp
          </Button>
        )}
      </div>

      {isAuthor && isOpen && (
        <SpotlightPicker
          featured={{
            on: boostRunning,
            label: boostRunning ? "Extend featured" : priorityExpiresAt ? "Feature again" : "Featured",
            note: boostRunning
              ? `Until ${new Date(priorityExpiresAt!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
              : "Pinned in lists",
            locked: heroBooked ? "Hero is on" : null,
            onClick: () => setBoostOpen(true),
          }}
          hero={{
            on: heroBooked,
            label: heroBooked ? "Hero booked" : "Hero post",
            note: heroBooked ? "Tap to manage" : hero.status && !hero.status.enabled ? "Paused for now" : "Top of home",
            locked: boostRunning && !heroBooked ? "Featured is on" : null,
            onClick: () => setHeroOpen(true),
          }}
          disabled={busy}
        />
      )}

      {isAuthor && isOpen && (
        <Button variant="outline" className="w-full" onClick={handleClose} disabled={busy}>
          <CheckCircle2 className="h-4 w-4" /> Close request
        </Button>
      )}

      {isAuthor && (
        <p className="text-center text-xs text-neutral-400 light:text-neutral-500">
          Tap a provider above to chat with them.
        </p>
      )}

      <HeroPostSheet
        open={heroOpen}
        onClose={() => setHeroOpen(false)}
        demandId={demandId}
        summary={summary}
        onDone={() => void hero.reload()}
      />

      <BoostDemandSheet
        open={boostOpen}
        onClose={() => setBoostOpen(false)}
        demandId={demandId}
        summary={summary}
        isPriority={isPriority}
        priorityExpiresAt={priorityExpiresAt}
        onDone={() => {
          setBoostOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
}

interface SpotlightOption {
  on: boolean;
  label: string;
  note: string;
  /** Why this one can't be picked right now (the other spotlight is on). */
  locked: string | null;
  onClick: () => void;
}

/**
 * Two ways to put a post in front of more people: Featured (pinned in lists
 * for N days) or Hero (the big card at the top of home). One at a time; the
 * other locks while one is on.
 */
function SpotlightPicker({ featured, hero, disabled }: { featured: SpotlightOption; hero: SpotlightOption; disabled?: boolean }) {
  const options = [
    { key: "featured", icon: Zap, tint: "text-amber-400", ring: "ring-amber-400/40 bg-amber-400/[0.08]", ...featured },
    { key: "hero", icon: Crown, tint: "text-[#B8A9FF] light:text-[#5B45E8]", ring: "ring-[#8E7CF0]/50 bg-[#5B45E8]/[0.12]", ...hero },
  ];
  return (
    <div className="rounded-[20px] bg-white/[0.04] p-1.5 ring-1 ring-inset ring-white/[0.06] light:bg-black/[0.03] light:ring-black/[0.06]">
      <p className="px-2 pb-1.5 pt-1 text-[12px] font-medium text-neutral-500">Spotlight · pick one</p>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((o) => {
          const Icon = o.locked ? Lock : o.icon;
          return (
            <button
              key={o.key}
              type="button"
              onClick={o.onClick}
              disabled={disabled || Boolean(o.locked)}
              aria-pressed={o.on}
              className={cn(
                "flex min-h-[64px] flex-col items-start justify-center rounded-2xl px-3 py-2.5 text-left ring-1 ring-inset transition active:scale-[0.98] disabled:active:scale-100",
                o.on ? o.ring : "bg-neutral-900 ring-white/[0.06] light:bg-white light:ring-black/[0.06]",
                o.locked && "opacity-50",
              )}
            >
              <span className="flex items-center gap-1.5 text-[14px] font-semibold">
                <Icon className={cn("h-4 w-4", o.locked ? "text-neutral-500" : o.tint)} />
                {o.label}
              </span>
              <span className="mt-0.5 text-[11.5px] leading-4 text-neutral-500">{o.locked ?? o.note}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
