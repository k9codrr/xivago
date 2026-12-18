import { BadgeCheck, Clock, Repeat2, ShieldCheck, Sparkles, Star, Zap, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ReportRatingButton } from "@/components/profile/report-rating-button";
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
  /** Each role's tier, with that role's own rating when there is one. */
  roles: Array<{ role: TrustRoleCode; tier: TrustTierCode; overall?: number | null; ratingCount?: number }>;
  badges: BadgeCode[];
  /** Averages of the four things every rating scores. */
  criteria?: { responsiveness: number | null; quality: number | null; timeliness: number | null; value: number | null };
  /** Latest written reviews, newest first. */
  reviews?: Array<{ id?: string; name: string; avatarUrl: string | null; comment: string; createdAt: string }>;
}

const CRITERIA: Array<{ key: keyof NonNullable<TrustSummary["criteria"]>; label: string }> = [
  { key: "responsiveness", label: "Responsive" },
  { key: "quality", label: "Quality" },
  { key: "timeliness", label: "On time" },
  { key: "value", label: "Value" },
];

const CARD =
  "rounded-[22px] bg-white/[0.04] ring-1 ring-inset ring-white/[0.07] light:bg-white light:shadow-[0_1px_2px_rgb(0_0_0/0.04)] light:ring-black/[0.05]";

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/**
 * Ratings & trust, App Store style: the score and its count on the left, the four
 * rated qualities as bars on the right, then role medals, badges and the latest
 * reviews as cards that scroll sideways.
 */
export function TrustCard({ trust, footer, className }: { trust: TrustSummary; footer?: ReactNode; className?: string }) {
  const rated = trust.ratingCount > 0 && trust.overall != null;
  const criteria = trust.criteria;
  const reviews = trust.reviews ?? [];

  return (
    <div className={cn("space-y-2.5", className)}>
      <div className={cn(CARD, "p-4")}>
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold tracking-[-0.01em]">Ratings &amp; trust</p>
          <RatingMark badge={trust.badge} />
        </div>

        {rated ? (
          <div className="mt-3 flex items-stretch gap-4">
            <div className="flex w-[92px] shrink-0 flex-col items-center justify-center rounded-2xl bg-white/[0.05] py-3 light:bg-black/[0.03]">
              <span className="text-[38px] font-bold leading-none tabular-nums tracking-[-0.04em]">{trust.overall!.toFixed(1)}</span>
              <RatingStars value={trust.overall} size={11} className="mt-1.5" />
              <span className="mt-1.5 text-[11px] leading-none text-white/50 light:text-black/45">
                {trust.ratingCount} {trust.ratingCount === 1 ? "rating" : "ratings"}
              </span>
            </div>
            {criteria && (
              <dl className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                {CRITERIA.map(({ key, label }) => {
                  const v = criteria[key];
                  return (
                    <div key={key} className="flex items-center gap-2.5">
                      <dt className="w-[66px] shrink-0 text-[12px] text-white/60 light:text-black/55">{label}</dt>
                      <dd className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.08] light:bg-black/[0.06]">
                        <span className="block h-full rounded-full bg-amber-400" style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                      </dd>
                      <span className="w-6 shrink-0 text-right text-[12px] font-semibold tabular-nums">{v != null ? v.toFixed(1) : "—"}</span>
                    </div>
                  );
                })}
              </dl>
            )}
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3 light:bg-black/[0.03]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-400/15 text-amber-400">
              <Star className="h-5 w-5" fill="currentColor" strokeWidth={0} />
            </span>
            <p className="text-[13px] leading-snug text-white/60 light:text-black/55">
              No ratings yet. They show up here after a deal is done and the other side rates it.
            </p>
          </div>
        )}

        {trust.roles.length > 0 && (
          <div className="mt-3.5 space-y-2 border-t border-white/[0.06] pt-3.5 light:border-black/[0.06]">
            {trust.roles.map((r) => (
              <div key={r.role} className="flex items-center justify-between gap-2">
                <TierMedal role={r.role} tier={r.tier} />
                {r.ratingCount ? (
                  <span className="flex items-center gap-1 text-[12px] text-white/55 light:text-black/50">
                    <Star className="h-3 w-3 text-amber-400" fill="currentColor" strokeWidth={0} />
                    <span className="font-semibold tabular-nums text-white light:text-neutral-900">{r.overall != null ? r.overall.toFixed(1) : "—"}</span>
                    ({r.ratingCount})
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {trust.badges.length > 0 && (
          <div className={cn("flex flex-wrap gap-1.5", trust.roles.length > 0 ? "mt-3" : "mt-3.5 border-t border-white/[0.06] pt-3.5 light:border-black/[0.06]")}>
            {trust.badges.map((code) => (
              <TrustBadge key={code} code={code} />
            ))}
          </div>
        )}

        {footer}
      </div>

      {reviews.length > 0 && (
        <div className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {reviews.map((r, i) => (
            <figure key={i} className={cn(CARD, "w-[78%] max-w-[300px] shrink-0 snap-start p-3.5")}>
              <figcaption className="flex items-center gap-2">
                {r.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[12px] font-semibold light:bg-black/[0.06]">
                    {r.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{r.name}</span>
                <span className="shrink-0 text-[11px] text-white/45 light:text-black/40">{shortDate(r.createdAt)}</span>
              </figcaption>
              <blockquote className="mt-2 line-clamp-3 text-[13px] leading-snug text-white/75 light:text-black/70">{r.comment}</blockquote>
              {r.id && <ReportRatingButton ratingId={r.id} />}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
