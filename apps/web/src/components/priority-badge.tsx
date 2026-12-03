import { Zap } from "lucide-react";

/**
 * "Featured" badge. Pass the post's `postType` to say what is featured:
 * "Featured offer" for PROMOTE, "Featured request" for REQUIREMENT.
 */
export function PriorityBadge({ postType }: { postType?: "PROMOTE" | "REQUIREMENT" | null } = {}) {
  const label =
    postType === "PROMOTE" ? "Featured offer" : postType === "REQUIREMENT" ? "Featured request" : "Featured";
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-priority-400/15 px-2 py-0.5 text-xs font-bold text-priority-600">
      <Zap className="h-3 w-3 fill-priority-500 text-priority-500" />
      {label}
    </span>
  );
}
