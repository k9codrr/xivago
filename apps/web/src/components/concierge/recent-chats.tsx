"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";

/** The user's saved assistant chats, newest first. */

export interface RecentChat {
  id: string;
  title: string;
  updatedAt: string;
}

export function useRecentChats(enabled = true) {
  const [chats, setChats] = useState<RecentChat[] | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/concierge/conversations", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { conversations: RecentChat[] };
      setChats(data.conversations);
    } catch {
      setChats([]);
    }
  }, []);

  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled, refresh]);

  return { chats, refresh };
}

/** "5 min ago", "yesterday", "12 Nov". */
export function timeAgo(iso: string, now = Date.now()): string {
  const ms = now - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  if (h < 48) return "yesterday";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function RecentChatList({
  chats,
  activeId,
  onOpen,
  limit,
  className,
}: {
  chats: RecentChat[];
  activeId?: string | null;
  onOpen: (id: string) => void;
  limit?: number;
  className?: string;
}) {
  const shown = limit ? chats.slice(0, limit) : chats;
  return (
    <ul className={cn("divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/70 light:divide-black/[0.06] light:border-black/10 light:bg-white/70", className)}>
      {shown.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => onOpen(c.id)}
            aria-current={c.id === activeId ? "true" : undefined}
            className={cn(
              "flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-white/5 focus-visible:bg-white/5 focus-visible:outline-none light:hover:bg-black/[0.03] light:focus-visible:bg-black/[0.03]",
              c.id === activeId && "bg-white/[0.04] light:bg-black/[0.02]",
            )}
          >
            <MessageSquareText className="size-4 shrink-0 text-neutral-400 light:text-neutral-500" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] text-white light:text-neutral-900">{c.title || "Untitled chat"}</span>
              <span className="block text-xs text-neutral-400 light:text-neutral-500">{timeAgo(c.updatedAt)}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-neutral-500" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
