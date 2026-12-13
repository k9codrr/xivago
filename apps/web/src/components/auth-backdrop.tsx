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
    pos: "left-[6%] top-[14%] -rotate-[7deg]",
    delay: "0s",
  },
  {
    kind: "Offer",
    icon: Tag,
    title: "Home tutor · Maths & Physics",
    meta: "Online · ₹600 / session",
    pos: "right-[5%] top-[27%] rotate-[6deg]",
    delay: "-2.5s",
  },
  {
    kind: "Request",
    icon: Megaphone,
    title: "Logo + brand kit for a café",
    meta: "Bengaluru · ₹8,000",
    pos: "left-[10%] top-[42%] -rotate-[3deg]",
    delay: "-5s",
  },
] as const;

export function AuthBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-black light:bg-neutral-50", className)}>
      {/* A single key light from above, in brand indigo. No coloured blobs. */}
      <div className="absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(ellipse_75%_55%_at_50%_0%,rgb(99_102_241/0.22),transparent_72%)]" />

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
      <XivagoMark size={520} className="absolute -right-40 top-[2%] rotate-12 text-white/[0.035] light:text-black/[0.035]" />

      {/* Floating glass post cards */}
      {CARDS.map(({ kind, icon: Icon, title, meta, pos, delay }) => (
        <div key={title} className={cn("auth-float absolute w-[62%] max-w-[260px]", pos)} style={{ animationDelay: delay }}>
          <div
            className="rounded-[22px] bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10 backdrop-blur-xl light:bg-black/[0.04] light:ring-black/10"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-white/60 light:text-black/60">
                <Icon className="h-3.5 w-3.5" /> {kind}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] text-white/60 light:text-black/60">
                <Star className="h-3 w-3 fill-white/70 text-white/70 light:fill-neutral-900/70 light:text-black/70" /> 4.9
              </span>
            </div>
            <p className="mt-2 text-[14px] font-semibold leading-snug text-white light:text-neutral-900">{title}</p>
            <p className="mt-0.5 text-[12px] text-white/55 light:text-black/55">{meta}</p>
            <div className="mt-3 flex items-center -space-x-1.5">
              {["bg-neutral-300", "bg-neutral-400", "bg-neutral-500"].map((c) => (
                <span key={c} className={cn("h-5 w-5 rounded-full ring-2 ring-black light:ring-white", c)} />
              ))}
              <span className="pl-3 text-[11px] text-white/50 light:text-black/50">3 responses</span>
            </div>
          </div>
        </div>
      ))}

      {/* Fade into the solid area that holds the buttons */}
      <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent via-black/90 to-black" />
    </div>
  );
}
