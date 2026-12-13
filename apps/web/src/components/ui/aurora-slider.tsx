"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { CheckDraw, GlassMorph, RingSpinner, WipeMorph } from "@/components/ui/glass-morph";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

const THUMB = 52; // px
const PAD = 4; // px around the thumb
const COMPLETE_AT = 0.86; // fraction of the track that counts as a full slide

type Phase = "idle" | "working" | "done";

interface AuroraSliderProps {
  /** Text shown in the track, e.g. "Slide to grab spot". */
  label: string;
  /** Smaller second part of the label, e.g. "50 credits". */
  detail?: string;
  /** Show `detail` on its own line under the label instead of after it. */
  stackDetail?: boolean;
  /** Shown on the thumb before sliding. */
  icon?: ReactNode;
  /** Text after a completed slide while `onComplete` runs. */
  workingLabel?: string;
  /** Text once `onComplete` resolves `true`. */
  doneLabel?: string;
  /**
   * Runs after a full slide. Return `true` (or nothing) to show the done state,
   * `false` (or throw) to spring back with an error tick, or `null` to quietly
   * reset (e.g. it only opened a checkout). The slider resets itself afterwards.
   */
  onComplete: () => Promise<boolean | null | void> | boolean | null | void;
  disabled?: boolean;
  /** Text shown instead when disabled. */
  disabledLabel?: string;
  className?: string;
}

/**
 * Slide-to-confirm with a "distortion waves" look: an aurora trail (blue, violet,
 * pink, amber) follows the thumb with sparkles, the label blurs and splits
 * chromatically as it is wiped away, and a completed slide sweeps a wave through
 * the whole pill and lights its edge. Tap or Enter on the thumb also confirms.
 */
export function AuroraSlider({
  label,
  detail,
  stackDetail = false,
  icon,
  workingLabel = "One moment…",
  doneLabel = "Done",
  onComplete,
  disabled,
  disabledLabel,
  className,
}: AuroraSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [max, setMax] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const x = useMotionValue(0);
  const progress = useTransform(x, (v) => (max > 0 ? Math.min(1, Math.max(0, v / max)) : 0));

  // Trail reaches the thumb's right edge; label wipes away under it.
  const trailWidth = useTransform(x, (v) => v + THUMB + PAD * 2);
  const trailOpacity = useTransform(progress, [0, 0.08, 1], [0, 0.75, 1]);
  const labelOpacity = useTransform(progress, [0, 0.7], [1, 0]);
  const labelBlur = useTransform(progress, (p) => `blur(${(p * 6).toFixed(2)}px)`);
  const labelShift = useTransform(progress, [0, 1], [0, 18]);
  const labelSplit = useTransform(
    progress,
    (p) => `${(-p * 3).toFixed(2)}px 0 rgba(255,64,96,${(p * 0.9).toFixed(2)}), ${(p * 3).toFixed(2)}px 0 rgba(64,200,255,${(p * 0.9).toFixed(2)})`,
  );

  // A light tick each quarter of the way, like iOS sliders.
  const lastQuarter = useRef(0);
  useMotionValueEvent(progress, "change", (p) => {
    const q = Math.floor(p * 4);
    if (q !== lastQuarter.current && phase === "idle") {
      lastQuarter.current = q;
      if (q > 0) void haptic("selection");
    }
  });

  useEffect(() => {
    const measure = () => {
      const w = trackRef.current?.clientWidth ?? 0;
      setMax(Math.max(0, w - THUMB - PAD * 2));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, []);

  function springBack() {
    void animate(x, 0, { type: "spring", stiffness: 520, damping: 34 });
  }

  async function complete() {
    if (phase !== "idle" || disabled) return;
    setPhase("working");
    void haptic("medium");
    await animate(x, max, { type: "spring", stiffness: 600, damping: 40 });
    let result: boolean | null | void = false;
    try {
      result = await onComplete();
    } catch {
      result = false;
    }
    if (result === null) {
      setTimeout(() => {
        setPhase("idle");
        x.set(0);
      }, 500);
      return;
    }
    if (result !== false) {
      setPhase("done");
      void haptic("success");
      setTimeout(() => {
        setPhase("idle");
        x.set(0);
      }, 2400);
    } else {
      void haptic("error");
      setPhase("idle");
      springBack();
    }
  }

  const locked = disabled || phase !== "idle";

  return (
    <div
      ref={trackRef}
      data-phase={phase}
      className={cn(
        "aurora-slider relative h-[60px] w-full select-none overflow-hidden rounded-full border border-white/10 bg-[#121214] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_30px_rgba(0,0,0,0.45)] light:border-black/10 light:bg-white",
        disabled && "opacity-50",
        className,
      )}
    >
      {/* Aurora trail behind the thumb */}
      <motion.div
        aria-hidden
        style={{ width: trailWidth, opacity: trailOpacity }}
        className="aurora-trail pointer-events-none absolute inset-y-0 left-0 rounded-full"
      >
        <span className="aurora-sparkles" />
      </motion.div>

      {/* Label: each state change is revealed by a left → right glass wipe */}
      <WipeMorph
        trigger={phase}
        tint={phase === "done" ? "green" : "blue"}
        className="pointer-events-none absolute inset-0 rounded-full"
      >
        <div className="flex h-[58px] items-center justify-center px-[64px] text-center">
          {phase === "idle" ? (
            <motion.span
              style={{ opacity: labelOpacity, filter: labelBlur, x: labelShift, textShadow: labelSplit }}
              className={cn(
                "aurora-label min-w-0 text-[15px] font-semibold tracking-[-0.01em]",
                stackDetail ? "flex flex-col items-center leading-tight" : "truncate",
              )}
            >
              <span className={cn(stackDetail && "max-w-full truncate")}>
                {disabled && disabledLabel ? disabledLabel : label}
              </span>
              {detail && !(disabled && disabledLabel) && (
                stackDetail ? (
                  <span className="mt-0.5 max-w-full truncate text-[12px] font-medium tabular-nums opacity-75">{detail}</span>
                ) : (
                  <span className="font-medium opacity-70"> · {detail}</span>
                )
              )}
            </motion.span>
          ) : (
            <span className="truncate text-[15px] font-semibold text-white light:text-neutral-900">
              {phase === "working" ? workingLabel : doneLabel}
            </span>
          )}
        </div>
      </WipeMorph>

      {/* Thumb */}
      <motion.button
        type="button"
        aria-label={disabled && disabledLabel ? disabledLabel : detail ? `${label}, ${detail}` : label}
        disabled={locked}
        drag={locked ? false : "x"}
        dragConstraints={{ left: 0, right: max }}
        dragElastic={0.04}
        dragMomentum={false}
        style={{ x, width: THUMB, height: THUMB, top: PAD, left: PAD }}
        onDragEnd={() => {
          if (progress.get() >= COMPLETE_AT) void complete();
          else springBack();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            void complete();
          }
        }}
        whileTap={locked ? undefined : { scale: 0.97 }}
        whileHover={locked ? undefined : { filter: "brightness(1.05)" }}
        className={cn(
          "absolute z-10 flex cursor-grab touch-none items-center justify-center rounded-full text-white shadow-[0_6px_18px_rgba(10,132,255,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] active:cursor-grabbing light:text-neutral-900",
          phase === "done" ? "bg-[#6a9a3a] shadow-[0_6px_18px_rgba(106,154,58,0.5)]" : "bg-brand-600",
        )}
      >
        <motion.span
          key={phase}
          initial={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="flex"
        >
          {phase === "working" ? (
            <RingSpinner className="h-6 w-6" />
          ) : phase === "done" ? (
            <CheckDraw className="h-6 w-6" />
          ) : (
            icon ?? <ArrowRight className="h-5 w-5" strokeWidth={2.6} />
          )}
        </motion.span>
      </motion.button>
    </div>
  );
}

/**
 * Wraps content (an invoice, a receipt) so it arrives with the liquid-glass morph:
 * it resolves out of a blurred, holographic, sparkling glass surface with a green
 * success halo and rim.
 */
export function AuroraReveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <GlassMorph trigger="shown" playOnMount tint="green" halo duration={1800} animateHeight={false} className={cn("rounded-[28px]", className)}>
      {children}
    </GlassMorph>
  );
}
