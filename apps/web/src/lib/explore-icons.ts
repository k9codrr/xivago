"use client";

import { useSyncExternalStore } from "react";
import type { MetalStyle } from "@/components/category-icons/kit";

/**
 * Which 3D icon set the Explore page cards use. Saved per device in
 * localStorage; the page re-renders when it changes, including in other tabs.
 *
 * - "color":           colourful 3D icons            (public/explore)
 * - "metal":           chrome / gold metallic icons  (public/explore/metal)
 * - "pinterest":       Pinterest picks, bg removed   (public/explore/pinterest) — default
 * - "blue-gold":       3D metal — Navy with gold trim
 * - "chrome-gold":     3D metal — Polished silver & gold
 * - "white-blue-gold": 3D metal — Porcelain with cobalt & gold
 * - "black-gold":      3D metal — Matte black & gold
 */
export type ExploreIconSet =
  | "color"
  | "metal"
  | "pinterest"
  | MetalStyle;

export const EXPLORE_ICON_SETS: ExploreIconSet[] = [
  "color",
  "metal",
  "pinterest",
  "blue-gold",
  "chrome-gold",
  "white-blue-gold",
  "black-gold",
];

export type ExplorePngSet = "color" | "metal" | "pinterest";

export const EXPLORE_ICON_BASE: Record<ExplorePngSet, string> = {
  color: "/explore",
  metal: "/explore/metal",
  pinterest: "/explore/pinterest",
};

const METAL_STYLES: ReadonlySet<string> = new Set<MetalStyle>([
  "blue-gold",
  "chrome-gold",
  "white-blue-gold",
  "black-gold",
]);

export function isExploreMetalStyle(set: ExploreIconSet): set is MetalStyle {
  return METAL_STYLES.has(set);
}

/** Flip to true once public/explore/pinterest/*.png is filled in (same file names as the other sets). */
export const PINTEREST_ICONS_READY = true;

const STORAGE_KEY = "xivago:explore-icons";
const CHANGE_EVENT = "xivago:explore-icons-change";
const DEFAULT_SET: ExploreIconSet = "pinterest";

function read(): ExploreIconSet {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY) as ExploreIconSet | null;
    if (!value) return DEFAULT_SET;
    if (value === "pinterest" && !PINTEREST_ICONS_READY) return DEFAULT_SET;
    if (EXPLORE_ICON_SETS.includes(value)) return value;
    return DEFAULT_SET;
  } catch {
    return DEFAULT_SET;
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

export function setExploreIcons(set: ExploreIconSet) {
  try {
    window.localStorage.setItem(STORAGE_KEY, set);
  } catch {
    // Storage blocked (private mode): the choice just won't persist.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useExploreIcons(): ExploreIconSet {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_SET);
}
