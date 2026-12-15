"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue } from "motion/react";
import { cn } from "@/lib/utils";

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 280;
const SPRING = { type: "spring", stiffness: 420, damping: 40 } as const;

/**
 * Pinch, double-tap and (zoomed in) drag to pan a photo or video. Only the
 * media scales; the page never zooms (see <NoZoom>). `onZoomChange` reports
 * whether it is zoomed in, so a parent can turn off its own swipe gestures.
 */
export function ZoomableMedia({
  children,
  className,
  onZoomChange,
}: {
  children: ReactNode;
  className?: string;
  onZoomChange?: (zoomed: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scale = useMotionValue(1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const onZoomRef = useRef(onZoomChange);
  onZoomRef.current = onZoomChange;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let zoomed = false;
    const report = (z: boolean) => {
      if (z === zoomed) return;
      zoomed = z;
      // Zoomed in, one finger pans the picture instead of scrolling the page.
      el.toggleAttribute("data-zoomed", z);
      onZoomRef.current?.(z);
    };

    /** Point relative to the box's centre, in px. */
    const local = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      return { x: cx - (r.left + r.width / 2), y: cy - (r.top + r.height / 2) };
    };
    const clampPan = (s: number, tx: number, ty: number) => {
      const r = el.getBoundingClientRect();
      const mx = ((s - 1) * r.width) / 2;
      const my = ((s - 1) * r.height) / 2;
      return { x: Math.max(-mx, Math.min(mx, tx)), y: Math.max(-my, Math.min(my, ty)) };
    };
    const settleTo = (s: number, tx: number, ty: number) => {
      const p = clampPan(s, tx, ty);
      animate(scale, s, SPRING);
      animate(x, p.x, SPRING);
      animate(y, p.y, SPRING);
      report(s > 1.01);
    };
    /** Zoom to `s` keeping the point under (px, py) (centre-relative) still. */
    const zoomAt = (s: number, px: number, py: number) => {
      const s0 = scale.get();
      const tx = px - ((px - x.get()) * s) / s0;
      const ty = py - ((py - y.get()) * s) / s0;
      settleTo(s, tx, ty);
    };

    let pinch: { d0: number; s0: number; m0: { x: number; y: number }; x0: number; y0: number } | null = null;
    let pan: { sx: number; sy: number; x0: number; y0: number } | null = null;
    let moved = false;
    let lastTap = 0;

    const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const mid = (a: Touch, b: Touch) => local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);

    const onStart = (e: TouchEvent) => {
      moved = false;
      if (e.touches.length === 2) {
        const [a, b] = [e.touches[0]!, e.touches[1]!];
        scale.stop();
        x.stop();
        y.stop();
        pinch = { d0: dist(a, b), s0: scale.get(), m0: mid(a, b), x0: x.get(), y0: y.get() };
        pan = null;
        report(true); // the parent stops swiping as soon as a pinch begins
        e.stopPropagation();
      } else if (e.touches.length === 1 && scale.get() > 1.01) {
        const t = e.touches[0]!;
        pan = { sx: t.clientX, sy: t.clientY, x0: x.get(), y0: y.get() };
        e.stopPropagation();
      }
    };

    const onMove = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        const [a, b] = [e.touches[0]!, e.touches[1]!];
        const s = Math.max(0.8, Math.min(MAX_SCALE * 1.15, (pinch.s0 * dist(a, b)) / Math.max(1, pinch.d0)));
        const m = mid(a, b);
        // Keep the content under the pinch midpoint under it.
        scale.set(s);
        x.set(m.x - ((pinch.m0.x - pinch.x0) * s) / pinch.s0);
        y.set(m.y - ((pinch.m0.y - pinch.y0) * s) / pinch.s0);
        moved = true;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (pan && e.touches.length === 1) {
        const t = e.touches[0]!;
        const dx = t.clientX - pan.sx;
        const dy = t.clientY - pan.sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        const p = clampPan(scale.get(), pan.x0 + dx, pan.y0 + dy);
        x.set(p.x);
        y.set(p.y);
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
    };

    const onEnd = (e: TouchEvent) => {
      if (pinch && e.touches.length < 2) {
        pinch = null;
        const s = Math.max(1, Math.min(MAX_SCALE, scale.get()));
        if (s <= 1.01) settleTo(1, 0, 0);
        else settleTo(s, x.get(), y.get());
        // A finger still down carries on as a pan.
        if (e.touches.length === 1 && s > 1.01) {
          const t = e.touches[0]!;
          pan = { sx: t.clientX, sy: t.clientY, x0: x.get(), y0: y.get() };
        }
        return;
      }
      if (e.touches.length === 0) {
        pan = null;
        if (moved) return;
        const t = e.changedTouches[0];
        const now = e.timeStamp;
        if (t && now - lastTap < DOUBLE_TAP_MS) {
          lastTap = 0;
          if (scale.get() > 1.01) settleTo(1, 0, 0);
          else {
            const p = local(t.clientX, t.clientY);
            zoomAt(DOUBLE_TAP_SCALE, p.x, p.y);
          }
        } else {
          lastTap = now;
        }
      }
    };

    // Desktop: trackpad pinch / ctrl + wheel, and double-click.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const s = Math.max(1, Math.min(MAX_SCALE, scale.get() * Math.exp(-e.deltaY * 0.01)));
      const p = local(e.clientX, e.clientY);
      const s0 = scale.get();
      const t = clampPan(s, p.x - ((p.x - x.get()) * s) / s0, p.y - ((p.y - y.get()) * s) / s0);
      scale.set(s);
      x.set(t.x);
      y.set(t.y);
      report(s > 1.01);
    };
    const onDblClick = (e: MouseEvent) => {
      if (scale.get() > 1.01) settleTo(1, 0, 0);
      else {
        const p = local(e.clientX, e.clientY);
        zoomAt(DOUBLE_TAP_SCALE, p.x, p.y);
      }
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("dblclick", onDblClick);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("dblclick", onDblClick);
    };
  }, [scale, x, y]);

  return (
    <div ref={ref} data-zoomable="" className={cn("flex h-full w-full items-center justify-center overflow-hidden", className)}>
      <motion.div style={{ scale, x, y }} className="flex h-full w-full items-center justify-center will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}
