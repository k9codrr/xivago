"use client";

import { useEffect, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { CRYSTAL_GLASS, defineLiquidGlass } from "@/lib/liquid-glass";

/**
 * WebGL liquid glass (lib/liquid-glass.ts) for controls that float over the
 * page: the same refraction as the glass sheets, on iOS Safari too. One stage is
 * one canvas, and every <GlassSlab> inside it (up to 8) is drawn by it, so put
 * neighbouring controls (tabs + filter) in one stage rather than one each.
 */
export function GlassStage({
  className,
  children,
  backdrop = "page-scroll",
  frost,
}: {
  className?: string;
  children: ReactNode;
  /** "page-scroll" for things on or over the scrolling page; "page" for modal layers. */
  backdrop?: "page-scroll" | "page";
  /** Blur of the view through the glass, in px (default: clear). */
  frost?: number;
}) {
  const light = useTheme().resolvedTheme === "light";
  useEffect(() => defineLiquidGlass(), []);
  return (
    <liquid-glass
      backdrop={backdrop}
      dim={light ? "0.04" : "0.28"}
      sheen="0.82"
      frost={frost}
      className={className}
    >
      {children}
    </liquid-glass>
  );
}

/** One piece of glass inside a <GlassStage>. Its border radius is the glass's shape. */
export function GlassSlab({
  className,
  style,
  shadow = true,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  /** Contact shadow under the slab. Turn it off for slabs that sit on the very top of the screen. */
  shadow?: boolean;
}) {
  return (
    <div
      glass=""
      className={className}
      style={{ ...CRYSTAL_GLASS, ...(shadow ? null : ({ "--glass-shadow": "0" } as CSSProperties)), ...style }}
      {...rest}
    />
  );
}
