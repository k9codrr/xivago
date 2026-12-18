"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";

/** How long the app must be in the background before we refresh its data. */
const REFRESH_AFTER_HIDDEN_MS = 60_000;

/** Pages a signed-out visitor may stay on (mirrors PUBLIC_PREFIXES in middleware.ts). */
const PUBLIC_PAGES = ["/login", "/signup", "/privacy", "/terms", "/legal"];

function isPublicPage(pathname: string) {
  return PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

const BUILT_WITH = process.env.NEXT_PUBLIC_BUILD_ID;

/** true when the server is running a newer build than this page was loaded from. */
async function isNewBuildDeployed(): Promise<boolean> {
  if (!BUILT_WITH) return false;
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return false;
    const { buildId } = (await res.json()) as { buildId?: string | null };
    return Boolean(buildId) && buildId !== BUILT_WITH;
  } catch {
    return false;
  }
}

/**
 * Keeps an installed (home-screen) app in sync with the server.
 *
 * A home-screen app is rarely reloaded: the OS just un-hides it, so without
 * this it keeps showing whatever it rendered hours ago, even after a deploy.
 * On resume it (1) reloads if a new build is live, otherwise (2) re-fetches
 * server components and React Query data. Pages restored from the browser's
 * back/forward cache are reloaded so they never show another session's data.
 */
export function AppFreshness() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    let checking = false;

    const resume = async (force = false) => {
      const away = hiddenAt.current ? Date.now() - hiddenAt.current : 0;
      hiddenAt.current = null;
      if (!force && away < REFRESH_AFTER_HIDDEN_MS) return;
      if (checking) return;
      checking = true;
      try {
        navigator.serviceWorker?.getRegistration().then((reg) => reg?.update()).catch(() => {});
        if (await isNewBuildDeployed()) {
          window.location.reload();
          return;
        }
        router.refresh();
        void queryClient.invalidateQueries();
      } finally {
        checking = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt.current = Date.now();
      else void resume();
    };
    const onOnline = () => void resume(true);
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [router, queryClient]);

  return null;
}

/**
 * Client-side half of the login wall. Middleware already blocks signed-out
 * page loads; this covers an app that was open when the session ended (it
 * expired, or the user signed out on another device) and would otherwise keep
 * showing signed-in pages. It double-checks with the server before acting,
 * so a dropped network request never kicks a signed-in user to /login.
 */
export function AuthWatcher() {
  const { status } = useSession();
  const pathname = usePathname() || "/";

  useEffect(() => {
    if (status !== "unauthenticated" || isPublicPage(pathname)) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((session: { user?: unknown } | null) => {
        if (cancelled || session?.user) return;
        const url = new URL("/login", window.location.origin);
        url.searchParams.set("callbackUrl", pathname);
        window.location.replace(url.toString());
      })
      .catch(() => {
        // Couldn't reach the server: don't guess, leave the user where they are.
      });
    return () => {
      cancelled = true;
    };
  }, [status, pathname]);

  return null;
}
