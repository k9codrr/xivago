"use client";

import { useEffect } from "react";

/**
 * Lifts the boot splash (the logo screen in the root layout) once the app has
 * hydrated, so a cold start shows the logo on the app's own background instead
 * of a blank white page. CSS hides it on its own after a few seconds too, in
 * case scripts never run.
 */
export function BootSplashDone() {
  useEffect(() => {
    const id = requestAnimationFrame(() => document.documentElement.classList.add("app-ready"));
    return () => cancelAnimationFrame(id);
  }, []);
  return null;
}

/** The splash itself: server-rendered so it is in the very first paint. */
export function BootSplash() {
  return (
    <div id="boot-splash" aria-hidden data-glass-skip="">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/app-icon-192.png" alt="" width={72} height={72} className="boot-splash-logo" />
      <span className="boot-splash-bar" />
    </div>
  );
}
