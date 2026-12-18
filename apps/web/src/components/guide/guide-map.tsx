"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { PageHeader } from "@/components/page-header";
import { PENDING_TOUR_KEY, PLATFORM_MAP, type MapArea } from "@/lib/guide";
import { DemoClip } from "@/components/guide/demo-clip";

/**
 * "How xivago works": the map of the platform. Every area with what it is,
 * how to use it step by step, why it's there, a demo where there is one, and
 * a link to open it. Also replays the welcome intro and the Home tour.
 */
export function GuideMap() {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(
    PLATFORM_MAP[0]?.areas[0]?.id ?? null,
  );

  const replay = (what: "intro" | "tour") => {
    void haptic("light");
    try {
      sessionStorage.setItem(PENDING_TOUR_KEY, what);
    } catch {
      /* ignore */
    }
    router.push("/");
  };

  return (
    <main className="min-h-dvh bg-black px-4 pb-16 text-white light:bg-neutral-50 light:text-neutral-900">
      <PageHeader title="How xivago works" />

      <div className="pt-5">
        <h1 className="px-1 text-[28px] font-bold leading-tight tracking-[-0.02em]">
          Find it, ask for it, get it done.
        </h1>
        <p className="mt-2 px-1 text-[15px] leading-relaxed text-neutral-400 light:text-neutral-500">
          xivago connects people who need something with people who provide it.
          Here&apos;s what every part of the app does.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => replay("intro")}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-neutral-900 text-[15px] font-medium ring-1 ring-white/[0.06] active:opacity-70 light:bg-white light:ring-black/[0.06]"
          >
            <Play className="h-4 w-4" fill="currentColor" /> Watch intro
          </button>
          <button
            type="button"
            onClick={() => replay("tour")}
            className="flex h-12 items-center justify-center rounded-2xl bg-white text-[15px] font-semibold text-black active:scale-[0.98] light:bg-neutral-900 light:text-white"
          >
            Tour of Home
          </button>
        </div>
      </div>

      {PLATFORM_MAP.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="mb-2 px-4 text-[12.5px] font-medium uppercase tracking-[0.06em] text-neutral-500">
            {section.title}
          </h2>
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-neutral-900/80 ring-1 ring-white/[0.05] light:divide-black/[0.06] light:bg-white/80 light:ring-black/5">
            {section.areas.map((area) => (
              <AreaRow
                key={area.id}
                area={area}
                open={open === area.id}
                onToggle={() => {
                  void haptic("light");
                  setOpen((o) => (o === area.id ? null : area.id));
                }}
              />
            ))}
          </div>
        </section>
      ))}

      <p className="mt-8 px-4 text-[12.5px] leading-[1.55] text-neutral-500">
        xivago connects you with providers but isn&apos;t part of any deal
        between users. Check credentials yourself before you hire.{" "}
        <Link
          href="/legal/terms"
          className="text-neutral-300 underline decoration-neutral-600 underline-offset-2 light:text-neutral-700"
        >
          Terms
        </Link>
      </p>
    </main>
  );
}

function AreaRow({
  area,
  open,
  onToggle,
}: {
  area: MapArea;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-white/[0.03] light:active:bg-black/[0.02]"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-white light:text-neutral-900">
            {area.title}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-neutral-400 light:text-neutral-500">
            {area.what}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-neutral-500 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {area.demo && (
                <DemoClip id={area.demo} className="mb-4 max-w-[200px]" />
              )}

              <p className="text-[12.5px] text-neutral-500">How</p>
              <ol className="mt-1.5 space-y-1.5">
                {area.how.map((h, n) => (
                  <li
                    key={n}
                    className="flex gap-2.5 text-[14px] leading-snug text-neutral-200 light:text-neutral-800"
                  >
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[11px] font-semibold light:bg-black/[0.06]">
                      {n + 1}
                    </span>
                    <span className="pt-px">{h}</span>
                  </li>
                ))}
              </ol>

              <p className="mt-3 text-[12.5px] text-neutral-500">Why</p>
              <p className="mt-1 text-[14px] leading-snug text-neutral-200 light:text-neutral-800">
                {area.why}
              </p>

              <Link
                href={area.href}
                className="mt-4 flex h-10 items-center justify-center gap-1 rounded-xl bg-white/[0.08] text-[14px] font-medium text-white active:opacity-70 light:bg-black/5 light:text-neutral-900"
              >
                Open {area.title} <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
