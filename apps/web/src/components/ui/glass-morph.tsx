"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * "Liquid-glass iridescent morph" toolkit.
 *
 * - <GlassMorph>: when `trigger` changes, the content dissolves into a blurred,
 *   holographic, sparkling glass surface, swaps underneath while fully blurred,
 *   then resolves sharply into the new state (~1s).
 * - <WipeMorph>: the same glass, as a band that sweeps left → right; old content
 *   blurs out ahead of it and the new content resolves sharp behind it.
 * - <Sparkles>, <CheckDraw>, <RingSpinner>: the small parts both use.
 *
 * Only transform, opacity and filter are animated; reduced motion gets a 150ms cross-fade.
 */

export type MorphTint = "neutral" | "green" | "blue";

const RIM: Record<MorphTint, string> = {
  neutral: "#8b5cf6, #60a5fa, #22d3ee, #facc15, #f472b6, #8b5cf6",
  green: "#a3e635, #facc15, #4ade80, #22d3ee, #bef264, #a3e635",
  blue: "#8b5cf6, #6366f1, #60a5fa, #22d3ee, #a78bfa, #8b5cf6",
};

const EASE_IN = [0.4, 0, 1, 1] as const;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const WIPE_EASE = [0.65, 0, 0.35, 1] as const;

/* ── Sparkles ─────────────────────────────────────────────── */

/** Tiny twinkling dots drifting up; render only while a morph plays. */
export function Sparkles({ count = 28, seed = 0, className }: { count?: number; seed?: number; className?: string }) {
  const dots = useMemo(() => {
    // Deterministic per seed so a re-render mid-morph doesn't reshuffle them.
    let s = seed * 9301 + 49297;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    return Array.from({ length: count }, () => ({
      left: `${(rand() * 100).toFixed(2)}%`,
      top: `${(rand() * 100).toFixed(2)}%`,
      size: rand() < 0.7 ? 1 : 2,
      delay: Math.round(rand() * 600),
      duration: 600 + Math.round(rand() * 500),
    }));
  }, [count, seed]);

  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {dots.map((d, i) => (
        <span
          key={i}
          className="gm-sparkle absolute rounded-full bg-white light:bg-neutral-900"
          style={
            {
              left: d.left,
              top: d.top,
              width: d.size,
              height: d.size,
              animationDelay: `${d.delay}ms`,
              animationDuration: `${d.duration}ms`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/* ── Glass surface (frosted layer + holographic rim + lens bubble) ───────── */

function GlassSurface({ tint, angleFrom, angleTo, duration }: { tint: MorphTint; angleFrom: number; angleTo: number; duration: number }) {
  const d = duration / 1000;
  return (
    <>
      {/* Frosted layer: blurs what's under it */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] [backdrop-filter:blur(36px)_saturate(170%)] [-webkit-backdrop-filter:blur(36px)_saturate(170%)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: d, times: [0, 0.3, 0.45, 0.85], ease: "easeInOut" }}
      />
      {/* Holographic rim: strongest at the edges, clear in the middle; slides ~60° round */}
      <motion.span
        aria-hidden
        className="gm-rim pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{ "--gm-colors": RIM[tint] } as CSSProperties}
        initial={{ opacity: 0, "--gm-angle": `${angleFrom}deg` } as never}
        animate={{ opacity: [0, 1, 0.9, 0.35, 0], "--gm-angle": `${angleTo}deg` } as never}
        transition={{
          opacity: { duration: d * 1.3, times: [0, 0.25, 0.45, 0.75, 1], ease: "easeOut" },
          "--gm-angle": { duration: d, ease: EASE_OUT },
        }}
      />
      {/* Lens bubble drifting down from top-centre */}
      <motion.span
        aria-hidden
        className="gm-bubble pointer-events-none absolute inset-0 rounded-[inherit]"
        initial={{ opacity: 0, y: "-30%" }}
        animate={{ opacity: [0, 0.8, 0], y: ["-30%", "5%", "20%"] }}
        transition={{ duration: d, times: [0, 0.35, 1], ease: "easeOut" }}
      />
    </>
  );
}

/* ── GlassMorph ───────────────────────────────────────────── */

interface GlassMorphProps {
  /** Any value; each change plays the morph and swaps in the new children mid-way. */
  trigger: string | number | boolean | null | undefined;
  tint?: MorphTint;
  /** Total length in ms (dissolve is 30% of it). */
  duration?: number;
  /** Peak blur in px. */
  blur?: number;
  /** Animate the box height to fit the new content (spring). Off for full-screen layouts. */
  animateHeight?: boolean;
  /** Green-ring halo radiating from the top centre (success moments). */
  halo?: boolean;
  /** Also play once on first mount. */
  playOnMount?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function GlassMorph({
  trigger,
  tint = "neutral",
  duration = 1600,
  blur = 24,
  animateHeight = true,
  halo = false,
  playOnMount = false,
  className,
  contentClassName,
  children,
}: GlassMorphProps) {
  const reduce = useReducedMotion();
  const [run, setRun] = useState(playOnMount ? 1 : 0);
  const [shown, setShown] = useState<ReactNode>(children);
  const latest = useRef(children);
  latest.current = children;
  const prevTrigger = useRef(trigger);
  const swapping = useRef(false);

  // Same state: children flow straight through.
  useEffect(() => {
    if (!swapping.current) setShown(children);
  }, [children]);

  // New state: dissolve, swap while fully blurred, resolve.
  useEffect(() => {
    if (Object.is(prevTrigger.current, trigger)) return;
    prevTrigger.current = trigger;
    if (reduce) {
      setShown(latest.current);
      setRun((r) => r + 1);
      return;
    }
    swapping.current = true;
    setRun((r) => r + 1);
    const t = setTimeout(() => {
      swapping.current = false;
      setShown(latest.current);
    }, duration * 0.3);
    return () => clearTimeout(t);
  }, [trigger, duration, reduce]);

  // Height spring to fit whatever is shown.
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  useLayoutEffect(() => {
    if (!animateHeight || !innerRef.current) return;
    const el = innerRef.current;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    setHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, [animateHeight]);

  const d = duration / 1000;
  const playing = run > 0;
  const controls = useAnimationControls();

  const contentAnim = reduce
    ? { opacity: [0.4, 1] }
    : {
        filter: [
          "blur(0px) drop-shadow(0 0 0 rgba(0,0,0,0))",
          `blur(${blur}px) drop-shadow(1px 0 0 rgba(255,40,80,0.3)) drop-shadow(-1px 0 0 rgba(40,120,255,0.3))`,
          `blur(${blur}px) drop-shadow(1px 0 0 rgba(255,40,80,0.3)) drop-shadow(-1px 0 0 rgba(40,120,255,0.3))`,
          "blur(0px) drop-shadow(0 0 0 rgba(0,0,0,0))",
        ],
        opacity: [1, 0.25, 0.25, 1],
        scale: [1, 0.975, 0.975, 1],
      };

  // Replays on each run without remounting the content (keeps focus and inputs).
  useEffect(() => {
    if (run === 0) return;
    void controls.start({
      ...contentAnim,
      transition: reduce
        ? { duration: 0.15 }
        : { duration: d, times: [0, 0.3, 0.32, 1], ease: [EASE_IN, "linear", EASE_OUT] },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  return (
    <motion.div
      className={cn("relative isolate", animateHeight && "overflow-hidden", className)}
      animate={animateHeight ? { height } : undefined}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <motion.div
        ref={innerRef}
        className={cn("will-change-[filter,opacity,transform]", contentClassName)}
        initial={false}
        animate={controls}
      >
        {shown}
      </motion.div>

      {playing && !reduce && (
        <span key={`fx-${run}`} aria-hidden className="pointer-events-none absolute inset-0 z-10 rounded-[inherit]">
          <GlassSurface tint={tint} angleFrom={(run * 47) % 360} angleTo={((run * 47) % 360) + 60} duration={duration} />
          <motion.span
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: d, times: [0, 0.2, 0.7, 1] }}
          >
            <Sparkles seed={run} count={32} />
          </motion.span>
          {halo && (
            <motion.span
              className="gm-halo absolute left-1/2 top-[18%] h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 0.9, 0], scale: [0.6, 1, 1.4] }}
              transition={{ duration: d * 0.9, delay: d * 0.25, ease: EASE_OUT }}
            />
          )}
        </span>
      )}
    </motion.div>
  );
}

/* ── WipeMorph ────────────────────────────────────────────── */

interface WipeMorphProps {
  trigger: string | number | boolean | null | undefined;
  tint?: MorphTint;
  duration?: number;
  className?: string;
  children: ReactNode;
}

/**
 * Left → right glass band. Old content blurs out ahead of the band's leading edge,
 * new content resolves sharp behind its trailing edge, and the band leaves a soft
 * glow on the right edge.
 */
export function WipeMorph({ trigger, tint = "blue", duration = 1100, className, children }: WipeMorphProps) {
  const reduce = useReducedMotion();
  const [layers, setLayers] = useState<{ prev: ReactNode; next: ReactNode; run: number }>({
    prev: null,
    next: children,
    run: 0,
  });
  const prevTrigger = useRef(trigger);
  const latest = useRef(children);
  latest.current = children;

  useEffect(() => {
    if (Object.is(prevTrigger.current, trigger)) {
      setLayers((l) => (l.prev ? l : { ...l, next: children }));
      return;
    }
    prevTrigger.current = trigger;
    setLayers((l) => ({ prev: l.next, next: latest.current, run: l.run + 1 }));
  }, [trigger, children]);

  // Old layer is dropped once the band has passed.
  useEffect(() => {
    if (!layers.prev) return;
    const t = setTimeout(() => setLayers((l) => ({ ...l, prev: null })), duration + 50);
    return () => clearTimeout(t);
  }, [layers.prev, layers.run, duration]);

  const d = duration / 1000;
  const wiping = Boolean(layers.prev) && !reduce;

  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      {/* New content: revealed sharp behind the band */}
      <motion.div
        key={`next-${layers.run}`}
        className={cn("relative", wiping && "gm-wipe-in")}
        style={wiping ? ({ "--gm-wipe": `${duration}ms` } as CSSProperties) : undefined}
        initial={reduce && layers.run > 0 ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
      >
        {layers.next}
      </motion.div>

      {/* Old content: blurs away ahead of the band */}
      {wiping && (
        <div
          key={`prev-${layers.run}`}
          aria-hidden
          className="gm-wipe-out pointer-events-none absolute inset-0"
          style={{ "--gm-wipe": `${duration}ms` } as CSSProperties}
        >
          {layers.prev}
        </div>
      )}

      {wiping && (
        <span key={`band-${layers.run}`} aria-hidden className="pointer-events-none absolute inset-0 z-10">
          <motion.span
            className="gm-band absolute inset-y-0 left-0 w-[40%] rounded-[inherit]"
            style={{ "--gm-colors": RIM[tint] } as CSSProperties}
            initial={{ x: "-110%" }}
            animate={{ x: "260%" }}
            transition={{ duration: d, ease: WIPE_EASE }}
          >
            <Sparkles seed={layers.run + 7} count={14} />
          </motion.span>
          <motion.span
            className="gm-edge-glow absolute inset-y-0 right-0 w-1/3"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0, 1, 0] }}
            transition={{ duration: d + 0.3, times: [0, 0.6, 0.72, 1] }}
          />
        </span>
      )}
    </div>
  );
}

/* ── Small parts ──────────────────────────────────────────── */

/** Check mark whose path draws in after a spring pop. */
export function CheckDraw({ className, strokeWidth = 3 }: { className?: string; strokeWidth?: number }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      initial={{ scale: 0.6 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", bounce: 0.3, duration: 0.45 }}
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.25, delay: 0.08, ease: "easeOut" }}
      />
    </motion.svg>
  );
}

/** Thin 1.5px ring with a gap, 0.9s linear rotation. */
export function RingSpinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("gm-ring-spin", className)} aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Label that cross-fades with a little blur and lift whenever `value` changes. */
export function SwapLabel({ value, className }: { value: ReactNode; className?: string }) {
  const key = typeof value === "string" || typeof value === "number" ? String(value) : undefined;
  return (
    <motion.span
      key={key}
      className={cn("inline-block", className)}
      initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      {value}
    </motion.span>
  );
}
