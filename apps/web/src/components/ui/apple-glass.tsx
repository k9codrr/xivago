"use client";

import { useEffect, useMemo, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Glass, type GlassOptics } from "@samasante/liquid-glass";
import { cn } from "@/lib/utils";

/**
 * Apple-style liquid glass (@samasante/liquid-glass, the lens from
 * glass.samasante.com). The wrapper bends the live page behind it through an
 * SVG displacement map, splits colour at the rim and lights the edge.
 *
 * Chrome / Edge bend the page. Safari and Firefox can't (no `backdrop-filter:
 * url()`), so there the same box gets a heavier frost and a denser tint
 * (`data-glass-fallback`, see .apple-glass in globals.css) to stay legible.
 *
 * Rules that keep it real glass:
 * - Never give it an opaque background; the tint lives in globals.css and can
 *   be overridden with a translucent Tailwind bg (`bg-white/80`).
 * - No ancestor may have backdrop-filter, filter, opacity < 1 or a mask: each
 *   of those cuts the glass off from the page behind it. Put a blurred band on
 *   a sibling layer instead (see the Home sticky search bars).
 */

export type AppleGlassVariant = "control" | "bar" | "panel";

const OPTICS: Record<AppleGlassVariant, Partial<GlassOptics>> = {
  /* Small round things (category icons, filter button): the playground's
     balanced lens, with a wider rim because these are only ~44px across. */
  control: {
    mapSize: 192,
    strength: 0.14,
    depth: 0.95,
    curvature: 0.5,
    dispersion: 0.2,
    bend: 0.4,
    bendWidth: 0.16,
    sheen: 1.2,
    sheenWidth: 3.5,
    sheenFalloff: 1.5,
    specular: 1.6,
    sheenAngle: 45,
    glow: 0.1,
    glowSpread: 1,
    glowFalloff: 0.5,
    frost: 1,
    saturate: 1.6,
    brightness: 0,
  },
  /* Wide pills (search, segmented tabs). Displacement scales with the box's
     diagonal, so strength drops to keep text behind from smearing. */
  bar: {
    mapSize: 384,
    strength: 0.045,
    depth: 0.7,
    curvature: 0.35,
    dispersion: 0.22,
    bend: 0.5,
    bendWidth: 0.12,
    sheen: 1,
    sheenWidth: 2.5,
    sheenFalloff: 1.5,
    specular: 1.4,
    sheenAngle: 45,
    glow: 0.08,
    glowSpread: 1,
    glowFalloff: 0.5,
    frost: 2,
    saturate: 1.7,
    brightness: 0,
  },
  /* Sheets and dropdowns: flat in the middle, frosted for reading, liquid at
     the rim only. */
  panel: {
    mapSize: 512,
    strength: 0.018,
    depth: 0.25,
    curvature: 0.15,
    dispersion: 0.15,
    bend: 0.6,
    bendWidth: 0.05,
    sheen: 0.7,
    sheenWidth: 2,
    sheenFalloff: 1.5,
    specular: 1.2,
    sheenAngle: 45,
    glow: 0.05,
    glowSpread: 1,
    glowFalloff: 0.5,
    frost: 16,
    saturate: 1.8,
    brightness: 0,
  },
};

/** Frost where the page can't be bent: enough blur to read through. */
const FALLBACK_FROST: Record<AppleGlassVariant, number> = { control: 10, bar: 16, panel: 28 };

/** Same test the library uses: only Blink supports `backdrop-filter: url()`. */
function useRefracts() {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: unknown };
    const ua = nav.userAgent;
    const blink =
      nav.userAgentData != null ||
      (/\b(?:Chrome|Chromium|Edg)\//.test(ua) && !/\b(?:CriOS|EdgiOS|FxiOS|OPiOS)\b/.test(ua) && !/iPhone|iPad|iPod/.test(ua));
    setOk(blink);
  }, []);
  return ok;
}

export type AppleGlassProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  variant?: AppleGlassVariant;
  /** Corner radius in px; omit to use the element's own CSS radius. */
  radius?: number;
  /** The wrapper's display. The library defaults to inline-block. */
  display?: CSSProperties["display"];
  /** Extra optics merged over the variant's. */
  optics?: Partial<GlassOptics>;
  children?: ReactNode;
};

export function AppleGlass({
  variant = "control",
  radius,
  display = "block",
  optics,
  className,
  style,
  children,
  ...rest
}: AppleGlassProps) {
  const refracts = useRefracts();
  const merged = useMemo(
    () => ({ ...OPTICS[variant], ...optics, ...(refracts ? null : { frost: FALLBACK_FROST[variant] }) }),
    [variant, optics, refracts],
  );
  const fallback = refracts ? {} : { "data-glass-fallback": "" };

  return (
    <Glass
      optics={merged}
      radius={radius}
      className={cn("apple-glass", `apple-glass-${variant}`, className)}
      style={{ display, ...style }}
      {...fallback}
      {...rest}
    >
      {/* Material mode needs children; an empty layer is fine. */}
      {children ?? <span aria-hidden />}
    </Glass>
  );
}

/**
 * Full-bleed glass behind a sheet's content. The sheet itself must not blur.
 *
 * The lens rebuilds its refraction map whenever its box changes size, so a sheet
 * whose height animates should pass a fixed `height` (its largest) and clip this
 * in an overflow-hidden wrapper: the map is then built once, not every frame.
 */
export function SheetGlass({ height }: { height?: string | number } = {}) {
  return (
    <AppleGlass
      variant="panel"
      aria-hidden
      className="pointer-events-none -z-[2] rounded-[inherit] shadow-none"
      style={height === undefined ? { position: "absolute", inset: 0 } : { position: "absolute", left: 0, right: 0, top: 0, height }}
    />
  );
}
