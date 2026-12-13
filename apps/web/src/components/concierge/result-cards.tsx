"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Bookmark, BookmarkCheck, MapPin, Star, Wifi } from "lucide-react";
import type { PostCard, ProviderCard } from "@/lib/concierge/schemas";
import { cn } from "@/lib/utils";

/** Cards for search results. Everything shown comes from the tool output; nothing private is in it. */

const cardClass = "rounded-2xl border border-white/10 bg-neutral-900/80 p-4 text-left light:border-black/10 light:bg-white/80";
const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

function Reasons({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Why this matches">
      {reasons.map((r) => (
        <li key={r} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-neutral-200 light:bg-black/[0.04] light:text-neutral-800">
          {r}
        </li>
      ))}
    </ul>
  );
}

function SaveButton({ demandId, label }: { demandId: string; label: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  // Saving is the user's own tap on their own bookmarks; the assistant never does it.
  const toggle = async () => {
    setBusy(true);
    try {
      const res = await fetch(saved ? `/api/bookmarks?demandId=${encodeURIComponent(demandId)}` : "/api/bookmarks", {
        method: saved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: saved ? undefined : JSON.stringify({ demandId }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSaved(!saved);
      toast.success(saved ? "Removed from saved" : "Saved");
    } catch {
      toast.error("Couldn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={`${saved ? "Unsave" : "Save"} ${label}`}
      className={cn(actionClass, "border border-white/15 text-white hover:bg-white/5 disabled:opacity-60 light:border-black/15 light:text-neutral-900 light:hover:bg-black/[0.03]")}
    >
      <Icon className="size-4" aria-hidden />
      {saved ? "Saved" : "Save"}
    </button>
  );
}

export function PostResultCard({ post }: { post: PostCard }) {
  const kind = post.type === "offer" ? "Offer" : "Request";
  const where = post.online ? "Online" : post.distanceKm != null ? `${post.distanceKm < 1 ? "<1" : Math.round(post.distanceKm)} km away` : post.location;
  return (
    <article className={cardClass} aria-label={`${kind}: ${post.summary}`}>
      <div className="flex items-center gap-2 text-xs text-neutral-300 light:text-neutral-700">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-semibold",
            post.type === "offer" ? "bg-emerald-500/15 text-emerald-300" : "bg-sky-500/15 text-sky-300",
          )}
        >
          {kind}
        </span>
        {post.niche && <span className="truncate">{post.niche}</span>}
      </div>
      <p className="mt-2 line-clamp-3 text-[15px] leading-snug text-white light:text-neutral-900">{post.summary}</p>
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-300 light:text-neutral-700">
        {post.budgetLabel && (
          <div>
            <dt className="sr-only">Budget</dt>
            <dd className="font-semibold text-white light:text-neutral-900">{post.budgetLabel}</dd>
          </div>
        )}
        {where && (
          <div className="flex items-center gap-1">
            <dt className="sr-only">Location</dt>
            {post.online ? <Wifi className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}
            <dd>{where}</dd>
          </div>
        )}
        {post.spotsLeft != null && post.type === "request" && (
          <div>
            <dt className="sr-only">Response spots</dt>
            <dd>{post.spotsLeft === 1 ? "1 spot left" : `${post.spotsLeft} spots left`}</dd>
          </div>
        )}
        <div className="flex items-center gap-1">
          <dt className="sr-only">Posted by</dt>
          <dd>{post.postedBy ?? "Poster shown after you respond"}</dd>
          {post.verified && <BadgeCheck className="size-4 text-brand-400" aria-label="ID verified" />}
        </div>
      </dl>
      <Reasons reasons={post.reasons} />
      <div className="mt-3 flex gap-2">
        <Link href={`/demands/${post.id}`} className={cn(actionClass, "flex-1 bg-white text-black hover:bg-neutral-200 light:bg-neutral-900 light:text-white")}>
          View {post.isOwn ? "your post" : kind.toLowerCase()}
        </Link>
        {!post.isOwn && <SaveButton demandId={post.id} label={kind.toLowerCase()} />}
      </div>
    </article>
  );
}

export function ProviderResultCard({ provider }: { provider: ProviderCard }) {
  const initials = provider.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <article className={cardClass} aria-label={provider.name}>
      <div className="flex items-start gap-3">
        {provider.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatars come from several hosts
          <img src={provider.avatarUrl} alt="" className="size-11 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-semibold text-white light:bg-black/[0.06] light:text-neutral-900">
            {initials}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h3 className="truncate text-[15px] font-semibold text-white light:text-neutral-900">{provider.name}</h3>
            {provider.verified && <BadgeCheck className="size-4 shrink-0 text-brand-400" aria-label="ID verified" />}
          </div>
          {provider.headline && <p className="line-clamp-2 text-sm text-neutral-300 light:text-neutral-700">{provider.headline}</p>}
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-neutral-300 light:text-neutral-700">
            {provider.rating != null && provider.ratingCount > 0 && (
              <span className="flex items-center gap-0.5">
                <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                <span>
                  {provider.rating.toFixed(1)} <span className="sr-only">out of 5,</span>({provider.ratingCount})
                </span>
              </span>
            )}
            {provider.tier && <span>{provider.tier.charAt(0) + provider.tier.slice(1).toLowerCase()} tier</span>}
            {provider.location && <span>{provider.location}</span>}
          </p>
        </div>
      </div>
      <Reasons reasons={provider.reasons} />
      <Link href={`/u/${provider.id}`} className={cn(actionClass, "mt-3 w-full bg-white text-black hover:bg-neutral-200 light:bg-neutral-900 light:text-white")}>
        View profile
      </Link>
    </article>
  );
}
