"use client";

import { confirmSpotTerms } from "@/components/purpose-consent";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Hand, HandCoins, Loader2, MessageCircle, Ticket, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { DemandCardData } from "@/components/demand-card";
import { CreditPaymentDrawer, type PaymentInvoice } from "@/components/credit-payment-drawer";
import { MakeOfferDrawer } from "@/components/make-offer-drawer";
import { ShowInterestSheet } from "@/components/show-interest-sheet";
import { useOfferSlotsEnabled } from "@/lib/use-platform-settings";
import { calculateSlotPrice } from "@/lib/slot-pricing";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import type { CreditAuth } from "@/lib/validation/tpin";

export const CINEMA_VIOLET = "#5B45E8";

/** Who holds which spot, counting a spot just bought in this drawer. */
export function useCinemaBids(demand: DemandCardData, boughtSlot: number | null) {
  const { data: session } = useSession();
  const me = session?.user;
  const bids =
    boughtSlot !== null && me && !demand.bids.some((b) => b.bidder.id === me.id)
      ? [...demand.bids, { slot: boughtSlot, bidder: { id: me.id, name: me.name ?? "You", avatarUrl: me.image ?? null } }]
      : demand.bids;
  return { me, bids };
}

/**
 * The fixed bar at the bottom of a Cinema page: a violet info strip over one
 * wide button, like a ticket counter. The button does what the post allows:
 * grab a response spot, open the chat that came with a spot, or chat with an
 * offer's provider. A round button beside it makes an offer or shows interest.
 */
export function CinemaActions({
  demand,
  coverUrl,
  onClose,
  boughtSlot,
  onBought,
}: {
  demand: DemandCardData;
  coverUrl?: string;
  onClose: () => void;
  boughtSlot: number | null;
  onBought: (slot: number) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { me, bids } = useCinemaBids(demand, boughtSlot);
  const [purchasing, setPurchasing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [interestOpen, setInterestOpen] = useState(false);
  const offerSlotsEnabled = useOfferSlotsEnabled();

  const isOffer = demand.postType === "PROMOTE";
  const isOwnPost = Boolean(me && demand.author.id === me.id);
  const isOpen = demand.status === "OPEN";
  const alreadyHolds = Boolean(me && bids.some((b) => b.bidder.id === me.id));
  const slotsEnabled = !isOffer || offerSlotsEnabled;
  const maxSlots = demand.maxSlots ?? 3;
  const left = Math.max(0, maxSlots - bids.length);
  const isFilled = left === 0;
  const slotPrice = calculateSlotPrice(demand.budgetMax, demand.budgetMin);
  const canDirectChat = isOffer && !demand.authorHidden && Boolean(demand.author.id);
  const displayName = demand.author.companyName ?? demand.author.name;

  const { data: myInterest } = useQuery({
    queryKey: ["my-offer-interest", demand.id],
    queryFn: async () => {
      const res = await fetch(`/api/demands/${demand.id}/interest`);
      if (!res.ok) return null;
      const data = (await res.json()) as { mine?: { updatedAt: string } | null };
      return data.mine ?? null;
    },
    enabled: isOffer && !isOwnPost && Boolean(me) && canDirectChat,
    staleTime: 60_000,
  });

  function needLogin(message: string) {
    toast.info(message);
    router.push(`/login?callbackUrl=/demands/${demand.id}`);
  }

  function requestSlot(auth: CreditAuth) {
    return fetch(`/api/demands/${demand.id}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ auth }),
    });
  }

  function handleSlotPaid(data: { slot: number }, toInvoice: boolean) {
    onBought(data.slot);
    setPurchasing(false);
    for (const key of ["demands-feed", "demands-deck", "niche-demands", "bookmarks"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
    void queryClient.invalidateQueries({ queryKey: ["cinema-demand", demand.id] });
    if (toInvoice) {
      router.refresh();
      return;
    }
    onClose();
    router.push(`/demands/${demand.id}`);
  }

  async function openChat() {
    if (busy) return;
    setBusy(true);
    try {
      const res = alreadyHolds
        ? await fetch(`/api/demands/${demand.id}/conversation`)
        : await fetch("/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetUserId: demand.author.id }),
          });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.conversation?.id) {
        toast.error(data?.error?.message ?? "Could not open this chat.");
        return;
      }
      onClose();
      router.push(`/chats/${data.conversation.id}`);
    } catch {
      toast.error("Could not open chat.");
    } finally {
      setBusy(false);
    }
  }

  function primary() {
    void haptic("medium");
    if (alreadyHolds) return void openChat();
    if (canDirectChat) {
      if (!me) return needLogin("Log in to chat with this provider.");
      return void openChat();
    }
    if (!me) return needLogin("Log in to take a response spot.");
    void confirmSpotTerms(demand.id, isOffer).then((ok) => ok && setPurchasing(true));
  }

  function secondary() {
    void haptic("light");
    if (isOffer && canDirectChat) {
      if (!me) return needLogin("Log in to show interest in this offer.");
      setInterestOpen(true);
      return;
    }
    if (!me) return needLogin("Log in and take a spot first to make an offer.");
    if (!alreadyHolds) {
      toast.info("Grab a spot first to send an offer.");
      void confirmSpotTerms(demand.id, isOffer).then((ok) => ok && setPurchasing(true));
      return;
    }
    setOfferOpen(true);
  }

  // Nothing to do on your own post, a closed one, or one that takes no spots and no chat.
  if (!isOpen || isOwnPost || !(alreadyHolds || canDirectChat || slotsEnabled)) return null;

  const chatMode = alreadyHolds || canDirectChat;
  const strip = alreadyHolds
    ? { icon: Ticket, text: "You hold a spot on this post" }
    : canDirectChat
      ? { icon: MessageCircle, text: "Chat free with this provider" }
      : isFilled
        ? { icon: Ticket, text: "All response spots are taken" }
        : { icon: Ticket, text: `${left} of ${maxSlots} spots left · ${slotPrice.credits.toLocaleString("en-IN")} credits each` };
  const StripIcon = strip.icon;
  const label = chatMode ? (alreadyHolds ? "Open chat" : "Chat with provider") : isFilled ? "Spots filled" : "Grab a spot";

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#121116] via-[#121116]/90 to-transparent px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-10">
        <div className="pointer-events-auto overflow-hidden rounded-[18px] bg-[#1F1D25] ring-1 ring-inset ring-white/[0.08]">
          <div className="flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-white" style={{ backgroundColor: CINEMA_VIOLET }}>
            <StripIcon className="h-4 w-4 shrink-0" strokeWidth={2.2} />
            <span className="truncate">{strip.text}</span>
          </div>
          <div className="flex items-center gap-2 p-2.5">
            <button
              type="button"
              onClick={primary}
              disabled={busy || (!chatMode && isFilled)}
              className="press flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#E9E8EE] text-[16px] font-semibold text-[#17161B] transition-opacity disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : chatMode ? (
                <MessageCircle className="h-5 w-5" strokeWidth={2.2} />
              ) : (
                <Wallet className="h-5 w-5" strokeWidth={2.2} />
              )}
              {label}
            </button>
            <button
              type="button"
              onClick={secondary}
              aria-label={isOffer && canDirectChat ? (myInterest ? "Interested, send another message" : "Show interest") : "Make offer"}
              className={cn(
                "press relative grid h-12 w-12 shrink-0 place-items-center rounded-[14px] ring-1 ring-inset",
                (isOffer && canDirectChat && !myInterest) || alreadyHolds
                  ? "bg-[#5B45E8] text-white ring-white/10"
                  : "bg-white/[0.06] text-white/85 ring-white/[0.12]",
              )}
            >
              {isOffer && canDirectChat ? <Hand className="h-5 w-5" strokeWidth={2.2} /> : <HandCoins className="h-5 w-5" />}
              {isOffer && canDirectChat && myInterest && (
                <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-[#30D158] text-black ring-2 ring-[#1F1D25]">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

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
          onSent={(conversationId) => {
            setInterestOpen(false);
            queryClient.setQueryData(["my-offer-interest", demand.id], { updatedAt: new Date().toISOString() });
            onClose();
            router.push(`/chats/${conversationId}`);
          }}
        />
      )}
      <MakeOfferDrawer open={offerOpen} onClose={() => setOfferOpen(false)} demandId={demand.id} recipientName={displayName} />
    </>
  );
}
