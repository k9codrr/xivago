"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/format-count";

/** The reaction a heart tap records. Older emoji reactions still count as a like. */
export const LIKE_EMOJI = "❤️";

interface ReactionBarProps {
  /** Kept for callers that pass per-emoji counts; only the total is shown. */
  counts?: Record<string, number>;
  total: number;
  myReaction: string | null;
  onReact: (emoji: string) => void;
  onRemove: () => void;
  /** Icon size in px. */
  size?: number;
  className?: string;
  countClassName?: string;
}

/** Heart like toggle: tap fills it red (with its count), tap again to unlike. */
export function ReactionBar({ total, myReaction, onReact, onRemove, size = 18, className, countClassName }: ReactionBarProps) {
  const liked = Boolean(myReaction);
  // Bumped on every like so the heart replays its pop.
  const [popKey, setPopKey] = useState(0);

  return (
    <button
      type="button"
      aria-label={liked ? "Unlike" : "Like"}
      aria-pressed={liked}
      onClick={() => {
        if (liked) {
          onRemove();
        } else {
          setPopKey((k) => k + 1);
          onReact(LIKE_EMOJI);
        }
      }}
      className={cn(
        "flex items-center gap-1.5 transition-colors",
        liked ? "text-[#FF3040]" : "text-neutral-400 hover:text-[#FF3040] light:text-neutral-500",
        className,
      )}
    >
      <motion.span
        key={popKey}
        initial={popKey > 0 ? { scale: 0.55 } : false}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 700, damping: 14 }}
        className="flex"
      >
        <Heart style={{ width: size, height: size }} className={cn(liked && "fill-current")} strokeWidth={liked ? 1.5 : 2} />
      </motion.span>
      {total > 0 && <span className={cn("text-xs tabular-nums", countClassName)}>{formatCount(total)}</span>}
    </button>
  );
}
