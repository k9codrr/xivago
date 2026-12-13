"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Plus } from "lucide-react";
import { haptic } from "@/lib/haptics";
import { usePostModal } from "@/components/post-modal-provider";
import { GlassSlab, GlassStage } from "@/components/ui/glass-stage";

/** Brand-tinted glass (brand-600) so the main action still reads as the main action. */
const FAB_GLASS = { "--glass-tint": "rgba(79, 70, 229, 0.62)" } as CSSProperties;

/** Pages that get the floating button. Post moved here from the bottom nav. */
const FAB_PAGES = new Set(["/", "/forum", "/explore", "/profile"]);

/** How far down (px) before scrolling up swaps Post for "back to top". */
const TOP_THRESHOLD = 1200;

const SPRING = { type: "spring", stiffness: 500, damping: 30 } as const;
const ENTER = { opacity: 0, y: 24, scale: 0.8 };
const SHOWN = { opacity: 1, y: 0, scale: 1 };

/**
 * Floating button in the bottom-right corner, just above the bottom nav, on
 * Home, Feed, Explore and Profile. It is the Post button, except when you have
 * scrolled a couple of screens down and start scrolling up (like Instagram / X):
 * then it turns into "back to top" until you scroll down again or reach the top.
 * Both share one form and the same spring.
 */
export function PostFab() {
  const pathname = usePathname() || "/";
  const { openPostModal } = usePostModal();
  const [toTop, setToTop] = useState(false);
  const onPage = FAB_PAGES.has(pathname);

  // Keep-alive tabs restore their own scroll: start each page as Post.
  useEffect(() => setToTop(false), [pathname]);

  useEffect(() => {
    if (!onPage) return;
    let lastY = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y < TOP_THRESHOLD) setToTop(false);
        else if (y < lastY - 4) setToTop(true);
        else if (y > lastY + 4) setToTop(false);
        lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [onPage]);

  return (
    <AnimatePresence>
      {onPage && (
        // Bottom nav is ~76px tall plus the safe area; sit 16px above it.
        <motion.div
          key="fab"
          data-side-menu-shift // slides with the app when the side menu opens
          className="pointer-events-none fixed inset-x-0 z-[45] mx-auto flex max-w-md justify-end px-4"
          style={{ bottom: "calc(max(env(safe-area-inset-bottom), 0.75rem) + 92px)" }}
          initial={ENTER}
          animate={SHOWN}
          exit={ENTER}
          transition={SPRING}
        >
          <GlassStage>
          <GlassSlab data-tour="post" className="relative h-12 w-12 rounded-full" style={FAB_GLASS}>
            <AnimatePresence initial={false}>
              <motion.button
                key={toTop ? "top" : "post"}
                type="button"
                aria-label={toTop ? "Scroll to top" : "Post a request"}
                title={toTop ? "Top" : "Post"}
                onClick={() => {
                  void haptic("light");
                  if (toTop) {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                    setToTop(false);
                  } else {
                    openPostModal();
                  }
                }}
                initial={ENTER}
                animate={SHOWN}
                exit={ENTER}
                whileTap={{ scale: 0.92 }}
                transition={SPRING}
                className="pointer-events-auto absolute inset-0 flex items-center justify-center rounded-full text-white"
              >
                {toTop ? <ArrowUp className="h-5 w-5" strokeWidth={2.6} /> : <Plus className="h-6 w-6" strokeWidth={2.6} />}
              </motion.button>
            </AnimatePresence>
          </GlassSlab>
          </GlassStage>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
