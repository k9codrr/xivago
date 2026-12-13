"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Xivago wordmark: "Xivago" set as SVG text, with a pull-to-refresh animation
 * engine modelled on the Threads wordmark.
 *
 * Each letter is drawn in two layers: a dim interior (always there) and a white
 * fill whose opacity is animated per letter. A gold outline flashes over the
 * whole word when a pull arms, and the "X" turns gold while refreshing.
 *
 * No SVG filters anywhere: iOS WebKit paints an animating filter region as a
 * black box, which is what showed behind the logo during a refresh.
 *
 * States: idle → pulling (stretch + drain, right to left) → armed (snap + glint)
 * → refreshing (refill wave) → completing (fill back to white) → idle, plus
 * cancel (drain rewinds). Everything is driven from one `pull` value (0 → 1,
 * 1 = threshold) and written straight to the DOM from one requestAnimationFrame
 * loop: no React renders per frame, only transforms and opacity.
 */

const LETTERS = ["X", "i", "v", "a", "g", "o"] as const;

/** The X mark in a 100×100 box: four flared, round-ended arms with concave sides. */
const X_PATH =
  "M25.4 12.6Q50 42 74.6 12.6A9 9 0 0 1 87.4 25.4Q58 50 87.4 74.6A9 9 0 0 1 74.6 87.4Q50 58 25.4 87.4A9 9 0 0 1 12.6 74.6Q42 50 12.6 25.4A9 9 0 0 1 25.4 12.6Z";
/** The ring cut out of its centre. */
const RING_PATH = "M61 50A11 11 0 1 0 39 50A11 11 0 1 0 61 50Z";

export interface XivagoLogoColors {
  /** Letter fill at rest. */
  fill: string;
  /** Letter interior once drained. */
  interior: string;
  /** Gold gradient stops (arm flash, the X while refreshing). */
  gold: [string, string, string];
}

export const DEFAULT_LOGO_COLORS: XivagoLogoColors = {
  fill: "#FFFFFF",
  interior: "rgba(255, 255, 255, 0.14)",
  gold: ["#F3D27A", "#C9952F", "#E6C46A"],
};

export interface XivagoLogoHandle {
  /** 0 → 1 (1 = threshold); values past 1 are clamped for the drain but keep tension. */
  setPull(pull: number): void;
  /** No-op: letters never jiggle. */
  setJitter(on: boolean): void;
  /** Threshold crossed: snap pulse and a gold flash. */
  arm(): void;
  /** Released while armed: relax the stretch and loop the refill wave. */
  startRefreshing(): void;
  /** Data loaded: fill every letter back to white. Resolves when settled. */
  complete(): Promise<void>;
  /** Released before the threshold: rewind the drain back to white. */
  cancel(): void;
}

interface XivagoLogoProps {
  className?: string;
  /** Rendered height in px (width follows). */
  height?: number;
  colors?: Partial<XivagoLogoColors>;
  /** Called once each time a letter fully drains while pulling (for a ratchet haptic). */
  onLetterDrained?: () => void;
}

/* ── easing helpers ─────────────────────────────────────────── */
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const N = LETTERS.length;
/* Drain: each letter starts DRAIN_STEP after the one to its right and takes DRAIN_LEN; all are empty at the threshold. */
const DRAIN_LEN = 0.28;
const DRAIN_STEP = (1 - DRAIN_LEN) / (N - 1);
/* Refresh wave timing (ms) */
const WAVE_STAGGER = 100;
const WAVE_IN = 160;
const WAVE_OUT = 260;
const WAVE_PAUSE = 200;
const WAVE_CYCLE = WAVE_STAGGER * (N - 1) + WAVE_IN + WAVE_OUT + WAVE_PAUSE;
const WAVE_REST = 0.25;
/* Completion timing (ms) */
const DONE_STAGGER = 60;
const DONE_FILL = 160;
const COMPLETE_MS = DONE_STAGGER * (N - 1) + DONE_FILL + 320;

type Mode = "idle" | "pull" | "cancel" | "refreshing" | "completing";

interface Nodes {
  lockup: SVGGElement;
  white: SVGTSpanElement[];
  goldX: SVGTSpanElement;
  outline: SVGTextElement;
}

class LogoEngine {
  private mode: Mode = "idle";
  private pull = 0;
  private raf = 0;
  private armT = -1;
  private modeT = 0;
  private cancelFrom = 0;
  private fills: number[] = LETTERS.map(() => 1);
  private fillsFrom: number[] = LETTERS.map(() => 1);
  private drained: boolean[] = LETTERS.map(() => false);
  private gold = 0;
  private goldFrom = 0;
  private resolveComplete: (() => void) | null = null;
  private reduced = false;

  constructor(
    private nodes: Nodes,
    private onLetterDrained: () => void,
  ) {
    this.reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  setPull(p: number) {
    if (this.mode === "refreshing" || this.mode === "completing") return;
    this.pull = Math.max(0, p);
    if (this.mode !== "pull") {
      this.mode = "pull";
      this.drained = LETTERS.map(() => false);
    }
    this.kick();
  }

  /** Letters never jiggle; kept so callers don't need to change. */
  setJitter(_on: boolean) {}

  arm() {
    this.armT = performance.now();
    this.kick();
  }

  startRefreshing() {
    this.mode = "refreshing";
    this.modeT = performance.now();
    this.fills = LETTERS.map(() => 0);
    this.kick();
  }

  complete(): Promise<void> {
    if (this.mode !== "refreshing") {
      this.reset();
      return Promise.resolve();
    }
    this.mode = "completing";
    this.modeT = performance.now();
    this.fillsFrom = [...this.fills];
    this.goldFrom = this.gold;
    this.kick();
    return new Promise((resolve) => {
      this.resolveComplete = resolve;
    });
  }

  cancel() {
    if (this.mode === "refreshing" || this.mode === "completing") return;
    this.mode = "cancel";
    this.cancelFrom = this.pull;
    this.modeT = performance.now();
    this.kick();
  }

  reset() {
    this.mode = "idle";
    this.pull = 0;
    this.armT = -1;
    this.fills = LETTERS.map(() => 1);
    this.gold = 0;
    this.write({ sx: 1, sy: 1, bright: 0 });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.resolveComplete?.();
  }

  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.step(now)) this.raf = requestAnimationFrame(this.frame);
  };

  /** Computes one frame; returns whether another is needed. */
  private step(now: number): boolean {
    let sx = 1;
    let sy = 1;
    let bright = 0;
    let busy = false;

    // Arm pulse + gold flash, shared by pull and the start of refreshing
    const armDt = this.armT >= 0 ? now - this.armT : Infinity;
    const pulse = armDt < 420 ? 1 + 0.06 * Math.sin((armDt / 420) * Math.PI) * Math.exp(-armDt / 260) : 1;
    if (armDt < 260) bright = 1 - armDt / 260;
    if (armDt < 420) busy = true;

    if (this.mode === "pull" || this.mode === "cancel") {
      if (this.mode === "cancel") {
        const k = clamp01((now - this.modeT) / 380);
        this.pull = this.cancelFrom * (1 - easeOutCubic(k));
        if (k >= 1) {
          this.reset();
          return false;
        }
        busy = true;
      }
      const q = Math.min(1, this.pull);
      sy = 1 + 0.12 * q;
      sx = 1 - 0.04 * q;
      for (let k = 0; k < N; k++) {
        const start = (N - 1 - k) * DRAIN_STEP; // o drains first, X last
        const fill = this.reduced ? 1 - q : 1 - easeInOutCubic(clamp01((q - start) / DRAIN_LEN));
        this.fills[k] = fill;
        if (this.mode === "pull") {
          if (fill <= 0.001 && !this.drained[k]) {
            this.drained[k] = true;
            this.onLetterDrained();
          } else if (fill > 0.5) {
            this.drained[k] = false;
          }
        }
      }
      this.gold = 0;
    } else if (this.mode === "refreshing") {
      const rt = now - this.modeT;
      // Stretch relaxes with one damped overshoot: 1.12 → 0.96 → 1
      const damp = Math.exp(-rt / 160) * Math.cos((rt / 1000) * Math.PI * 2 * 1.6);
      sy = 1 + 0.12 * damp;
      sx = 1 - 0.04 * damp;
      this.gold = easeOutCubic(clamp01(rt / 300));
      const firstPass = rt < WAVE_CYCLE;
      const ct = rt % WAVE_CYCLE;
      for (let k = 0; k < N; k++) {
        let v: number;
        if (this.reduced) {
          v = WAVE_REST + (1 - WAVE_REST) * (0.5 + 0.5 * Math.sin(rt / 450));
        } else {
          const lt = ct - k * WAVE_STAGGER;
          const base = firstPass ? 0 : WAVE_REST;
          if (lt < 0) v = base;
          else if (lt < WAVE_IN) v = base + (1 - base) * easeOutCubic(lt / WAVE_IN);
          else if (lt < WAVE_IN + WAVE_OUT) v = 1 - (1 - WAVE_REST) * easeInOutCubic((lt - WAVE_IN) / WAVE_OUT);
          else v = WAVE_REST;
        }
        this.fills[k] = v;
      }
      busy = true;
    } else if (this.mode === "completing") {
      const ct = now - this.modeT;
      for (let k = 0; k < N; k++) {
        const lt = ct - k * DONE_STAGGER;
        const from = this.fillsFrom[k] ?? 0;
        this.fills[k] = lt <= 0 ? from : from + (1 - from) * easeOutCubic(clamp01(lt / DONE_FILL));
      }
      this.gold = this.goldFrom * (1 - easeOutCubic(clamp01(ct / COMPLETE_MS)));
      if (ct >= COMPLETE_MS) {
        this.reset();
        const done = this.resolveComplete;
        this.resolveComplete = null;
        done?.();
        return false;
      }
      busy = true;
    }

    this.write({ sx: sx * pulse, sy: sy * pulse, bright });
    return busy;
  }

  private write(f: { sx: number; sy: number; bright: number }) {
    const n = this.nodes;
    n.lockup.style.transform = `scale(${f.sx.toFixed(4)}, ${f.sy.toFixed(4)})`;
    n.outline.style.opacity = clamp01(f.bright).toFixed(3);
    // The gold X shows as far as the X itself is lit
    n.goldX.setAttribute("fill-opacity", clamp01(this.gold * (this.fills[0] ?? 1)).toFixed(3));
    for (let k = 0; k < N; k++) {
      n.white[k]?.setAttribute("fill-opacity", clamp01(this.fills[k] ?? 1).toFixed(3));
    }
  }
}

/* Viewbox for "Xivago". The text is centred in it, so font metric differences stay centred. */
const VB_W = 96;
const VB_H = 32;

/** Shared <text> props for every letter layer, so all layers line up exactly. */
const TEXT_STYLE = { fontFamily: "var(--font-wordmark), 'Plus Jakarta Sans', system-ui, sans-serif" };
const TEXT_PROPS = {
  x: VB_W / 2,
  y: 24.5,
  textAnchor: "middle" as const,
  fontSize: 25,
  fontWeight: 800,
  fontStyle: "italic" as const,
  letterSpacing: -0.5,
};

export const XivagoLogo = forwardRef<XivagoLogoHandle, XivagoLogoProps>(function XivagoLogo(
  { className, height = 30, colors: colorOverrides, onLetterDrained },
  ref,
) {
  const colors = { ...DEFAULT_LOGO_COLORS, ...colorOverrides };
  const goldId = `xv-gold-${useId().replace(/:/g, "")}`;

  const lockupRef = useRef<SVGGElement>(null);
  const whiteRef = useRef<SVGTextElement>(null);
  const goldRef = useRef<SVGTextElement>(null);
  const outlineRef = useRef<SVGTextElement>(null);
  const engineRef = useRef<LogoEngine | null>(null);
  const drainedCb = useRef(onLetterDrained);
  drainedCb.current = onLetterDrained;

  useEffect(() => {
    const goldX = goldRef.current?.querySelector("tspan");
    if (!lockupRef.current || !whiteRef.current || !outlineRef.current || !goldX) return;
    const engine = new LogoEngine(
      {
        lockup: lockupRef.current,
        white: Array.from(whiteRef.current.querySelectorAll("tspan")),
        goldX,
        outline: outlineRef.current,
      },
      () => drainedCb.current?.(),
    );
    engineRef.current = engine;
    return () => engine.destroy();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      setPull: (p) => engineRef.current?.setPull(p),
      setJitter: (on) => engineRef.current?.setJitter(on),
      arm: () => engineRef.current?.arm(),
      startRefreshing: () => engineRef.current?.startRefreshing(),
      complete: () => engineRef.current?.complete() ?? Promise.resolve(),
      cancel: () => engineRef.current?.cancel(),
    }),
    [],
  );

  const tspans = (fill?: string, opacity?: number) =>
    LETTERS.map((l, i) => (
      <tspan key={i} fill={fill} fillOpacity={opacity}>
        {l}
      </tspan>
    ));

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      height={height}
      width={(height * VB_W) / VB_H}
      overflow="visible"
      role="img"
      aria-label="Xivago"
      className={cn("block select-none", className)}
    >
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={colors.gold[0]} />
          <stop offset="55%" stopColor={colors.gold[1]} />
          <stop offset="100%" stopColor={colors.gold[2]} />
        </linearGradient>
      </defs>

      <g ref={lockupRef} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        {/* Dim interior, shown wherever the white fill has drained */}
        <text {...TEXT_PROPS} style={TEXT_STYLE} fill={colors.interior}>
          {tspans()}
        </text>
        {/* White fill, opacity animated per letter */}
        <text ref={whiteRef} {...TEXT_PROPS} style={TEXT_STYLE} fill={colors.fill}>
          {tspans(colors.fill, 1)}
        </text>
        {/* The X turns gold while refreshing */}
        <text ref={goldRef} {...TEXT_PROPS} style={TEXT_STYLE} aria-hidden>
          {LETTERS.map((l, i) => (
            <tspan key={i} fill={i === 0 ? `url(#${goldId})` : "transparent"} fillOpacity={0}>
              {l}
            </tspan>
          ))}
        </text>
        {/* Gold outline flash when the pull arms */}
        <text
          ref={outlineRef}
          {...TEXT_PROPS}
          aria-hidden
          fill="none"
          stroke={`url(#${goldId})`}
          strokeWidth={1.1}
          strokeLinejoin="round"
          style={{ ...TEXT_STYLE, opacity: 0 }}
        >
          {tspans("none")}
        </text>
      </g>
    </svg>
  );
});

/**
 * The bare X mark, no wordmark and no backing (auth backdrop decoration).
 * Flat and transparent, so nothing dark ever paints behind it while the page loads.
 */
export function XivagoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="xivago"
      className={cn("block text-white light:text-neutral-900", className)}
    >
      <path d={X_PATH + RING_PATH} fillRule="evenodd" fill="currentColor" />
    </svg>
  );
}
