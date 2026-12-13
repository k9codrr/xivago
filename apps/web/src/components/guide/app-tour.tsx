"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { haptic } from "@/lib/haptics";
import { TOUR_STEPS, type TourStep } from "@/lib/guide";

const PAD = 8;
const CARD_W = 340;
const GAP = 14;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function findTarget(step: TourStep): HTMLElement | null {
  for (const sel of step.target) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (
        r.width > 0 &&
        r.height > 0 &&
        style.visibility !== "hidden" &&
        style.opacity !== "0"
      )
        return el;
    }
  }
  return null;
}

function rectOf(el: HTMLElement): Rect {
  const r = el.getBoundingClientRect();
  return {
    x: r.left - PAD,
    y: r.top - PAD,
    w: r.width + PAD * 2,
    h: r.height + PAD * 2,
  };
}

/**
 * Spotlight tour of Home. Dims the screen, cuts a hole around each real
 * element (search, categories, Post, the tabs…) and explains what it is, how
 * to use it and why it's there. Steps whose element isn't on screen (another
 * Home design, concierge off) are skipped.
 */
export function AppTour({ onDone }: { onDone: () => void }) {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [vp, setVp] = useState({ w: 0, h: 0 });

  // Resolve the steps that exist on this screen once, at start.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    const t = setTimeout(() => {
      const found = TOUR_STEPS.filter((s) => findTarget(s));
      if (found.length === 0) onDone();
      else setSteps(found);
    }, 250);
    return () => clearTimeout(t);
  }, [onDone]);

  const step = steps[i];

  // Bring the target into view, then follow it on scroll / resize.
  useLayoutEffect(() => {
    if (!step) return;
    const el = findTarget(step);
    if (!el) {
      setRect(null);
      return;
    }
    const fixed = (() => {
      for (let n: HTMLElement | null = el; n; n = n.parentElement) {
        if (getComputedStyle(n).position === "fixed") return true;
      }
      return false;
    })();
    if (!fixed) el.scrollIntoView({ block: "center", behavior: "smooth" });

    let raf = 0;
    // Only re-render when the target actually moved (scrolling, nav slide-in).
    const tick = () => {
      const r = rectOf(el);
      setRect((p) =>
        p && p.x === r.x && p.y === r.y && p.w === r.w && p.h === r.h ? p : r,
      );
      setVp((p) =>
        p.w === window.innerWidth && p.h === window.innerHeight
          ? p
          : { w: window.innerWidth, h: window.innerHeight },
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step]);

  const next = useCallback(() => {
    void haptic("light");
    if (i >= steps.length - 1) onDone();
    else setI(i + 1);
  }, [i, steps.length, onDone]);

  const back = () => {
    void haptic("light");
    setI((n) => Math.max(0, n - 1));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      if (e.key === "ArrowRight" || e.key === "Enter") next();
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, onDone]);

  if (typeof document === "undefined" || !step || !rect || vp.w === 0)
    return null;

  // Card below the target when it fits, otherwise above.
  const cardW = Math.min(CARD_W, vp.w - 32);
  const below = rect.y + rect.h + GAP + 220 < vp.h;
  const left = Math.min(
    Math.max(16, rect.x + rect.w / 2 - cardW / 2),
    vp.w - cardW - 16,
  );
  const cardStyle = below
    ? { top: rect.y + rect.h + GAP, left, width: cardW }
    : { bottom: vp.h - rect.y + GAP, left, width: cardW };
  const radius = Math.min(22, rect.h / 2);

  // Fragment wrapper: these React types don't accept a bare portal as a component's return.
  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-[95]"
          role="dialog"
          aria-modal="true"
          aria-label={`Tour: ${step.title}`}
        >
          {/* Dim layer with a rounded hole around the target. Taps on it go to the next step. */}
          <svg
            className="absolute inset-0 h-full w-full"
            onClick={next}
            aria-hidden
          >
            <defs>
              <mask id="xv-tour-hole">
                <rect width="100%" height="100%" fill="white" />
                <motion.rect
                  fill="black"
                  rx={radius}
                  initial={false}
                  animate={{
                    x: rect.x,
                    y: rect.y,
                    width: rect.w,
                    height: rect.h,
                  }}
                  transition={{ type: "spring", stiffness: 380, damping: 36 }}
                />
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill="rgba(0,0,0,0.72)"
              mask="url(#xv-tour-hole)"
            />
          </svg>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute ring-2 ring-white/70 light:ring-black/20"
            style={{ borderRadius: radius }}
            initial={false}
            animate={{
              left: rect.x,
              top: rect.y,
              width: rect.w,
              height: rect.h,
            }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              className="absolute rounded-2xl bg-neutral-900 p-4 text-white shadow-2xl ring-1 ring-white/10 light:bg-white light:text-neutral-900 light:ring-black/10"
              style={cardStyle}
              initial={{ opacity: 0, y: below ? -6 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <p className="text-[12px] text-neutral-500">
                {i + 1} of {steps.length}
              </p>
              <h3 className="mt-0.5 text-[17px] font-semibold tracking-[-0.01em]">
                {step.title}
              </h3>
              <dl className="mt-2.5 space-y-1.5 text-[13.5px] leading-snug">
                {(
                  [
                    ["What", step.what],
                    ["How", step.how],
                    ["Why", step.why],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex gap-2.5">
                    <dt className="w-9 shrink-0 text-neutral-500">{k}</dt>
                    <dd className="text-neutral-200 light:text-neutral-800">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDone}
                  className="mr-auto px-1 text-[14px] text-neutral-500 active:opacity-60"
                >
                  Skip tour
                </button>
                {i > 0 && (
                  <button
                    type="button"
                    onClick={back}
                    className="h-9 rounded-full px-3.5 text-[14px] text-neutral-300 ring-1 ring-white/10 active:opacity-70 light:text-neutral-700 light:ring-black/10"
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={next}
                  className="h-9 rounded-full bg-white px-4 text-[14px] font-semibold text-black active:scale-[0.97] light:bg-neutral-900 light:text-white"
                >
                  {i === steps.length - 1 ? "Done" : "Next"}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </>
  );
}
