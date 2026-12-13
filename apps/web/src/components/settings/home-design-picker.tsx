"use client";

/* eslint-disable @next/next/no-img-element -- tiny static previews */
import { Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHaptic } from "@/components/ui/haptic";
import { HOME_DESIGNS, type HomeDesign } from "@/lib/home-design";

export const HOME_DESIGN_LABELS: Record<HomeDesign, { title: string; hint: string }> = {
  classic: { title: "Classic", hint: "The original: big hero, category shelf, posts" },
  bazaar: { title: "Bazaar", hint: "Shortcuts, a peeking hero that tints the page, quick rails" },
  aisle: { title: "Aisle", hint: "Live count, colour-changing tabs, tile grids and stores" },
  dusk: { title: "Dusk", hint: "Night-out look: violet header, dark tiles, spotlight, chip rails" },
};

/* Miniature phone screens of each design, drawn with the same real images the pages use. */

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative aspect-[9/16] w-full overflow-hidden rounded-[14px] bg-black ring-1 ring-white/10 light:bg-neutral-50 light:ring-black/10", className)}>
      {children}
    </div>
  );
}

function ClassicPreview() {
  return (
    <Frame>
      <div className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgb(99_102_241/0.3),transparent_70%)]" />
      <div className="relative flex items-center justify-between px-1.5 pt-1.5">
        <span className="h-3 w-3 rounded-full bg-white/20 light:bg-black/[0.12]" />
        <span className="text-[6px] font-black italic text-white light:text-neutral-900">xivago</span>
        <span className="h-3 w-3 rounded-full bg-white/20 light:bg-black/[0.12]" />
      </div>
      <p className="relative px-1.5 pt-1 text-[7px] font-semibold text-white light:text-neutral-900">Sector 18</p>
      <div className="relative mx-1.5 mt-1 h-[44%] overflow-hidden rounded-[7px] bg-neutral-800 light:bg-neutral-100">
        <img src="/cities/mumbai.jpg" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black to-transparent light:from-neutral-50" />
        <span className="absolute bottom-1 left-1 h-1 w-8 rounded-full bg-white light:bg-neutral-900" />
      </div>
      <p className="relative px-1.5 pt-1 text-[6px] font-semibold text-white light:text-neutral-900">Categories</p>
      <div className="relative flex gap-1 px-1.5 pt-0.5">
        {["legal", "health", "finance", "travel"].map((c) => (
          <span key={c} className="grid h-5 w-5 place-items-center rounded-[5px] bg-neutral-900 light:bg-white">
            <img src={`/categories/${c}.png`} alt="" className="h-4 w-4 object-contain" />
          </span>
        ))}
      </div>
    </Frame>
  );
}

function BazaarPreview() {
  return (
    <Frame>
      <div className="absolute inset-x-0 top-0 h-[70%] bg-gradient-to-b from-[#E3B23C]/60 via-[#E3B23C]/20 to-transparent" />
      <div className="relative flex gap-0.5 px-1 pt-1.5">
        {["megaphone", "rocket", "gift", "groups"].map((i) => (
          <span key={i} className="grid h-4 flex-1 place-items-center rounded-[3px] bg-white/15 light:bg-black/[0.09]">
            <img src={`/explore/${i}.png`} alt="" className="h-2.5 w-2.5 object-contain" />
          </span>
        ))}
      </div>
      <div className="relative mx-1 mt-1 flex h-3 items-center gap-0.5 rounded-[3px] bg-white px-1 light:bg-neutral-900">
        <Search className="h-1.5 w-1.5 text-neutral-600 light:text-neutral-400" strokeWidth={3} />
        <span className="h-0.5 w-6 rounded-full bg-neutral-300" />
      </div>
      <div className="relative flex justify-between px-1.5 pt-1">
        {["finance", "legal", "health", "tech"].map((c, i) => (
          <span key={c} className="flex flex-col items-center">
            <img src={`/categories/${c}.png`} alt="" className="h-2.5 w-2.5 object-contain" />
            <span className={cn("mt-0.5 h-[1.5px] w-2 rounded-full", i === 0 ? "bg-white light:bg-neutral-900" : "bg-transparent")} />
          </span>
        ))}
      </div>
      <div className="relative mt-1 flex gap-1 pl-1">
        <div className="relative h-[52px] w-[78%] shrink-0 overflow-hidden rounded-[6px] bg-[#E3B23C]/40">
          <img src="/categories/finance.png" alt="" className="absolute bottom-1 left-1/2 h-1/2 -translate-x-1/2 object-contain" />
          <span className="absolute left-1 top-1 h-1 w-7 rounded-full bg-white light:bg-neutral-900" />
          <span className="absolute left-1 top-2.5 h-1 w-5 rounded-full bg-white/70 light:bg-neutral-900/70" />
        </div>
        <div className="h-[52px] w-[30%] shrink-0 rounded-[6px] bg-[#2DB4E3]/40" />
      </div>
      <div className="relative mt-1 grid grid-cols-2 gap-1 px-1">
        {["legal", "health"].map((c) => (
          <span key={c} className="grid aspect-square place-items-center rounded-[4px] bg-[radial-gradient(circle,rgb(46_196_166/0.45),rgb(46_196_166/0.1))]">
            <img src={`/categories/${c}.png`} alt="" className="h-3/5 object-contain" />
          </span>
        ))}
      </div>
    </Frame>
  );
}

function AislePreview() {
  return (
    <Frame>
      <div className="absolute inset-x-0 top-0 h-[60%] bg-gradient-to-b from-[#6366F1]/55 via-[#6366F1]/20 to-transparent" />
      <div className="relative flex items-start justify-between px-1.5 pt-1.5">
        <div>
          <p className="text-[4.5px] font-semibold text-white/70 light:text-black/70">Good evening</p>
          <p className="text-[8px] font-extrabold leading-none text-white light:text-neutral-900">Open posts</p>
          <p className="text-[4.5px] font-bold uppercase text-white/80 light:text-black/80">Near Noida ▾</p>
        </div>
        <img src="/explore/coin.png" alt="" className="h-3 w-3 object-contain" />
      </div>
      <div className="relative mx-1 mt-1 h-3 rounded-[3px] bg-black/60 ring-1 ring-white/15" />
      <div className="relative flex justify-between px-1 pt-1">
        {["package", "legal", "health", "pets", "tech"].map((c, i) => (
          <img
            key={c}
            src={i === 0 ? "/explore/package.png" : `/categories/${c}.png`}
            alt=""
            className="h-2.5 w-2.5 object-contain"
          />
        ))}
      </div>
      <div className="relative flex items-center px-1.5 pt-1">
        <p className="flex-1 text-[6.5px] font-black uppercase italic leading-[0.95] text-white light:text-neutral-900">
          Post once.
          <br />
          <span className="text-[#A5B4FC]">Get offers.</span>
        </p>
        <img src="/explore/megaphone.png" alt="" className="h-6 w-6 object-contain" />
      </div>
      <div className="relative mt-1 grid grid-cols-3 grid-rows-2 gap-0.5 px-1">
        <span className="row-span-2 rounded-[3px] bg-neutral-900 ring-1 ring-white/10 light:bg-white light:ring-black/10" />
        {["finance", "legal", "health", "travel"].map((c) => (
          <span key={c} className="grid h-5 place-items-center rounded-[3px] bg-white/10 light:bg-black/[0.06]">
            <img src={`/categories/${c}.png`} alt="" className="h-3 w-3 object-contain" />
          </span>
        ))}
      </div>
      <div className="relative mt-1 grid grid-cols-4 gap-0.5 px-1">
        {["family", "pets", "beauty", "creative"].map((c) => (
          <span key={c} className="grid aspect-square place-items-center rounded-[3px] bg-[#F2786B]/25">
            <img src={`/categories/${c}.png`} alt="" className="h-3/4 object-contain" />
          </span>
        ))}
      </div>
    </Frame>
  );
}

function DuskPreview() {
  return (
    <Frame className="bg-[#17161B]">
      <div className="absolute inset-x-0 top-0 h-[72%] bg-[linear-gradient(180deg,#2A1470_0%,#4B27B8_60%,#17161B_100%)]" />
      <div className="relative flex items-center gap-1 px-1.5 pt-1.5">
        <span className="h-2 w-2 rounded-full bg-white" />
        <span className="h-1 w-7 rounded-full bg-white" />
        <span className="ml-auto h-3 w-3 rounded-full bg-[#6C55F5]/70 ring-1 ring-[#B8A9FF]/50" />
        <span className="h-3 w-3 rounded-full bg-white/25" />
      </div>
      <div className="relative mt-1.5 h-[2px] mx-1.5 bg-[radial-gradient(circle,#CBBEFF_0.6px,transparent_1px)] bg-[length:4px_2px]" />
      <p className="relative mt-0.5 text-center text-[11px] font-black leading-none tracking-tight text-white">POST ONCE</p>
      <p className="relative mt-0.5 flex justify-center gap-0.5">
        {["GET", "OFFERS"].map((w) => (
          <span key={w} className="rounded-[2px] border border-white bg-[#3B1D96] px-0.5 text-[5px] font-black leading-[7px] text-white">{w}</span>
        ))}
      </p>
      <div className="relative mt-0.5 h-[2px] mx-1.5 bg-[radial-gradient(circle,#CBBEFF_0.6px,transparent_1px)] bg-[length:4px_2px]" />
      <div className="relative mt-2 grid grid-cols-3 gap-[3px] px-1">
        {["legal", "health", "finance", "real-estate", "career", "tech"].map((c) => (
          <span key={c} className="flex h-6 flex-col items-center rounded-[3px] bg-[#1E1B26]/95 pt-0.5">
            <img src={`/categories/${c}.png`} alt="" className="h-3 w-3 object-contain" />
            <span className="mt-0.5 h-[2px] w-3 rounded-full bg-white/80" />
          </span>
        ))}
      </div>
      <div className="relative mt-2 flex items-end justify-center gap-1">
        <span className="h-9 w-6 rounded-[3px] bg-white/10 opacity-60" />
        <span className="relative h-11 w-8 overflow-hidden rounded-[4px] bg-[#2A1F4A]">
          <img src="/cities/mumbai.jpg" alt="" className="h-full w-full object-cover" />
          <span className="absolute inset-x-0 bottom-0 h-1.5 bg-[#5B45E8]" />
        </span>
        <span className="h-9 w-6 rounded-[3px] bg-white/10 opacity-60" />
      </div>
      <div className="relative mt-1.5 flex gap-[3px] px-1">
        <span className="h-3 flex-1 rounded-[3px] bg-[#7A2E36]" />
        <span className="h-3 flex-1 rounded-[3px] bg-[#22663F]" />
      </div>
    </Frame>
  );
}

const PREVIEWS: Record<HomeDesign, () => React.JSX.Element> = {
  classic: ClassicPreview,
  bazaar: BazaarPreview,
  aisle: AislePreview,
  dusk: DuskPreview,
};

export function HomeDesignPicker({ value: current, onChange }: { value: HomeDesign; onChange: (v: HomeDesign) => void }) {
  const tap = useHaptic("light");

  return (
    <div role="radiogroup" aria-label="Home page design" className="grid grid-cols-2 gap-2.5">
      {HOME_DESIGNS.map((design) => {
        const selected = design === current;
        const Preview = PREVIEWS[design];
        return (
          <button
            key={design}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              tap();
              onChange(design);
            }}
            className={cn(
              "flex flex-col gap-2.5 rounded-[18px] border-2 p-2 text-left transition-colors",
              selected ? "border-brand-500 bg-brand-600/[0.08]" : "border-neutral-800 hover:border-neutral-700 light:border-neutral-200 light:hover:border-neutral-300",
            )}
          >
            <Preview />
            <div className="flex items-start justify-between gap-1.5 px-0.5">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold">
                  {HOME_DESIGN_LABELS[design].title}
                </p>
                {design === "classic" && <p className="text-[11px] text-neutral-500">Default</p>}
              </div>
              <span
                className={cn(
                  "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2",
                  selected ? "border-brand-500 bg-brand-600 text-white" : "border-neutral-700 light:border-neutral-300",
                )}
              >
                {selected && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
              </span>
            </div>
          </button>
        );
      })}
      <div className="col-span-2 mt-1 space-y-1.5 rounded-2xl bg-neutral-900/80 p-3.5 ring-1 ring-white/[0.05] light:bg-white/80 light:ring-black/5">
        {HOME_DESIGNS.map((d) => (
          <p key={d} className="text-[12.5px] leading-snug text-neutral-400 light:text-neutral-500">
            <span className="font-semibold text-white light:text-neutral-900">{HOME_DESIGN_LABELS[d].title}</span> · {HOME_DESIGN_LABELS[d].hint}
          </p>
        ))}
      </div>
    </div>
  );
}
