"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { SideMenu, type SideMenuUser } from "@/components/side-menu";
import { useSearchDrawer } from "@/components/fast-scroll-search";
import { XivagoLogo } from "@/components/xivago-logo";
import { Glass, type GlassOptics } from "@samasante/liquid-glass";

const IOS26_BTN_OPTICS: Partial<GlassOptics> = {
  strength: 0.14,
  depth: 0.3,
  curvature: 0.55,
  bend: 0.25,
  bendWidth: 0.08,
  dispersion: 0.2,
  specular: 1,
  sheenAngle: 50,
  sheen: 0.95,
  sheenWidth: 2,
  glow: 0.15,
  frost: 2,
  saturate: 1.85,
  brightness: 0.04,
};

/* Liquid-glass surface shared by the floating nav controls */
const GLASS =
  "border border-white/[0.14] bg-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_30px_rgba(0,0,0,0.4)] backdrop-blur-2xl backdrop-saturate-[1.8]";


/* Springy glide for the search button moving between the header and its docked spot */
const DOCK_SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const;

/**
 * Top bar: avatar (opens side menu, shows the unread badge) · centred logo · search.
 * Notifications live in the side menu.
 *
 * Once the header scrolls away, the round search button glides down from the top
 * right to the top centre, just below the notch, and stays there. Tapping search,
 * or a double fast pull-down from the top of the page, grows it into the search drawer.
 */
export function AppHeader({
  user,
  className,
  dockSearchOnScroll = true,
}: {
  user: SideMenuUser;
  className?: string;
  /** Off on pages that already pin their own search bar. */
  dockSearchOnScroll?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const search = useSearchDrawer(rootRef);
  const [docked, setDocked] = useState(false);
  const [mounted, setMounted] = useState(false);
  // Unique per header: the keep-alive tab shell keeps several pages (and headers) mounted.
  const layoutId = `header-search-${useId()}`;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!dockSearchOnScroll) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const rect = rootRef.current?.getBoundingClientRect();
      // Zero-size rect = this page is hidden in the keep-alive shell.
      setDocked(Boolean(rect && rect.height > 0 && rect.bottom < 4));
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [dockSearchOnScroll]);

  const searchButton = (
    <motion.div layoutId={layoutId} transition={DOCK_SPRING} className="rounded-full">
      <Glass
        radius={22}
        optics={IOS26_BTN_OPTICS}
        className={cn("rounded-full", docked && "shadow-[0_10px_30px_rgba(0,0,0,0.5)]")}
        style={{ background: docked ? "rgba(28, 28, 30, 0.72)" : "rgba(255, 255, 255, 0.12)" }}
      >
        <button
          type="button"
          onClick={search.open}
          aria-label="Search"
          data-search-origin="header"
          className={cn(
            "flex h-11 items-center justify-center rounded-full transition-transform duration-200 active:scale-90",
            // Docked it widens into a pill so it reads clearly under the notch
            docked ? "w-[124px] gap-2 px-4" : "w-11",
          )}
        >
          <Search className="h-[19px] w-[19px] shrink-0 text-white" strokeWidth={2.2} />
          {docked && <span className="text-[15px] font-medium tracking-[-0.01em] text-white/90">Search</span>}
        </button>
      </Glass>
    </motion.div>
  );

  return (
    <div ref={rootRef} className={cn("relative pt-3 flex items-center justify-between", className)}>
      <div className={`flex h-11 w-11 items-center justify-center rounded-full ${GLASS} [&>button]:hover:bg-transparent`}>
        <SideMenu user={user} />
      </div>

      {/* Absolutely centred so the wider right-hand group doesn't push it off-centre.
          Pull-to-refresh grows out of this spot (data-ptr-anchor). */}
      <span data-ptr-anchor className="pointer-events-none absolute left-1/2 top-3 flex h-11 -translate-x-1/2 items-center">
        <XivagoLogo height={30} />
      </span>

      {/* Keeps the header's shape while the button is docked */}
      <div className="flex h-11 w-11 items-center justify-center">{!docked && searchButton}</div>

      {/* Docked: top centre, just below the notch (lower on iOS 27, see .dock-search-top) */}
      {mounted && docked && (
        <>
          {createPortal(
            <div className="dock-search-top pointer-events-none fixed inset-x-0 z-40 flex justify-center">
              <div className="pointer-events-auto">{searchButton}</div>
            </div>,
            document.body,
          )}
        </>
      )}

      {search.drawer}
    </div>
  );
}
