"use client";

import { forwardRef, useEffect, useId, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Xivago lockup: the X mark + "ivago" wordmark, as SVG, with a pull-to-refresh
 * animation engine modelled on the Threads wordmark.
 *
 * Each letter is drawn in layers: a dark interior (always there), a white fill
 * whose opacity is animated per letter, and a soft glow. Letters never jiggle;
 * only the X mark keeps its gold outline.
 *
 * States: idle → pulling (stretch + drain, right to left) → armed (snap + glint)
 * → refreshing (X forms + refill wave) → completing (fill back to white) → idle,
 * plus cancel (drain rewinds). Everything is driven from one `pull` value
 * (0 → 1, 1 = threshold) and written straight to the DOM from one
 * requestAnimationFrame loop: no React renders per frame, only transforms and opacity.
 */

const LETTERS = ["i", "v", "a", "g", "o"] as const;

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
  /** Gold stroke gradient stops. */
  gold: [string, string, string];
  /** X mark fill gradient (top, bottom). */
  cream: [string, string];
}

export const DEFAULT_LOGO_COLORS: XivagoLogoColors = {
  fill: "#FFFFFF",
  interior: "rgba(26, 26, 26, 0.85)",
  gold: ["#E6C873", "#B8892E", "#D9B65C"],
  cream: ["#FBF8EE", "#F1EBD6"],
};

export interface XivagoLogoHandle {
  /** 0 → 1 (1 = threshold); values past 1 are clamped for the drain but keep tension. */
  setPull(pull: number): void;
  /** No-op: letters never jiggle. */
  setJitter(on: boolean): void;
  /** Threshold crossed: snap pulse and a gold flash on the X. */
  arm(): void;
  /** Released while armed: relax the stretch, spin the X, loop the refill wave. */
  startRefreshing(): void;
  /** Data loaded: land the X upright and fill every letter back to white. Resolves when settled. */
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

/* Refresh wave timing (ms) */
const WAVE_STAGGER = 110;
const WAVE_IN = 160;
const WAVE_OUT = 260;
const WAVE_PAUSE = 200;
const WAVE_CYCLE = WAVE_STAGGER * (LETTERS.length - 1) + WAVE_IN + WAVE_OUT + WAVE_PAUSE;
const WAVE_REST = 0.25;
/* X "forming" loop while refreshing (ms) */
const X_FORM_CYCLE = 1000;
/* Completion timing (ms) */
const DONE_STAGGER = 70;
const DONE_FILL = 160;
const X_LAND_MS = 300;
const COMPLETE_MS = DONE_STAGGER * (LETTERS.length - 1) + DONE_FILL + 320;

type Mode = "idle" | "pull" | "cancel" | "refreshing" | "completing";

interface Nodes {
  lockup: SVGGElement;
  xSpin: SVGGElement;
  xFill: SVGPathElement;
  xBright: SVGGElement;
  texts: SVGTextElement[];
  white: SVGTSpanElement[];
  glow: SVGTSpanElement[];
}

class LogoEngine {
  private mode: Mode = "idle";
  private pull = 0;
  private jitter = false;
  private raf = 0;
  private armT = -1;
  private modeT = 0;
  private cancelFrom = 0;
  /** How much of the X's gold outline is traced (0 → 1). */
  private xDraw = 1;
  private xDrawFrom = 1;
  private fills: number[] = LETTERS.map(() => 1);
  private fillsFrom: number[] = LETTERS.map(() => 1);
  private drained: boolean[] = LETTERS.map(() => false);
  private xFillOp = 1;
  private xFillFrom = 1;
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
  setJitter(_on: boolean) {
    this.jitter = false;
  }

  arm() {
    this.armT = performance.now();
    this.kick();
  }

  startRefreshing() {
    this.jitter = false;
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
    this.xDrawFrom = this.xDraw;
    this.fillsFrom = [...this.fills];
    this.xFillFrom = this.xFillOp;
    this.kick();
    return new Promise((resolve) => {
      this.resolveComplete = resolve;
    });
  }

  cancel() {
    this.jitter = false;
    if (this.mode === "refreshing" || this.mode === "completing") return;
    this.mode = "cancel";
    this.cancelFrom = this.pull;
    this.modeT = performance.now();
    this.kick();
  }

  reset() {
    this.mode = "idle";
    this.pull = 0;
    this.jitter = false;
    this.armT = -1;
    this.xDraw = 1;
    this.fills = LETTERS.map(() => 1);
    this.xFillOp = 1;
    this.write(performance.now(), { sx: 1, sy: 1, dy: LETTERS.map(() => 0), rot: LETTERS.map(() => 0), bright: 0, glint: -1 });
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
    const keepGoing = this.step(now);
    if (keepGoing) this.raf = requestAnimationFrame(this.frame);
  };

  /** Computes one frame; returns whether another is needed. */
  private step(now: number): boolean {
    const t = now / 1000;
    let sx = 1;
    let sy = 1;
    const dy = LETTERS.map(() => 0);
    const rot = LETTERS.map(() => 0);
    let bright = 0;
    let glint = -1;
    let busy = false;

    // Arm pulse / flash / glint, shared by pull and the start of refreshing
    const armDt = this.armT >= 0 ? now - this.armT : Infinity;
    const pulse = armDt < 420 ? 1 + 0.06 * Math.sin((armDt / 420) * Math.PI) * Math.exp(-armDt / 260) : 1;
    if (armDt < 150) bright += 0.6 * (1 - armDt / 150);
    if (armDt < 250) glint = armDt / 250;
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

      for (let k = 0; k < LETTERS.length; k++) {
        const start = (LETTERS.length - 1 - k) * 0.18; // o drains first, i last
        const fill = this.reduced ? 1 - q : 1 - easeInOutCubic(clamp01((q - start) / 0.28));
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
      // The X un-forms as tension builds: outline erases, fill drains (it re-forms while refreshing)
      this.xDraw = this.reduced ? 1 : 1 - 0.9 * easeInOutCubic(q);
      this.xFillOp = 1 - 0.85 * easeInOutCubic(q);
      bright += 0.15 * q;

      if (this.jitter && q > 0) {
        const amp = q * q; // calm at low pull, a taut hum near the threshold
        for (let k = 0; k < LETTERS.length; k++) {
          dy[k] = Math.sin(t * 38 + k * 1.3) * 0.6 * amp;
          rot[k] = Math.sin(t * 31 + k * 2.1) * 0.6 * amp;
        }
        busy = true;
      }
    } else if (this.mode === "refreshing") {
      const rt = now - this.modeT;
      // Stretch relaxes with one damped overshoot: 1.12 → 0.96 → 1
      const damp = Math.exp(-rt / 160) * Math.cos((rt / 1000) * Math.PI * 2 * 1.6);
      sy = 1 + 0.12 * damp;
      sx = 1 - 0.04 * damp;
      // The X keeps forming itself: outline traces in, fill flows in, then it eases out and forms again
      const ft = rt % X_FORM_CYCLE;
      const fade = ft > X_FORM_CYCLE - 180 ? easeInOutCubic((ft - (X_FORM_CYCLE - 180)) / 180) : 0;
      if (this.reduced) {
        this.xDraw = 1;
        this.xFillOp = 0.55 + 0.45 * Math.sin(rt / 450);
      } else {
        this.xDraw = (0.1 + 0.9 * easeInOutCubic(clamp01(ft / 620))) * (1 - fade) + 0.1 * fade;
        this.xFillOp = (0.15 + 0.85 * easeOutCubic(clamp01((ft - 260) / 460))) * (1 - fade) + 0.15 * fade;
      }
      const firstPass = rt < WAVE_CYCLE;
      const ct = rt % WAVE_CYCLE;
      for (let k = 0; k < LETTERS.length; k++) {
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
      bright += 0.15;
      busy = true;
    } else if (this.mode === "completing") {
      const ct = now - this.modeT;
      const land = clamp01(ct / X_LAND_MS);
      // Finish forming: outline completes and the fill settles at 100%
      this.xDraw = this.xDrawFrom + (1 - this.xDrawFrom) * easeOutCubic(land);
      for (let k = 0; k < LETTERS.length; k++) {
        const lt = ct - k * DONE_STAGGER;
        const from = this.fillsFrom[k] ?? 0;
        this.fills[k] = lt <= 0 ? from : from + (1 - from) * easeOutCubic(clamp01(lt / DONE_FILL));
      }
      this.xFillOp = this.xFillFrom + (1 - this.xFillFrom) * easeOutCubic(clamp01(ct / X_LAND_MS));
      if (ct >= COMPLETE_MS) {
        this.reset();
        const done = this.resolveComplete;
        this.resolveComplete = null;
        done?.();
        return false;
      }
      busy = true;
    }

    this.write(now, { sx: sx * pulse, sy: sy * pulse, dy, rot, bright, glint });
    return busy;
  }

  private write(now: number, f: { sx: number; sy: number; dy: number[]; rot: number[]; bright: number; glint: number }) {
    const n = this.nodes;
    void now;
    n.lockup.style.transform = `scale(${f.sx.toFixed(4)}, ${f.sy.toFixed(4)})`;
    n.xSpin.style.setProperty("--x-off", (1 - clamp01(this.xDraw)).toFixed(4));
    n.xFill.style.fillOpacity = this.xFillOp.toFixed(3);
    n.xBright.style.opacity = clamp01(f.bright).toFixed(3);

    // Per-letter offsets: SVG `dy` is relative to the previous glyph, so send deltas.
    let prev = 0;
    const dyList = f.dy.map((v) => {
      const d = v - prev;
      prev = v;
      return d.toFixed(2);
    });
    const dyAttr = dyList.join(" ");
    const rotAttr = f.rot.map((r) => r.toFixed(2)).join(" ");
    for (const text of n.texts) {
      text.setAttribute("dy", dyAttr);
      text.setAttribute("rotate", rotAttr);
    }
    for (let k = 0; k < LETTERS.length; k++) {
      const v = clamp01(this.fills[k] ?? 1);
      n.white[k]?.setAttribute("fill-opacity", v.toFixed(3));
      // Soft glow only under a letter that is lit mid-wave
      const glow = this.mode === "refreshing" ? clamp01((v - 0.6) / 0.4) * 0.3 : 0;
      n.glow[k]?.setAttribute("fill-opacity", glow.toFixed(3));
    }
  }
}

/** Shared <text> props for every letter layer, so all layers line up exactly. */
const TEXT_PROPS = {
  x: 33,
  y: 24.5,
  fontSize: 25,
  fontWeight: 800,
  fontStyle: "italic" as const,
  letterSpacing: -0.5,
  style: { fontFamily: "var(--font-wordmark), 'Plus Jakarta Sans', system-ui, sans-serif" },
};

export const XivagoLogo = forwardRef<XivagoLogoHandle, XivagoLogoProps>(function XivagoLogo(
  { className, height = 30, colors: colorOverrides, onLetterDrained },
  ref,
) {
  const colors = { ...DEFAULT_LOGO_COLORS, ...colorOverrides };
  const uid = useId().replace(/:/g, "");
  const id = (name: string) => `xv-${name}-${uid}`;

  const lockupRef = useRef<SVGGElement>(null);
  const xSpinRef = useRef<SVGGElement>(null);
  const xFillRef = useRef<SVGPathElement>(null);
  const xBrightRef = useRef<SVGGElement>(null);
  const baseRef = useRef<SVGTextElement>(null);
  const whiteRef = useRef<SVGTextElement>(null);
  const glowRef = useRef<SVGTextElement>(null);
  const engineRef = useRef<LogoEngine | null>(null);
  const drainedCb = useRef(onLetterDrained);
  drainedCb.current = onLetterDrained;

  useEffect(() => {
    const texts = [baseRef, whiteRef, glowRef].map((r) => r.current);
    if (
      !lockupRef.current ||
      !xSpinRef.current ||
      !xFillRef.current ||
      !xBrightRef.current ||
      texts.some((t) => !t)
    ) {
      return;
    }
    const engine = new LogoEngine(
      {
        lockup: lockupRef.current,
        xSpin: xSpinRef.current,
        xFill: xFillRef.current,
        xBright: xBrightRef.current,
        texts: texts as SVGTextElement[],
        white: Array.from(whiteRef.current!.querySelectorAll("tspan")),
        glow: Array.from(glowRef.current!.querySelectorAll("tspan")),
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

  const goldStops = (
    <>
      <stop offset="0%" stopColor={colors.gold[0]} />
      <stop offset="55%" stopColor={colors.gold[1]} />
      <stop offset="100%" stopColor={colors.gold[2]} />
    </>
  );
  const tspans = (fill?: string, opacity?: number) =>
    LETTERS.map((l, i) => (
      <tspan key={i} fill={fill} fillOpacity={opacity}>
        {l}
      </tspan>
    ));
  const fillBox = { transformBox: "fill-box", transformOrigin: "center" } as const;

  return (
    <svg
      viewBox="0 0 104 32"
      height={height}
      width={(height * 104) / 32}
      overflow="visible"
      role="img"
      aria-label="xivago"
      className={cn("select-none", className)}
    >
      <defs>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          {goldStops}
        </linearGradient>
        <linearGradient id={id("cream")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.cream[0]} />
          <stop offset="100%" stopColor={colors.cream[1]} />
        </linearGradient>
        <filter id={id("glow")} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <g ref={lockupRef} style={{ ...fillBox, willChange: "transform" }}>
        {/* X mark: 28×28; its outline traces in and its fill flows in as it "forms" */}
        <g transform="translate(1 2) scale(0.28)">
          <g ref={xSpinRef}>
            <path
              ref={xFillRef}
              id={id("xFill")}
              d={X_PATH + RING_PATH}
              fillRule="evenodd"
              fill={`url(#${id("cream")})`}
            />
            <path id={id("xStroke")} d={X_PATH} fill="none" stroke={`url(#${id("gold")})`} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: "var(--x-off, 0)" }} />
            <path id={id("ringStroke")} d={RING_PATH} fill="none" stroke={`url(#${id("gold")})`} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: "var(--x-off, 0)" }} />
            {/* Brighter gold as tension builds / on the arm flash */}
            <g ref={xBrightRef} style={{ opacity: 0 }}>
              <path d={X_PATH} fill="none" stroke="#FFF1C1" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: "var(--x-off, 0)" }} />
              <path d={RING_PATH} fill="none" stroke="#FFF1C1" strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: "var(--x-off, 0)" }} />
            </g>
          </g>
        </g>

        {/* "ivago": dark interior, shown wherever the white fill has drained */}
        <text ref={baseRef} {...TEXT_PROPS} fill={colors.interior}>
          {tspans()}
        </text>
        {/* Soft glow under whichever letter is lit during the refresh wave */}
        <text ref={glowRef} {...TEXT_PROPS} fill={colors.fill} filter={`url(#${id("glow")})`}>
          {tspans(colors.fill, 0)}
        </text>
        {/* White fill, opacity animated per letter */}
        <text ref={whiteRef} {...TEXT_PROPS} fill={colors.fill}>
          {tspans(colors.fill, 1)}
        </text>
      </g>
    </svg>
  );
});

/**
 * The bare X mark, no wordmark and no backing: used in the app header.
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
      className={cn("block text-white", className)}
    >
      <path d={X_PATH + RING_PATH} fillRule="evenodd" fill="currentColor" />
    </svg>
  );
}
