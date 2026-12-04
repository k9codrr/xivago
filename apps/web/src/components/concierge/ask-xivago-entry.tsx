"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Sparkles } from "lucide-react";

/** "Ask xivago" box on Home. Sends the question to the full-screen assistant. */
export function AskXivagoEntry() {
  const router = useRouter();
  const [text, setText] = useState("");

  return (
    <form
      role="search"
      aria-label="Ask xivago"
      className="flex items-center gap-2 rounded-2xl border border-white/15 bg-neutral-900/80 p-1.5 pl-3 focus-within:border-brand-400"
      onSubmit={(e) => {
        e.preventDefault();
        const q = text.trim();
        router.push(q ? `/assistant?q=${encodeURIComponent(q)}` : "/assistant");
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
        placeholder="Ask xivago: find a plumber, post a job…"
        className="min-h-11 flex-1 bg-transparent text-[15px] text-white placeholder:text-neutral-400 focus:outline-none"
      />
      <button
        type="submit"
        aria-label={text.trim() ? "Ask" : "Open assistant"}
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <ArrowUp className="size-5" aria-hidden />
      </button>
    </form>
  );
}
