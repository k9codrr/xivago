"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import type { ChatMode } from "@/lib/concierge/modes";

// Loaded on first open, so the chat isn't in every page's bundle.
const ConciergeChat = dynamic(() => import("@/components/concierge/concierge-chat").then((m) => m.ConciergeChat), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center bg-black light:bg-neutral-50">
      <Loader2 className="size-6 animate-spin text-white/50 light:text-black/40" aria-label="Loading" />
    </div>
  ),
});

export interface AskXivagoRequest {
  /** Start a new chat with this question. */
  q?: string;
  /** Start a new chat in this mode. */
  mode?: ChatMode;
  /** Reopen this saved chat. */
  c?: string;
}

const AskXivagoContext = createContext<{ openAskXivago: (request?: AskXivagoRequest) => void }>({
  openAskXivago: () => {},
});

export const useAskXivago = () => useContext(AskXivagoContext);

const SPRING = { type: "spring", stiffness: 340, damping: 34, mass: 0.9 } as const;

/**
 * Ask xivago as a sheet over the current page: it springs up from the bottom
 * (and settles from a slight scale), the page dims behind it, and the close
 * button, a tap outside or Escape sends it back down. /assistant stays as the
 * full-page version for direct links.
 */
export function AskXivagoProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<AskXivagoRequest | null>(null);
  const [session, setSession] = useState(0);

  const openAskXivago = useCallback((next: AskXivagoRequest = {}) => {
    setRequest(next);
    setSession((n) => n + 1); // a fresh chat screen for each opening
  }, []);
  const close = useCallback(() => setRequest(null), []);
  const open = request !== null;

  // Lock the page behind and close on Escape.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <AskXivagoContext.Provider value={{ openAskXivago }}>
      {children}
      <AnimatePresence>
        {request && (
          <>
            <motion.div
              key="ask-backdrop"
              aria-hidden
              data-glass-skip=""
              className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[6px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={close}
            />
            <motion.div
              key="ask-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Ask xivago"
              data-glass-skip=""
              className="fixed inset-x-0 bottom-0 top-[max(env(safe-area-inset-top),0.75rem)] z-[71] mx-auto max-w-md origin-bottom overflow-hidden rounded-t-[28px] shadow-[0_-20px_60px_rgb(0_0_0/0.5)] ring-1 ring-white/10 light:ring-black/10"
              initial={{ y: "100%", scale: 0.94 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: "100%", scale: 0.96, transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } }}
              transition={SPRING}
            >
              <ConciergeChat
                key={session}
                variant="sheet"
                onClose={close}
                initialQuery={request.q}
                initialMode={request.mode}
                initialConversationId={request.c}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </AskXivagoContext.Provider>
  );
}
