"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { isTabRoute, TAB_ROUTES, type TabRoute } from "@/components/tab-navigation";
import { useNavStyle } from "@/lib/nav-style";

// Left-to-right order of the tabs in each bottom-nav design (bottom-nav.tsx).
const MODERN_ORDER: string[] = ["/chats", "/forum", "/", "/explore", "/profile"];
const GLASS_ORDER: string[] = ["/", "/forum", "/profile", "/explore", "/chats"];

const SLIDE_MS = 340;
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * Keep-alive tab container.
 *
 * Each bottom-nav tab is mounted the first time it's visited and then stays
 * mounted — inactive tabs are only hidden. Switching tabs therefore never
 * refetches or resets state, and each tab remembers its own scroll position.
 *
 * On a non-tab route (e.g. /demands/123) the normal route `children` render
 * and all tabs stay alive (hidden) in the background, so coming back is instant.
 */
export function TabShell({
  tabs,
  children,
}: {
  tabs: Record<TabRoute, ReactNode>;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/";
  const activeTab = isTabRoute(pathname) ? pathname : null;

  // Tabs visited so far — mounted lazily, then never unmounted.
  const [visited, setVisited] = useState<Set<TabRoute>>(
    () => new Set(activeTab ? [activeTab] : [])
  );
  if (activeTab && !visited.has(activeTab)) {
    setVisited(new Set(visited).add(activeTab));
  }

  // Per-tab scroll memory (window is the scroller for every page).
  const scrollByTab = useRef<Partial<Record<TabRoute, number>>>({});
  const activeRef = useRef(activeTab);
  activeRef.current = activeTab;

  useEffect(() => {
    const onScroll = () => {
      const tab = activeRef.current;
      if (tab) scrollByTab.current[tab] = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const order = useNavStyle() === "modern" ? MODERN_ORDER : GLASS_ORDER;
  const orderRef = useRef(order);
  orderRef.current = order;
  const paneRefs = useRef<Partial<Record<TabRoute, HTMLDivElement | null>>>({});
  const prevTab = useRef<TabRoute | null>(activeTab);
  const endSlide = useRef<(() => void) | null>(null);

  // Restore the tab's own scroll position when it becomes visible, and slide
  // between tabs like pages of one carousel: the old tab leaves to one side
  // while the new one comes in from the other, in nav-bar order.
  useLayoutEffect(() => {
    endSlide.current?.();
    const from = prevTab.current;
    prevTab.current = activeTab;
    if (!activeTab) return;

    const fromScroll = from ? (scrollByTab.current[from] ?? window.scrollY) : 0;
    window.scrollTo(0, scrollByTab.current[activeTab] ?? 0);

    const oldEl = from ? paneRefs.current[from] : null;
    // Entrance animations (.rise) replay whenever a hidden pane is shown again;
    // a pane that has been seen keeps them off (globals.css).
    oldEl?.setAttribute("data-seen", "");
    const newEl = paneRefs.current[activeTab];
    const a = from ? orderRef.current.indexOf(from) : -1;
    const b = orderRef.current.indexOf(activeTab);
    if (
      !from || from === activeTab || !oldEl || !newEl || a < 0 || b < 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const dir = b > a ? 1 : -1; // 1: new tab comes in from the right

    // The old pane is already hidden by React; show it pinned where it was on
    // screen (fixed, offset by its own scroll) for the length of the slide.
    const box = newEl.getBoundingClientRect();
    const docTop = box.top + window.scrollY;
    oldEl.hidden = false;
    Object.assign(oldEl.style, {
      position: "fixed",
      top: `${docTop - fromScroll}px`,
      left: `${box.left}px`,
      width: `${box.width}px`,
      pointerEvents: "none",
      zIndex: "0",
    });
    const opts: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: SLIDE_EASE };
    const outAnim = oldEl.animate(
      [{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(${-dir * 100}%,0,0)` }],
      opts,
    );
    const inAnim = newEl.animate(
      [{ transform: `translate3d(${dir * 100}%,0,0)` }, { transform: "translate3d(0,0,0)" }],
      opts,
    );
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      endSlide.current = null;
      outAnim.cancel();
      inAnim.cancel();
      oldEl.style.position = "";
      oldEl.style.top = "";
      oldEl.style.left = "";
      oldEl.style.width = "";
      oldEl.style.pointerEvents = "";
      oldEl.style.zIndex = "";
      // React still renders it hidden; put the attribute back ourselves.
      oldEl.hidden = activeRef.current !== from;
    };
    endSlide.current = finish;
    void inAnim.finished.then(finish, finish);
  }, [activeTab]);

  return (
    <>
      {TAB_ROUTES.map((tab) =>
        visited.has(tab) ? (
          <div
            key={tab}
            ref={(el) => {
              paneRefs.current[tab] = el;
            }}
            hidden={tab !== activeTab}
            data-tab-pane={tab}
          >
            {tabs[tab]}
          </div>
        ) : null
      )}
      {/* Route page only for non-tab URLs; tab URLs are served by the panes above. */}
      {activeTab ? null : children}
    </>
  );
}
