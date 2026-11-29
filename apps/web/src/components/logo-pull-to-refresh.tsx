"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { haptic } from "@/lib/haptics";
import { playSound } from "@/lib/sounds";
import { doubleFastPullActive, isFastPull } from "@/components/fast-scroll-search";
import { XivagoLogo, type XivagoLogoHandle } from "@/components/xivago-logo";

/** Rubber-band ceiling: the pull approaches this but never reaches it. */
const MAX_PX = 150;
/** Rubber-band softness: displayed = MAX_PX * (1 - exp(-raw / RESIST_PX)). */
const RESIST_PX = 120;
/** Where the logo is held (below its resting spot) while the refresh runs. */
const HOLD_PX = 48;
/** Finger travel before we decide the gesture is a vertical pull. */
const LOCK_PX = 8;
/** Keep the refresh visible at least this long so it reads as one beat. */
const MIN_SPIN_MS = 750;
const LOGO_H = 30;
/** With a header logo, how far the logo slides per px of pull. */
const ANCHOR_FOLLOW = 0.5;
/** Arming fires once per gesture; it re-arms only after dropping below this share of the threshold. */
const REARM_BELOW = 0.85;

/* Springs approximated with overshooting curves (CSS can't run a true spring). */
const SPRING_HOLD = "520ms cubic-bezier(0.34, 1.32, 0.64, 1)"; // stiffness 220, damping 22
const SPRING_HOME = "460ms cubic-bezier(0.25, 1.15, 0.4, 1)"; // stiffness 260, damping 26
const SPRING_CANCEL = "380ms cubic-bezier(0.22, 1, 0.36, 1)";

/* A page can swap in its own refresh (e.g. the demo's mock refresh). */
let customRefresh: (() => Promise<void>) | null = null;

/** Replace the global pull-to-refresh action while the calling component is mounted. */
export function useCustomPullToRefresh(fn: () => Promise<void>) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    const run = () => fnRef.current();
    customRefresh = run;
    return () => {
      if (customRefresh === run) customRefresh = null;
    };
  }, []);
}

/** Routes where a pull-down means something else (chat history, auth flows, etc.). */
function isDisabledRoute(pathname: string) {
  return (
    (pathname.startsWith("/chats/") && pathname !== "/chats") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/checkout")
  );
}

/** True when the touch started inside something that is itself scrolled down. */
function insideScrolledContainer(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollTop > 0) {
      const oy = getComputedStyle(el).overflowY;
      if (oy === "auto" || oy === "scroll") return true;
    }
    el = el.parentElement;
  }
  return false;
}

function resist(dy: number) {
  return MAX_PX * (1 - Math.exp(-dy / RESIST_PX));
}

interface LogoPullToRefreshProps {
  children: ReactNode;
  /** Displayed pull (px, after resistance) that arms a refresh. */
  threshold?: number;
  /** Refresh action; defaults to re-running server components and refetching active queries. */
  onRefresh?: () => Promise<void>;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
}

/**
 * Threads-style pull-to-refresh for the whole app, starring the Xivago lockup.
 *
 * Pull: the logo slides down at half the finger's pace, stretches like a taut
 * string and drains its white fill letter by letter (o → i), ticking a haptic per
 * letter. Past the threshold it snaps, glints and plays a soft reload click.
 * Release there: it springs up to a held spot, spins the X and runs a refill wave
 * while every active query refetches; then it fills back to white and slides home.
 * Release early: the drain rewinds.
 *
 * On pages with a header logo (`data-ptr-anchor`) the page stays put and the
 * header logo itself becomes the refresh logo. A fast flick is left to the search
 * drawer. Opt a subtree out with `data-no-pull-refresh`.
 */
export function LogoPullToRefresh({
  children,
  threshold = 90,
  onRefresh,
  soundEnabled = true,
  hapticsEnabled = true,
}: LogoPullToRefreshProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const queryClient = useQueryClient();

  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<XivagoLogoHandle>(null);

  const disabled = isDisabledRoute(pathname);

  // Latest options without re-binding listeners each render
  const opts = useRef({ threshold, soundEnabled, hapticsEnabled });
  opts.current = { threshold, soundEnabled, hapticsEnabled };
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  refreshRef.current = async () => {
    const action =
      onRefresh ??
      customRefresh ??
      (async () => {
        router.refresh();
        await queryClient.refetchQueries({ type: "active" }).catch(() => {});
      });
    await Promise.all([action(), new Promise((r) => setTimeout(r, MIN_SPIN_MS))]);
  };

  const buzz = (type: Parameters<typeof haptic>[0]) => {
    if (opts.current.hapticsEnabled) void haptic(type);
  };

  useEffect(() => {
    if (disabled) return;

    const content = contentRef.current;
    const indicator = indicatorRef.current;
    if (!content || !indicator) return;
    const logo = () => logoRef.current;

    let start: { x: number; y: number; t: number } | null = null;
    let pulling = false; // vertical pull locked in
    let fast = false; // this gesture is a fast flick, which belongs to search
    let anchor: HTMLElement | null = null; // header logo the pull grows out of
    let armed = false; // past the threshold right now
    let armLatched = false; // arm already fired this gesture
    let refreshing = false;
    let distance = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const render = (d: number, transition: string | null) => {
      distance = d;
      indicator.style.transition = transition ? `transform ${transition}, opacity ${transition}` : "none";
      indicator.style.opacity = d > 0 || refreshing ? "1" : "0";
      if (anchor) {
        // The header logo hands over to the identical refresh logo, which slides out of its spot
        anchor.style.transition = transition ? `opacity ${transition}` : "none";
        anchor.style.opacity = d > 0 || refreshing ? "0" : "";
        indicator.style.transform = `translate3d(-50%, ${d * ANCHOR_FOLLOW}px, 0)`;
      } else {
        content.style.transition = transition ? `transform ${transition}` : "none";
        // Only hold a transform while pulled: a transformed ancestor would
        // re-anchor position:fixed children (modals, FABs) to the content.
        content.style.transform = d > 0 ? `translate3d(0, ${d}px, 0)` : "";
        indicator.style.transform = `translate3d(-50%, ${Math.max(0, (d - LOGO_H) / 2)}px, 0)`;
      }
    };

    const settle = (transition: string) => {
      render(0, transition);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (distance !== 0 || refreshing) return;
        content.style.transition = "";
        indicator.style.opacity = "0";
        releaseAnchor();
      }, 520);
    };

    /** Put the indicator back at the top of the screen and give the header its logo back. */
    const releaseAnchor = () => {
      if (anchor) {
        anchor.style.opacity = "";
        anchor.style.transition = "";
      }
      anchor = null;
      indicator.style.left = "";
      indicator.style.top = "env(safe-area-inset-top, 0px)";
    };

    /** Start the logo from the on-screen header logo, if this page has one. */
    const attachAnchor = () => {
      releaseAnchor();
      const el = document.querySelector<HTMLElement>("[data-ptr-anchor]");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.bottom <= 0 || r.top >= window.innerHeight) return;
      anchor = el;
      indicator.style.left = `${r.left + r.width / 2}px`;
      indicator.style.top = `${r.top + r.height / 2 - LOGO_H / 2}px`;
    };

    const blocked = (e: TouchEvent) => {
      const t = e.target;
      if (t instanceof Element && t.closest("[data-vaul-drawer],[data-app-sheet],[role='dialog'],[data-no-pull-refresh]")) return true;
      if (document.body.style.overflow === "hidden") return true; // a modal has locked the page
      return insideScrolledContainer(t);
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (refreshing || e.touches.length !== 1 || !touch || window.scrollY > 0 || blocked(e)) {
        start = null;
        return;
      }
      start = { x: touch.clientX, y: touch.clientY, t: performance.now() };
      pulling = false;
      armed = false;
      armLatched = false;
      fast = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!start || !touch || refreshing) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!pulling) {
        if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        // Scrolling up, or a sideways swipe: not ours
        if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) {
          start = null;
          return;
        }
        pulling = true;
        clearTimeout(settleTimer);
        attachAnchor();
        logo()?.setJitter(true);
      }

      // A fast flick is the search gesture: let it pull, but never arm a refresh
      if (!fast && doubleFastPullActive() && isFastPull(dy, performance.now() - start.t)) {
        fast = true;
        armed = false;
      }

      if (e.cancelable) e.preventDefault(); // no native scroll / browser reload
      const d = resist(Math.max(0, dy - LOCK_PX));
      render(d, null);

      const trigger = opts.current.threshold;
      const pull = d / trigger;
      logo()?.setPull(pull);

      if (!fast && d >= trigger) {
        armed = true;
        if (!armLatched) {
          armLatched = true;
          buzz("medium");
          if (opts.current.soundEnabled) playSound("reload");
          logo()?.arm();
        }
      } else if (d < trigger) {
        armed = false;
        if (pull < REARM_BELOW) armLatched = false;
      }
    };

    const onTouchEnd = async () => {
      if (!start) return;
      start = null;
      if (!pulling) return;
      pulling = false;
      logo()?.setJitter(false); // the hum stops instantly on release

      if (!armed) {
        logo()?.cancel(); // the drain rewinds (i → o)
        settle(SPRING_CANCEL);
        return;
      }
      armed = false;
      refreshing = true;
      logo()?.startRefreshing();
      render(HOLD_PX / (anchor ? ANCHOR_FOLLOW : 1), SPRING_HOLD);

      try {
        await refreshRef.current();
        await logo()?.complete(); // X lands upright, letters fill back to white
        buzz("success");
      } catch {
        await logo()?.complete();
        buzz("error");
      } finally {
        refreshing = false;
        settle(SPRING_HOME);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      clearTimeout(settleTimer);
      content.style.transform = "";
      content.style.transition = "";
      releaseAnchor();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);

  return (
    <>
      <div
        ref={indicatorRef}
        aria-hidden
        className="pointer-events-none fixed left-1/2 z-[55] opacity-0"
        style={{ top: "env(safe-area-inset-top, 0px)", transform: "translate3d(-50%, 0, 0)" }}
      >
        <XivagoLogo
          ref={logoRef}
          height={LOGO_H}
          onLetterDrained={() => buzz("selection")}
        />
      </div>
      <div ref={contentRef}>{children}</div>
    </>
  );
}
