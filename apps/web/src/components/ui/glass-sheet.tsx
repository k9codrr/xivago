"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import { SheetGlass } from "@/components/ui/apple-glass";

/**
 * Bottom sheet in liquid glass (.liquid-glass-sheet). Drag down or tap outside
 * to close. Rendered on <body> so no ancestor's transform or filter can trap it.
 */
export function GlassSheet({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  // Wrapped in a fragment: a bare ReactPortal return trips the duplicate @types/react in this repo.
  return <>{createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            aria-hidden
            className="fixed inset-0 z-[80] bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-modal="true"
            data-app-sheet=""
            className={cn(
              "liquid-glass-sheet fixed inset-x-2 bottom-2 z-[81] mx-auto flex max-h-[85dvh] max-w-md flex-col overflow-hidden rounded-[32px] text-white light:text-neutral-900",
              className,
            )}
            style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.75rem)" }}
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            exit={{ y: "110%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36, mass: 0.9 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 500) {
                void haptic("light");
                onClose();
              }
            }}
          >
            <SheetGlass />
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-white/35 light:bg-black/[0.21]" />
            {title && (
              <div className="flex items-center justify-between px-5 pb-2 pt-3">
                <h2 className="text-[18px] font-semibold tracking-tight">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="liquid-glass-btn grid h-8 w-8 place-items-center rounded-full text-white/85 active:scale-90 light:text-black/85"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )}</>;
}
