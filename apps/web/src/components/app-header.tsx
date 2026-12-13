"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import Link from "next/link";
import { Search, Wallet } from "lucide-react";
import { formatCount } from "@/lib/format-count";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { CRYSTAL_GLASS, defineLiquidGlass } from "@/lib/liquid-glass";
import { GlassSlab, GlassStage } from "@/components/ui/glass-stage";
import { SideMenu, type SideMenuUser } from "@/components/side-menu";
import { useSearchDrawer } from "@/components/fast-scroll-search";
import { XivagoLogo, type XivagoLogoHandle } from "@/components/xivago-logo";
import { registerPtrAnchor } from "@/components/logo-pull-to-refresh";

/* Liquid-glass surface shared by the floating header controls. Pure CSS (see
   .liquid-glass-btn in globals.css): the SVG-filter glass painted a black box
   for a moment on load while its displacement map was still being built. */
const GLASS = "liquid-glass-btn";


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
  showSearch = true,
  credits,
}: {
  user: SideMenuUser;
  className?: string;
  /** Off on pages that already pin their own search bar. */
  dockSearchOnScroll?: boolean;
  /** Off when the page has its own full search bar (Bazaar home design). */
  showSearch?: boolean;
  /** Home only: shows a wallet pill with the balance, left of search. */
  credits?: number;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const search = useSearchDrawer(rootRef);
  const [docked, setDocked] = useState(false);
  const [mounted, setMounted] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const logoRef = useRef<XivagoLogoHandle>(null);
  // Unique per header: the keep-alive tab shell keeps several pages (and headers) mounted.
  const layoutId = `header-search-${useId()}`;

  useEffect(() => setMounted(true), []);

  // This logo is the pull-to-refresh logo: it rides down with the page and animates in place.
  useEffect(() => {
    if (!anchorRef.current || !logoRef.current) return;
    return registerPtrAnchor(anchorRef.current, logoRef.current);
  }, []);

  useEffect(() => {
    if (!dockSearchOnScroll || !showSearch) return;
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
  }, [dockSearchOnScroll, showSearch]);

  const light = useTheme().resolvedTheme === "light";
  useEffect(() => defineLiquidGlass(), []);

  const searchButton = (
    <motion.div layoutId={layoutId} transition={DOCK_SPRING} className="rounded-full">
      {/* WebGL liquid glass (lib/liquid-glass.ts): Snell refraction of the page
          scrolling under it, no blur or tint. The dim keeps the icon readable. */}
      <liquid-glass backdrop="page-scroll" dim={light ? "0.04" : "0.28"} sheen="0.82" className="rounded-full">
      {/* No contact shadow: docked under the notch it read as a smudge below the pill. */}
      <div glass="" className="rounded-full" style={{ ...CRYSTAL_GLASS, "--glass-shadow": "0" } as CSSProperties}>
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
          <Search className="h-[19px] w-[19px] shrink-0 text-white light:text-neutral-900" strokeWidth={2.2} />
          {docked && <span className="text-[15px] font-medium tracking-[-0.01em] text-white/90 light:text-black/90">Search</span>}
        </button>
      </div>
      </liquid-glass>
    </motion.div>
  );

  return (
    <div ref={rootRef} className={cn("relative pt-3 flex items-center justify-between", className)}>
      <div data-tour="menu" className={`flex h-11 w-11 items-center justify-center rounded-full ${GLASS} [&>button]:hover:bg-transparent`}>
        <SideMenu user={user} />
      </div>

      {/* Absolutely centred so the wider right-hand group doesn't push it off-centre.
          Pull-to-refresh animates this logo in place (data-ptr-anchor). */}
      <span ref={anchorRef} data-ptr-anchor className="pointer-events-none absolute left-1/2 top-3 flex h-11 -translate-x-1/2 items-center">
        <XivagoLogo ref={logoRef} height={30} />
      </span>

      <div className="flex items-center gap-2">
        {credits !== undefined && (
          <GlassStage>
            <GlassSlab shadow={false} className="rounded-full">
              <Link
                href="/credits"
                aria-label={`${credits} credits`}
                className="press flex h-11 items-center gap-1.5 rounded-full pl-3 pr-3.5"
              >
                <Wallet className="h-[18px] w-[18px] shrink-0 text-white light:text-neutral-900" strokeWidth={2.2} />
                {/* <span className="text-[14px] font-semibold tabular-nums text-white light:text-neutral-900">{formatCount(credits)}</span> */}
              </Link>
            </GlassSlab>
          </GlassStage>
        )}
        {/* Keeps the header's shape while the button is docked */}
        {showSearch && <div className="flex h-11 w-11 items-center justify-center">{!docked && searchButton}</div>}
      </div>

      {/* Docked: top centre, just below the notch (lower on iOS 27, see .dock-search-top) */}
      {mounted && docked && (
        <>
          {createPortal(
            <div data-side-menu-shift className="dock-search-top pointer-events-none fixed inset-x-0 z-40 flex justify-center">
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
