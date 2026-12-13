import { BadgeCheck, Clock, Repeat2, ShieldCheck, Sparkles, Star, Zap, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BADGE_LABEL,
  ROLE_LABEL,
  TIER_LABEL,
  type BadgeCode,
  type TrustRoleCode,
  type TrustTierCode,
} from "@/lib/trust-labels";

/* Trust marks shown on profiles: star rating, per-role tier medals and earned
   badges. Server-safe (no hooks), so both the own-profile tab and /u/[id] use it. */

/* ── Stars ─────────────────────────────────────────────────────────── */

/** Five stars filled to `value` (0–5), partial stars included. */
export function RatingStars({ value, size = 14, className }: { value: number | null; size?: number; className?: string }) {
  const v = Math.max(0, Math.min(5, value ?? 0));
  return (
    <span className={cn("inline-flex items-center gap-[2px]", className)} aria-label={value != null ? `${v.toFixed(1)} out of 5` : "No ratings yet"}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, v - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star className="absolute inset-0 text-white/20 light:text-black/15" style={{ width: size, height: size }} strokeWidth={0} fill="currentColor" />
            {fill > 0 && (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className="text-amber-400" style={{ width: size, height: size }} strokeWidth={0} fill="currentColor" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/* ── Tier medals ───────────────────────────────────────────────────── */

const MEDAL: Record<TrustTierCode, { disc: string; ring: string; text: string }> = {
  NEW: {
    disc: "bg-[linear-gradient(145deg,#5b5b63,#2d2d33)] light:bg-[linear-gradient(145deg,#e4e4e9,#c7c7cf)]",
    ring: "ring-white/15 light:ring-black/10",
    text: "text-white/85 light:text-neutral-700",
  },
  BRONZE: {
    disc: "bg-[linear-gradient(145deg,#f3c39a,#b8733a_55%,#7a4520)]",
    ring: "ring-[#f3c39a]/40",
    text: "text-[#fff3e8]",
  },
  SILVER: {
    disc: "bg-[linear-gradient(145deg,#ffffff,#c9ccd3_50%,#8a8f99)]",
    ring: "ring-white/50",
    text: "text-[#3b3f47]",
  },
  GOLD: {
    disc: "bg-[linear-gradient(145deg,#fff1b0,#f5c542_50%,#b8860b)]",
    ring: "ring-[#fff1b0]/50",
    text: "text-[#5a3d00]",
  },
};

/** "Provider · Gold" with a small metallic medal. */
export function TierMedal({ role, tier }: { role: TrustRoleCode; tier: TrustTierCode }) {
  const m = MEDAL[tier];
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] py-1 pl-1 pr-3 ring-1 ring-inset ring-white/[0.08] light:bg-white light:ring-black/[0.06]">
      <span
        className={cn(
          "grid h-6 w-6 place-items-center rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_1px_2px_rgb(0_0_0/0.3)] ring-1",
          m.disc,
          m.ring,
          m.text,
        )}
      >
        <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.4} />
      </span>
      <span className="text-[12.5px] font-semibold leading-none">
        {ROLE_LABEL[role]}
        <span className="font-medium text-white/55 light:text-black/50"> · {TIER_LABEL[tier]}</span>
      </span>
    </span>
  );
}

/* ── Badges ────────────────────────────────────────────────────────── */

const BADGE_ICON: Record<BadgeCode, { icon: LucideIcon; tone: string }> = {
  VERIFIED: { icon: BadgeCheck, tone: "bg-sky-500/15 text-sky-400 light:text-sky-600" },
  FAST_RESPONDER: { icon: Zap, tone: "bg-amber-400/15 text-amber-300 light:text-amber-600" },
  ON_TIME: { icon: Clock, tone: "bg-emerald-500/15 text-emerald-400 light:text-emerald-600" },
  REPEAT_CLIENTS: { icon: Repeat2, tone: "bg-violet-500/15 text-violet-300 light:text-violet-600" },
};

export function TrustBadge({ code }: { code: BadgeCode }) {
  const b = BADGE_ICON[code] ?? { icon: Sparkles, tone: "bg-white/10 text-white/80 light:text-neutral-700" };
  const Icon = b.icon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] py-1 pl-1 pr-2.5 ring-1 ring-inset ring-white/[0.08] light:bg-white light:ring-black/[0.06]">
      <span className={cn("grid h-5 w-5 place-items-center rounded-full", b.tone)}>
        <Icon className="h-3 w-3" strokeWidth={2.6} />
      </span>
      <span className="text-[12px] font-medium leading-none text-white/85 light:text-neutral-800">{BADGE_LABEL[code] ?? code}</span>
    </span>
  );
}

/** Top-rated / rising mark from the rating summary. */
export function RatingMark({ badge }: { badge: "NEW" | "RISING" | "TOP_RATED" }) {
  if (badge === "NEW") return null;
  const top = badge === "TOP_RATED";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-semibold",
        top ? "bg-amber-400/15 text-amber-300 light:text-amber-700" : "bg-sky-500/15 text-sky-300 light:text-sky-700",
      )}
    >
      <Sparkles className="h-3 w-3" strokeWidth={2.4} />
      {top ? "Top rated" : "Rising"}
    </span>
  );
}

/* ── The card ──────────────────────────────────────────────────────── */

export interface TrustSummary {
  overall: number | null;
  ratingCount: number;
  badge: "NEW" | "RISING" | "TOP_RATED";
  roles: Array<{ role: TrustRoleCode; tier: TrustTierCode }>;
  badges: BadgeCode[];
}

/** Rating + tiers + badges in one calm card. */
export function TrustCard({ trust, className }: { trust: TrustSummary; className?: string }) {
  const rated = trust.ratingCount > 0 && trust.overall != null;
  return (
    <div
      className={cn(
        "rounded-[20px] bg-white/[0.04] p-4 ring-1 ring-inset ring-white/[0.07] light:bg-white light:shadow-[0_1px_2px_rgb(0_0_0/0.04)] light:ring-black/[0.05]",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="text-[30px] font-bold leading-none tabular-nums tracking-[-0.03em]">{rated ? trust.overall!.toFixed(1) : "—"}</span>
        <div className="min-w-0">
          <RatingStars value={rated ? trust.overall : 0} size={15} />
          <p className="mt-1 text-[12px] leading-none text-white/55 light:text-black/50">
            {rated ? `${trust.ratingCount} ${trust.ratingCount === 1 ? "rating" : "ratings"}` : "No ratings yet"}
          </p>
        </div>
        <span className="ml-auto">
          <RatingMark badge={trust.badge} />
        </span>
      </div>

      {(trust.roles.length > 0 || trust.badges.length > 0) && (
        <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3.5 light:border-black/[0.06]">
          {trust.roles.map((r) => (
            <TierMedal key={r.role} role={r.role} tier={r.tier} />
          ))}
          {trust.badges.map((code) => (
            <TrustBadge key={code} code={code} />
          ))}
        </div>
      )}
    </div>
  );
}
