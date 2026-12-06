"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence } from "motion/react";
import {
  OPEN_INTRO_EVENT,
  PENDING_TOUR_KEY,
  START_TOUR_EVENT,
  introDone,
  markIntroDone,
  markTourDone,
  tourDone,
} from "@/lib/guide";
import { WelcomeIntro } from "@/components/guide/welcome-intro";
import { AppTour } from "@/components/guide/app-tour";

/**
 * Lives on Home. For a new account it plays the welcome intro once, then the
 * spotlight tour once. Anyone can replay either from /guide or Settings.
 */
export function GuideHost({
  isNew,
  firstName,
}: {
  isNew: boolean;
  firstName?: string;
}) {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const [mode, setMode] = useState<"idle" | "intro" | "tour">("idle");

  // First visit to Home (Home stays mounted behind other tabs: wait until it's showing).
  useEffect(() => {
    if (!onHome || mode !== "idle") return;
    let pending: string | null = null;
    try {
      pending = sessionStorage.getItem(PENDING_TOUR_KEY);
      if (pending) sessionStorage.removeItem(PENDING_TOUR_KEY);
    } catch {
      /* ignore */
    }
    if (pending === "intro") return setMode("intro");
    if (pending === "tour") return setMode("tour");
    if (!isNew) return;
    const t = setTimeout(() => {
      if (!introDone()) setMode("intro");
      else if (!tourDone()) setMode("tour");
    }, 600); // let Home paint first
    return () => clearTimeout(t);
  }, [onHome, isNew, mode]);

  useEffect(() => {
    const tour = () => setMode("tour");
    const intro = () => setMode("intro");
    window.addEventListener(START_TOUR_EVENT, tour);
    window.addEventListener(OPEN_INTRO_EVENT, intro);
    return () => {
      window.removeEventListener(START_TOUR_EVENT, tour);
      window.removeEventListener(OPEN_INTRO_EVENT, intro);
    };
  }, []);

  // Leaving Home mid-way closes it without marking it done.
  useEffect(() => {
    if (!onHome) setMode("idle");
  }, [onHome]);

  const closeIntro = useCallback(() => {
    markIntroDone();
    markTourDone(); // "explore on my own" / Skip: don't follow up with the tour
    setMode("idle");
  }, []);
  const introToTour = useCallback(() => {
    markIntroDone();
    setMode("tour");
  }, []);
  const endTour = useCallback(() => {
    markTourDone();
    setMode("idle");
  }, []);

  return (
    <>
      <AnimatePresence>
        {mode === "intro" && (
          <WelcomeIntro
            key="intro"
            firstName={firstName}
            onTour={introToTour}
            onClose={closeIntro}
          />
        )}
      </AnimatePresence>
      {mode === "tour" && <AppTour onDone={endTour} />}
    </>
  );
}
