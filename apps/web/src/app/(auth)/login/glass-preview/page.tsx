"use client";

// TEMPORARY visual check for the liquid-glass + profile trust work. Delete after review.
import { useState } from "react";
import { Search, ScanLine, SlidersHorizontal, LayoutGrid, Layers } from "lucide-react";
import { AppleGlass } from "@/components/ui/apple-glass";
import { GlassSheet } from "@/components/ui/glass-sheet";
import { TabImage } from "@/components/home/shared";
import { TrustCard } from "@/components/profile/trust-badges";

export default function GlassPreview() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-neutral-950 text-white light:bg-neutral-50 light:text-neutral-900">
      <div className="sticky top-0 z-40 px-4 pb-3 pt-3">
        <AppleGlass variant="bar" radius={12} display="flex" className="h-12 items-center gap-2 rounded-[12px] pl-4 pr-1.5">
          <Search className="h-[18px] w-[18px] text-white/70 light:text-black/55" />
          <span className="flex-1 text-[15px] text-white/60 light:text-black/50">Search plumbers</span>
          <span className="grid h-9 w-9 place-items-center"><ScanLine className="h-[18px] w-[18px]" /></span>
        </AppleGlass>
      </div>

      <div className="flex gap-2 px-3 py-3">
        {["All", "Home", "Auto", "Tech", "Food"].map((c, i) => (
          <div key={c} className="flex w-[64px] flex-col items-center gap-1.5">
            <TabImage active={i === 0}>
              <span className="text-[18px]">{["◎", "⌂", "⚙", "⌘", "☕"][i]}</span>
            </TabImage>
            <span className="text-[11px]">{c}</span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 px-4 py-2">
        <AppleGlass variant="bar" radius={23} className="min-w-0 flex-1 rounded-full">
          <div className="flex p-1">
            <span className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-white/[0.18] text-[14px] font-semibold light:bg-white/90"><LayoutGrid className="h-4 w-4" />All Posts</span>
            <span className="flex h-[38px] flex-1 items-center justify-center gap-1.5 text-[14px] font-semibold opacity-70"><Layers className="h-4 w-4" />For you</span>
          </div>
        </AppleGlass>
        <AppleGlass variant="control" radius={23} className="rounded-full">
          <button type="button" onClick={() => setOpen(true)} className="grid h-[46px] w-[46px] place-items-center"><SlidersHorizontal className="h-4 w-4" /></button>
        </AppleGlass>
      </div>

      <div className="px-4 py-3">
        <TrustCard
          trust={{
            overall: 4.6,
            ratingCount: 23,
            badge: "TOP_RATED",
            roles: [{ role: "VENDOR", tier: "GOLD" }, { role: "SEEKER", tier: "SILVER" }],
            badges: ["VERIFIED", "FAST_RESPONDER", "ON_TIME", "REPEAT_CLIENTS"],
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 pb-40">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl" style={{ background: `hsl(${i * 37} 70% 50%)` }}>
            <div className="h-40 p-3 text-[22px] font-bold">Post {i + 1} — bright content to bend</div>
          </div>
        ))}
      </div>

      <GlassSheet open={open} onClose={() => setOpen(false)} title="Filters">
        <div className="space-y-2 px-5 pb-4 text-[15px]">
          <p>Distance · Posted · Tags</p>
          <p className="opacity-60">The page behind should bend at the rim and frost in the middle.</p>
        </div>
      </GlassSheet>
    </div>
  );
}
