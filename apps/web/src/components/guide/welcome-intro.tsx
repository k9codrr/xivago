"use client";

import { useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { INTRO_SLIDES } from "@/lib/guide";
import { DemoClip } from "@/components/guide/demo-clip";

/**
 * First-run intro: one screen per core feature, each with a short demo clip.
 * Ends by offering the spotlight tour of Home, or exploring alone.
 */
export function WelcomeIntro({
  firstName,
  onTour,
  onClose,
}: {
  firstName?: string;
  onTour: () => void;
  onClose: () => void;
}) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const slide = INTRO_SLIDES[i]!;
  const last = i === INTRO_SLIDES.length - 1;

  const go = (n: number) => {
    if (n < 0 || n >= INTRO_SLIDES.length) return;
    void haptic("light");
    setDir(n > i ? 1 : -1);
    setI(n);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60) go(i + 1);
    else if (info.offset.x > 60) go(i - 1);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to xivago"
      className="fixed inset-0 z-[90] flex flex-col bg-black text-white light:bg-neutral-50 light:text-neutral-900"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mx-auto flex h-full w-full max-w-md flex-col px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-[max(env(safe-area-inset-top),1rem)]">
        {/* Progress + skip */}
        <div className="flex h-11 items-center gap-3">
          <div className="flex flex-1 gap-1.5">
            {INTRO_SLIDES.map((_, n) => (
              <button
                key={n}
                type="button"
                aria-label={`Go to ${n + 1} of ${INTRO_SLIDES.length}`}
                onClick={() => go(n)}
                className={cn(
                  "h-[3px] flex-1 rounded-full transition-colors",
                  n <= i ? "bg-white light:bg-neutral-900" : "bg-white/15 light:bg-black/[0.09]",
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-1 text-[15px] text-neutral-400 active:opacity-60 light:text-neutral-500"
          >
            Skip
          </button>
        </div>

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={i}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={onDragEnd}
            className="flex flex-1 flex-col justify-center"
          >
            {i === 0 && (
              <p className="mb-3 text-center text-[13px] text-neutral-400 light:text-neutral-500">
                Welcome to xivago{firstName ? `, ${firstName}` : ""}
              </p>
            )}
            <DemoClip id={slide.demo} className="max-w-[230px]" />
            <h2 className="mt-7 text-center text-[26px] font-bold leading-tight tracking-[-0.02em]">
              {slide.title}
            </h2>
            <p className="mx-auto mt-2.5 max-w-[320px] text-center text-[15px] leading-relaxed text-neutral-400 light:text-neutral-500">
              {slide.body}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="space-y-2 pt-4">
          {last ? (
            <>
              <button
                type="button"
                onClick={onTour}
                className="h-12 w-full rounded-2xl bg-brand-600 text-[16px] font-semibold text-white active:scale-[0.98]"
              >
                Show me around
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-11 w-full text-[15px] text-neutral-400 active:opacity-60 light:text-neutral-500"
              >
                I&apos;ll explore on my own
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go(i + 1)}
                className="h-12 w-full rounded-2xl bg-brand-600 text-[16px] font-semibold text-white active:scale-[0.98]"
              >
                Next
              </button>
              <p className="h-11 text-center text-[12.5px] leading-[44px] text-neutral-600 light:text-neutral-400">
                {i + 1} of {INTRO_SLIDES.length}
              </p>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
