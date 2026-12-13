"use client";

import { useState } from "react";
import { useAskXivago } from "@/components/concierge/ask-xivago-sheet";
import { ArrowUp, Briefcase, FilePlus2, History, Megaphone, Search, Sparkles, type LucideIcon } from "lucide-react";
import { timeAgo, useRecentChats } from "@/components/concierge/recent-chats";
import { CHAT_MODE_INFO, CHAT_MODES, type ChatMode } from "@/lib/concierge/modes";
import { cn } from "@/lib/utils";

const MODE_ICONS: Record<ChatMode, LucideIcon> = { find: Search, work: Briefcase, request: FilePlus2, offer: Megaphone };

/**
 * "Ask xivago" on Home: type a question, optionally pick what you want to do
 * (find help, find work, post a request, post an offer), or carry on with
 * your last chat.
 */
export function AskXivagoEntry() {
  const { openAskXivago } = useAskXivago();
  const [text, setText] = useState("");
  const [mode, setMode] = useState<ChatMode | null>(null);
  const { chats } = useRecentChats();
  const last = chats?.[0];

  const go = () => {
    const q = text.trim();
    if (q || mode) {
      openAskXivago({ q: q || undefined, mode: mode ?? undefined });
      setText("");
      setMode(null);
      return;
    }
    // No text and no mode: carry on with a chat used in the last day, like /assistant does.
    const recent = last && Date.now() - new Date(last.updatedAt).getTime() < 24 * 60 * 60 * 1000;
    openAskXivago(recent ? { c: last.id } : {});
  };

  return (
    <section aria-label="Ask xivago" data-tour="concierge" className="rounded-3xl border border-white/10 bg-neutral-900/60 p-3 light:border-black/10 light:bg-white/60">
      <form
        role="search"
        className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black p-1.5 pl-3 focus-within:border-brand-400 light:border-black/15 light:bg-neutral-50"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <Sparkles className="size-5 shrink-0 text-brand-300" aria-hidden />
        <label htmlFor="ask-xivago" className="sr-only">
          Ask xivago
        </label>
        <input
          id="ask-xivago"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
          enterKeyHint="send"
          autoComplete="off"
          placeholder={mode ? CHAT_MODE_INFO[mode].placeholder : "Ask xivago: find a plumber, post a job…"}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-[15px] text-white placeholder:text-neutral-400 focus:outline-none light:text-neutral-900 light:placeholder:text-neutral-500"
        />
        <button
          type="submit"
          aria-label={text.trim() ? "Ask" : mode ? CHAT_MODE_INFO[mode].label : "Open assistant"}
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:bg-neutral-900 light:text-white"
        >
          <ArrowUp className="size-5" aria-hidden />
        </button>
      </form>

      <div role="group" aria-label="What do you want to do?" className="no-scrollbar -mx-3 mt-2.5 flex gap-2 overflow-x-auto px-3">
        {CHAT_MODES.map((m) => {
          const Icon = MODE_ICONS[m];
          const on = mode === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              onClick={() => setMode(on ? null : m)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                on ? "border-white bg-white text-black light:border-neutral-900 light:bg-neutral-900 light:text-white" : "border-white/15 text-neutral-200 hover:bg-white/5 light:border-black/15 light:text-neutral-800 light:hover:bg-black/[0.03]",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {CHAT_MODE_INFO[m].label}
            </button>
          );
        })}
      </div>

      {last && (
        <button
          type="button"
          onClick={() => openAskXivago({ c: last.id })}
          className="mt-2 flex min-h-11 w-full items-center text-left gap-2 rounded-xl px-1 text-sm text-neutral-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-700 light:hover:text-neutral-900"
        >
          <History className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            Continue: <span className="text-white light:text-neutral-900">{last.title || "your last chat"}</span>
          </span>
          <span className="shrink-0 text-xs text-neutral-400 light:text-neutral-500">{timeAgo(last.updatedAt)}</span>
        </button>
      )}
    </section>
  );
}
