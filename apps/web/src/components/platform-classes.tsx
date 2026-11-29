"use client";

import { useEffect } from "react";

/** iOS major version from the user agent (Safari, home-screen app or the Capacitor shell), or null. */
export function iosMajorVersion(ua: string): number | null {
  const m = ua.match(/(?:iPhone|iPad|iPod)[^)]*?OS (\d+)[_.]/);
  if (m) return Number(m[1]);
  // iPadOS reports a Mac user agent; Safari's version tracks iOS from 26 on.
  if (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1) {
    const v = ua.match(/Version\/(\d+)/);
    if (v) return Number(v[1]);
  }
  return null;
}

/**
 * Tags <html> with platform classes CSS can key off. `ios-27plus`: iOS 27's
 * status-bar blur covers more of the top edge, so things pinned under the notch
 * (the docked search button, toasts) sit a little lower there.
 */
export function PlatformClasses() {
  useEffect(() => {
    const v = iosMajorVersion(navigator.userAgent);
    document.documentElement.classList.toggle("ios-27plus", v !== null && v >= 27);
  }, []);
  return null;
}
