"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_HOME_DESIGN, HOME_DESIGN_COOKIE, isHomeDesign, type HomeDesign } from "@/lib/home-design-shared";

export { DEFAULT_HOME_DESIGN, HOME_DESIGNS, HOME_DESIGN_COOKIE, isHomeDesign, type HomeDesign } from "@/lib/home-design-shared";

/**
 * Which layout the home page uses. Saved per device in localStorage, and
 * mirrored to a cookie so the server renders the chosen design straight away
 * (no flash of the default design on load). Re-renders in every open tab.
 */
const STORAGE_KEY = "xivago:home-design";
const CHANGE_EVENT = "xivago:home-design-change";
const DEFAULT_DESIGN: HomeDesign = DEFAULT_HOME_DESIGN;

function read(fallback: HomeDesign): HomeDesign {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isHomeDesign(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && onChange();
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Mirrors the choice into the cookie the server reads. */
export function writeHomeDesignCookie(design: HomeDesign) {
  document.cookie = `${HOME_DESIGN_COOKIE}=${design}; path=/; max-age=31536000; samesite=lax`;
}

export function setHomeDesign(design: HomeDesign) {
  try {
    window.localStorage.setItem(STORAGE_KEY, design);
  } catch {
    // Storage blocked (private mode): the cookie below still carries it.
  }
  writeHomeDesignCookie(design);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** `initial` is what the server rendered (from the cookie), used until the device value is read. */
export function useHomeDesign(initial: HomeDesign = DEFAULT_DESIGN): HomeDesign {
  return useSyncExternalStore(
    subscribe,
    () => read(initial),
    () => initial,
  );
}
