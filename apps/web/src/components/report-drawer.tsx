"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Copy, Loader2 } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GENERAL_REPORT_REASONS, type GeneralReportTarget } from "@/lib/validation/report";

const TITLES: Record<GeneralReportTarget, string> = {
  USER: "Report this user",
  MESSAGE: "Report this message",
  COMMUNITY: "Report this community",
  RATING: "Report this rating",
};

const NOTES: Record<GeneralReportTarget, string> = {
  USER: "Your report is anonymous. The user won't know who reported them.",
  MESSAGE:
    "Your report is anonymous. We'll keep a copy of this message and the few before it so our team can review them, even if they're deleted.",
  COMMUNITY: "Your report is anonymous. Our team will review this community.",
  RATING: "Your report is anonymous. The person who wrote this rating won't know who reported it.",
};

interface ReportDrawerProps {
  /** What is reported; null keeps the drawer closed. */
  target: GeneralReportTarget | null;
  targetId: string;
  signedIn: boolean;
  onClose: () => void;
  /** Where to come back to after signing in. */
  returnTo?: string;
}

/**
 * Report sheet for profiles, chat messages, communities and ratings
 * (Apple 1.2 / Google Play UGC: report on every kind of user content). Posts
 * to /api/reports and shows the reference number the user can follow in
 * Settings > My reports. Same look as the demand report drawer.
 */
export function ReportDrawer({ target, targetId, signedIn, onClose, returnTo }: ReportDrawerProps) {
  const router = useRouter();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  const reasons = target ? GENERAL_REPORT_REASONS[target] : [];
  const needsDetails = reason === "Something else";

  function reset() {
    setReason(null);
    setDetails("");
    setReference(null);
  }

  async function submit() {
    if (!target || !reason) return;
    if (!signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(returnTo ?? window.location.pathname)}`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, targetId, reason, details: details.trim() || undefined }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Could not submit your report.");
        return;
      }
      setReference(data.reference);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Drawer
      open={target !== null}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          reset();
        }
      }}
    >
      <DrawerContent className="z-[120] mx-auto max-w-md rounded-t-3xl">
        {reference ? (
          <div className="flex flex-col items-center gap-3 px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-4 text-center">
            <CheckCircle2 className="h-10 w-10 text-brand-500" />
            <DrawerTitle className="text-lg font-bold">Report submitted</DrawerTitle>
            <DrawerDescription>
              Our trust &amp; safety team will review it, usually within 24 hours. Follow it in Settings &gt; My reports, or
              quote this reference if you contact us.
            </DrawerDescription>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(reference).then(() => toast.success("Reference copied"));
              }}
              className="flex items-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5 font-mono text-sm font-semibold dark:bg-neutral-800"
            >
              {reference} <Copy className="h-3.5 w-3.5 text-neutral-500" />
            </button>
            <Button
              className="mt-2 w-full"
              onClick={() => {
                onClose();
                reset();
              }}
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
            <DrawerHeader className="px-0 text-left">
              <DrawerTitle className="text-lg font-bold">{target ? TITLES[target] : "Report"}</DrawerTitle>
              <DrawerDescription>{target ? NOTES[target] : ""}</DrawerDescription>
            </DrawerHeader>

            <div className="space-y-2" role="radiogroup" aria-label="Reason">
              {reasons.map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={reason === r}
                  onClick={() => setReason(r)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm transition",
                    reason === r
                      ? "border-brand-500 bg-brand-500/5 font-semibold"
                      : "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-900",
                  )}
                >
                  {r}
                  <span
                    className={cn(
                      "h-4 w-4 rounded-full border-2",
                      reason === r ? "border-brand-500 bg-brand-500 shadow-[inset_0_0_0_2px_white]" : "border-neutral-300",
                    )}
                  />
                </button>
              ))}
            </div>

            <label className="mt-4 block text-xs font-semibold text-neutral-500" htmlFor="report-details">
              Details {needsDetails ? "(required)" : "(optional)"}
            </label>
            <textarea
              id="report-details"
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="What happened? Add anything that helps us review this."
              className="mt-1.5 w-full resize-none rounded-xl border border-neutral-200 bg-transparent px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-neutral-800"
            />
            <p className="mt-1 text-right text-[11px] text-neutral-400 light:text-neutral-500">{details.length}/500</p>

            <Button
              className="mt-2 w-full"
              variant="destructive"
              disabled={!reason || submitting || (needsDetails && details.trim().length < 5)}
              onClick={submit}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {signedIn ? "Submit report" : "Sign in to report"}
            </Button>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
