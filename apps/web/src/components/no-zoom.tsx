"use client";

import { useEffect } from "react";

/**
 * The app never zooms as a page: no pinch, no double-tap, no trackpad pinch.
 * Photos and videos zoom on their own inside the media viewer (<ZoomableMedia>,
 * marked [data-zoomable]), which scales just the picture, not the page.
 *
 * The viewport's user-scalable=no covers Android; iOS Safari ignores it, so
 * its gesture events and multi-touch moves are cancelled here. Double-tap zoom
 * is off through `touch-action` in globals.css.
 */
export function NoZoom() {
  useEffect(() => {
    const block = (e: Event) => e.cancelable && e.preventDefault();
    // iOS Safari: pinch fires gesturestart/gesturechange.
    const onGesture = (e: Event) => block(e);
    // Any two-finger move would pinch the page. Zoomable media still gets the
    // events (this only cancels the browser's default, not propagation).
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) block(e);
    };
    // Desktop: ctrl + wheel is a trackpad pinch.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) block(e);
    };
    document.addEventListener("gesturestart", onGesture, { passive: false });
    document.addEventListener("gesturechange", onGesture, { passive: false });
    document.addEventListener("gestureend", onGesture, { passive: false });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", onGesture);
      document.removeEventListener("gesturechange", onGesture);
      document.removeEventListener("gestureend", onGesture);
      document.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);
  return null;
}
