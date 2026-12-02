import { Megaphone, Star, Tag } from "lucide-react";
import { XivagoMark } from "@/components/xivago-logo";
import { cn } from "@/lib/utils";

/**
 * Login / signup background drawn in the app's own language instead of a stock
 * photo: black canvas, soft brand glows, the X mark, and liquid-glass post cards
 * (offers and requests, as they appear in the feed) drifting slowly.
 */
const CARDS = [
  {
    kind: "Request",
    icon: Megaphone,
    title: "Need a wedding photographer",
    meta: "Jaipur · ₹25,000",
    tint: "from-sky-400/25",
    pos: "left-[6%] top-[14%] -rotate-[7deg]",
    delay: "0s",
  },
  {
    kind: "Offer",
    icon: Tag,
    title: "Home tutor · Maths & Physics",
    meta: "Online · ₹600 / session",
    tint: "from-emerald-400/25",
    pos: "right-[5%] top-[27%] rotate-[6deg]",
    delay: "-2.5s",
  },
  {
    kind: "Request",
    icon: Megaphone,
    title: "Logo + brand kit for a café",
    meta: "Bengaluru · ₹8,000",
    tint: "from-violet-400/25",
    pos: "left-[10%] top-[42%] -rotate-[3deg]",
    delay: "-5s",
  },
] as const;

export function AuthBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-[#050506]", className)}>
      {/* Brand glows */}
      <div className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-emerald-500/20 blur-[110px]" />
      <div className="absolute -right-28 top-[18%] h-[380px] w-[380px] rounded-full bg-sky-500/20 blur-[110px]" />
      <div className="absolute left-1/3 top-[40%] h-[260px] w-[260px] rounded-full bg-violet-500/10 blur-[100px]" />

      {/* Fine dot grid, fading out downwards */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage: "radial-gradient(rgb(255 255 255 / 0.5) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "linear-gradient(to bottom, #000 0%, #000 35%, transparent 65%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 35%, transparent 65%)",
        }}
      />

      {/* Oversized X mark watermark */}
      <XivagoMark size={520} className="absolute -right-40 top-[2%] rotate-12 text-white/[0.035]" />

      {/* Floating glass post cards */}
      {CARDS.map(({ kind, icon: Icon, title, meta, tint, pos, delay }) => (
        <div key={title} className={cn("auth-float absolute w-[62%] max-w-[260px]", pos)} style={{ animationDelay: delay }}>
          <div
            className={cn(
              "liquid-glass-btn rounded-[22px] bg-gradient-to-br to-transparent p-3.5",
              tint,
            )}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/70">
                <Icon className="h-3.5 w-3.5" /> {kind}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] text-white/60">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> 4.9
              </span>
            </div>
            <p className="mt-2 text-[14px] font-semibold leading-snug text-white">{title}</p>
            <p className="mt-0.5 text-[12px] text-white/55">{meta}</p>
            <div className="mt-3 flex items-center -space-x-1.5">
              {["bg-amber-300", "bg-rose-300", "bg-sky-300"].map((c) => (
                <span key={c} className={cn("h-5 w-5 rounded-full ring-2 ring-black/40", c)} />
              ))}
              <span className="pl-3 text-[11px] text-white/50">3 responses</span>
            </div>
          </div>
        </div>
      ))}

      {/* Fade into the solid area that holds the buttons */}
      <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent via-[#050506]/90 to-[#050506]" />
    </div>
  );
}
