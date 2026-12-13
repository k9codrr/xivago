"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";
import { INTEREST_MESSAGE_MAX, QUICK_INTEREST_MESSAGES } from "@/lib/offer-interest";
import { SheetGlass } from "@/components/ui/apple-glass";

interface ShowInterestSheetProps {
  open: boolean;
  onClose: () => void;
  demandId: string;
  summary: string;
  coverUrl?: string | null;
  providerName?: string;
  /** Called after the interest is sent, with the chat it went to. */
  onSent: (conversationId: string) => void;
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?.*)?$/i.test(url);

/**
 * "Show interest" on an offer post, OLX quick-chat style: tap one of the
 * ready-made messages (or type your own) and it goes to the provider's chat
 * together with a preview of this post.
 */
export function ShowInterestSheet({ open, onClose, demandId, summary, coverUrl, providerName, onSent }: ShowInterestSheetProps) {
  const [message, setMessage] = useState<string>(QUICK_INTEREST_MESSAGES[0]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) setMessage(QUICK_INTEREST_MESSAGES[0]);
  }, [open]);

  async function send() {
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/demands/${demandId}/interest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.conversationId) {
        toast.error(data?.error?.message ?? "Could not send your interest.");
        return;
      }
      void haptic("success");
      toast.success(providerName ? `${providerName} got your message` : "Interest sent");
      onSent(data.conversationId as string);
    } catch {
      toast.error("Network error. Try again.");
    } finally {
      setSending(false);
    }
  }

  if (typeof document === "undefined") return null;

  return <>{createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[70] bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            data-app-sheet
            role="dialog"
            aria-label="Show interest"
            className="liquid-glass-sheet fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-[71] mx-auto max-w-md overflow-hidden rounded-[28px]"
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 38 }}
          >
            <SheetGlass />
            <div className="flex items-center justify-between px-5 pb-2 pt-5">
              <h3 className="text-[18px] font-semibold text-white light:text-neutral-900">Show interest</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="liquid-glass-btn rounded-full p-1.5 text-white/80 active:scale-90 light:text-black/80"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* What the provider will see attached to your message */}
            <div className="mx-5 mt-1 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-2.5 ring-1 ring-white/10 light:bg-black/[0.04] light:ring-black/10">
              {coverUrl && !isVideoUrl(coverUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFB547] to-[#F0700F] text-[18px] font-extrabold italic text-white">
                  X
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#FFB547]">Offer</p>
                <p className="line-clamp-2 text-[14px] leading-[18px] text-white/90 light:text-black/90">{summary}</p>
              </div>
            </div>

            <p className="px-5 pb-2 pt-4 text-[13px] text-white/55 light:text-black/55">
              Pick a message{providerName ? ` for ${providerName}` : ""} or write your own
            </p>
            <div className="flex flex-wrap gap-2 px-5">
              {QUICK_INTEREST_MESSAGES.map((q) => {
                const active = message.trim() === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      void haptic("selection");
                      setMessage(q);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium transition active:scale-95",
                      active
                        ? "bg-[#FF9933] text-black shadow-[0_4px_14px_rgba(255,153,51,0.35)]"
                        : "bg-white/[0.08] text-white/85 ring-1 ring-white/12 light:bg-black/5 light:text-black/85 light:ring-black/[0.12]",
                    )}
                  >
                    {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    {q}
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-2 px-5 pb-5 pt-4">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, INTEREST_MESSAGE_MAX))}
                rows={2}
                placeholder="Write a message"
                className="min-h-[50px] flex-1 resize-none rounded-[18px] bg-white/[0.08] px-3.5 py-3 text-[15px] leading-5 text-white outline-none ring-1 ring-white/10 placeholder:text-white/30 focus:ring-[#FF9933] light:bg-black/5 light:text-neutral-900 light:ring-black/10 light:placeholder:text-black/30"
              />
              <button
                type="button"
                onClick={send}
                disabled={sending || !message.trim()}
                aria-label="Send"
                className={cn(
                  "flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full transition active:scale-90",
                  message.trim() ? "bg-[#FF9933] text-black" : "bg-white/[0.08] text-white/30 light:bg-black/5 light:text-black/30",
                )}
              >
                {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )}</>;
}
