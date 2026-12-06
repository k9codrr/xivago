import { Zap } from "lucide-react";
import { PAID_PLACEMENT } from "@/lib/disclaimers";

/**
 * "Featured · Paid placement" badge on boosted posts (disclaimer #15: paid
 * placement must be labelled wherever it shows). `postType` is kept for
 * callers and screen readers.
 */
export function PriorityBadge({ postType }: { postType?: "PROMOTE" | "REQUIREMENT" | null } = {}) {
  const what = postType === "PROMOTE" ? "offer" : postType === "REQUIREMENT" ? "request" : "post";
  return (
    <span
      aria-label={`Featured ${what}, ${PAID_PLACEMENT.toLowerCase()}`}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-priority-400/15 px-2 py-0.5 text-xs font-bold text-priority-600"
    >
      <Zap className="h-3 w-3 fill-priority-500 text-priority-500" />
      Featured<span className="font-medium opacity-80">· {PAID_PLACEMENT}</span>
    </span>
  );
}
