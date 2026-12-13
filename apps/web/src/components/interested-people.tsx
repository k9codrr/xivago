"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Hand, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import type { InterestedPerson } from "@/lib/offer-interest";

export function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** One person who showed interest: avatar, name (links to their profile), their message and a Message button. */
export function InterestedPersonRow({ person, onNavigate }: { person: InterestedPerson; onNavigate?: () => void }) {
  const router = useRouter();
  const [opening, setOpening] = useState(false);
  const name = person.user.companyName ?? person.user.name ?? "Someone";

  async function openChat() {
    if (opening) return;
    void haptic("light");
    if (person.conversationId) {
      onNavigate?.();
      router.push(`/chats/${person.conversationId}`);
      return;
    }
    setOpening(true);
    try {
      const res = await fetch(`/api/users/${person.user.id}/conversation`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.conversation?.id) {
        toast.error(data?.error?.message ?? "Could not open the chat.");
        return;
      }
      onNavigate?.();
      router.push(`/chats/${data.conversation.id}`);
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="flex items-center gap-3 py-2.5">
      <Link href={`/u/${person.user.id}`} onClick={onNavigate} className="shrink-0">
        {person.user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={person.user.avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover ring-1 ring-white/10 light:ring-black/10" />
        ) : (
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-[14px] font-semibold text-white/80 light:bg-black/[0.06] light:text-black/80">
            {initials(name)}
          </span>
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/u/${person.user.id}`} onClick={onNavigate} className="flex items-center gap-1">
          <span className="truncate text-[15px] font-semibold text-white light:text-neutral-900">{name}</span>
          {person.user.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-brand-400" />}
          <span className="shrink-0 text-[12px] text-white/40 light:text-black/40">· {timeAgo(person.updatedAt)}</span>
        </Link>
        <p className="truncate text-[13.5px] text-white/60 light:text-black/60">&ldquo;{person.message}&rdquo;</p>
      </div>
      <button
        type="button"
        onClick={openChat}
        disabled={opening}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13.5px] font-semibold text-black transition active:scale-95 light:bg-neutral-900 light:text-white"
      >
        {opening ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
        Message
      </button>
    </div>
  );
}

/** "N people interested" for the provider viewing their own offer post. */
export function OfferInterestsPanel({ demandId, onNavigate, className }: { demandId: string; onNavigate?: () => void; className?: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["offer-interests", demandId],
    queryFn: async () => {
      const res = await fetch(`/api/demands/${demandId}/interest`);
      if (!res.ok) throw new Error("Could not load interests");
      return (await res.json()) as { count?: number; interests?: InterestedPerson[] };
    },
    staleTime: 30_000,
  });
  const interests = data?.interests ?? [];

  return (
    <section className={cn("rounded-[20px] bg-white/[0.06] px-4 py-3 ring-1 ring-white/10 light:bg-black/[0.04] light:ring-black/10", className)}>
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF9933]/20">
          <Hand className="h-4 w-4 text-[#FFB547]" />
        </span>
        <h3 className="text-[15px] font-semibold text-white light:text-neutral-900">
          {isLoading ? "Interested people" : `${interests.length} ${interests.length === 1 ? "person" : "people"} interested`}
        </h3>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-white/50 light:text-black/50" />
        </div>
      ) : interests.length === 0 ? (
        <p className="py-3 text-[13.5px] text-white/50 light:text-black/50">
          No one yet. When someone taps &ldquo;Show interest&rdquo;, they&apos;ll show up here and in your chats.
        </p>
      ) : (
        <div className="mt-1 divide-y divide-white/[0.06] light:divide-black/[0.06]">
          {interests.map((p) => (
            <InterestedPersonRow key={p.id} person={p} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </section>
  );
}
