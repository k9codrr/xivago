"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, Briefcase, FilePlus2, History, Loader2, Megaphone, MoreHorizontal, RotateCcw, Search, ShieldCheck, Sparkles, Square, SquarePen, Trash2, WifiOff, X, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ComposerTextarea } from "@/components/ui/composer-textarea";
import { DraftCard } from "@/components/concierge/draft-card";
import { MicButton, useSpeechSupported, type VoiceLang } from "@/components/concierge/mic-button";
import { PostResultCard, ProviderResultCard } from "@/components/concierge/result-cards";
import { useConciergeChat, type ChatLocation, type ChatMessage } from "@/components/concierge/use-concierge-chat";
import { RecentChatList, useRecentChats } from "@/components/concierge/recent-chats";
import { CHAT_MODE_INFO, CHAT_MODES, type ChatMode } from "@/lib/concierge/modes";
import type { UiPart } from "@/lib/concierge/schemas";
import { useUserLocation } from "@/lib/user-location";
import { cn } from "@/lib/utils";

interface Chip {
  label: string;
  prompt: string;
}

const FALLBACK_CHIPS: Chip[] = [];

const MODE_ICONS: Record<ChatMode, LucideIcon> = { find: Search, work: Briefcase, request: FilePlus2, offer: Megaphone };

/** The four things people come here to do. Picking one tells the assistant exactly what to do with the next message. */
function ModePicker({ mode, onChange, disabled }: { mode: ChatMode | null; onChange: (m: ChatMode | null) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="What do you want to do?" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
      {CHAT_MODES.map((m) => {
        const Icon = MODE_ICONS[m];
        const on = mode === m;
        return (
          <button
            key={m}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(on ? null : m)}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50",
              on ? "border-white bg-white text-black light:border-neutral-900 light:bg-neutral-900 light:text-white" : "border-white/15 text-neutral-200 hover:bg-white/5 light:border-black/15 light:text-neutral-800 light:hover:bg-black/[0.03]",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {CHAT_MODE_INFO[m].label}
          </button>
        );
      })}
    </div>
  );
}

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

/** Plain text with paragraphs. Model text is never rendered as HTML. */
function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
      {text
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </div>
  );
}

function Part({
  part,
  location,
  onDraftChange,
  onRetry,
}: {
  part: UiPart;
  location: ChatLocation | null;
  onDraftChange: Parameters<typeof DraftCard>[0]["onChange"];
  onRetry?: () => void;
}) {
  switch (part.type) {
    case "text":
      return <Prose text={part.text} />;
    case "posts":
      return part.items.length === 0 ? null : (
        <div className="space-y-2">
          {part.items.map((p) => (
            <PostResultCard key={p.id} post={p} />
          ))}
        </div>
      );
    case "providers":
      return part.items.length === 0 ? null : (
        <div className="space-y-2">
          {part.items.map((p) => (
            <ProviderResultCard key={p.id} provider={p} />
          ))}
        </div>
      );
    case "draft":
      return <DraftCard draft={part.draft} location={location} onChange={onDraftChange} />;
    case "error":
      return (
        <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-100">
          <p>{part.message}</p>
          {part.retryable && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/20 px-3 font-semibold text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:border-black/20 light:text-neutral-900 light:hover:bg-black/[0.03]"
            >
              <RotateCcw className="size-4" aria-hidden /> Try again
            </button>
          )}
        </div>
      );
  }
}

function Bubble({
  message,
  location,
  onDraftChange,
  onRetry,
  live,
  activity,
}: {
  message: ChatMessage;
  location: ChatLocation | null;
  onDraftChange: Parameters<typeof DraftCard>[0]["onChange"];
  onRetry: () => void;
  live: boolean;
  activity: string | null;
}) {
  if (message.role === "user") {
    const text = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    return (
      <li className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-white">
          <span className="sr-only">You said: </span>
          <Prose text={text} />
        </div>
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-2 text-neutral-100 light:text-neutral-900">
      <span className="sr-only">xivago assistant:</span>
      {message.parts.map((part, i) => (
        <Part key={i} part={part} location={location} onDraftChange={onDraftChange} onRetry={onRetry} />
      ))}
      {live && activity && (
        <p className="flex items-center gap-2 text-sm text-neutral-300 light:text-neutral-700">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {activity}
        </p>
      )}
    </li>
  );
}

export function ConciergeChat({
  initialQuery,
  initialConversationId,
  initialMode,
  variant = "page",
  onClose,
}: {
  initialQuery?: string;
  initialConversationId?: string;
  initialMode?: ChatMode;
  /** "sheet": fills the Ask xivago sheet (components/concierge/ask-xivago-sheet.tsx) and closes with onClose. */
  variant?: "page" | "sheet";
  onClose?: () => void;
}) {
  const saved = useUserLocation();
  const location: ChatLocation | null = saved ? { lat: saved.lat, lng: saved.lng, label: saved.name } : null;
  const chat = useConciergeChat({ initialConversationId, location });
  const online = useOnline();
  const speech = useSpeechSupported();

  const [input, setInput] = useState("");
  const [chips, setChips] = useState<Chip[] | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-IN");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<ChatMode | null>(initialMode ?? null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const recent = useRecentChats();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const sentInitial = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/concierge/status")
      .then((r) => (r.ok ? (r.json() as Promise<{ enabled: boolean; chips: Chip[] }>) : null))
      .then((data) => {
        // Posting has its own buttons now, so only the "find" suggestions are shown as chips.
        const find = (data?.chips ?? []).filter((c) => !/^post /i.test(c.label));
        if (!cancelled) setChips(find.length ? find : FALLBACK_CHIPS);
      })
      .catch(() => {
        if (!cancelled) setChips(FALLBACK_CHIPS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // "Ask xivago" on Home hands its question (and mode) over in ?q= and ?mode=.
  useEffect(() => {
    if (sentInitial.current || !initialQuery?.trim() || chat.loadingHistory) return;
    sentInitial.current = true;
    void chat.send(initialQuery, { mode: initialMode });
  }, [initialQuery, initialMode, chat]);

  // A mode picked on Home without text: ready to type.
  useEffect(() => {
    if (initialMode && !initialQuery) inputRef.current?.focus();
  }, [initialMode, initialQuery]);

  // The recent list should include the chat that just got its first reply.
  useEffect(() => {
    if (chat.status === "idle" && chat.conversationId) void recent.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh after each finished turn only
  }, [chat.status, chat.conversationId]);

  // Keep the newest message in view while it streams.
  const lastParts = chat.messages[chat.messages.length - 1]?.parts;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [chat.messages.length, lastParts, chat.activity]);

  const streaming = chat.status === "streaming";
  const canSend = input.trim().length > 0 && !streaming && online;

  const submit = (text = input, sendMode: ChatMode | null = mode) => {
    if (!text.trim() || streaming) return;
    if (!online) {
      toast.error("You're offline. Reconnect to send.");
      return;
    }
    setInput("");
    void chat.send(text, { mode: sendMode ?? undefined });
    inputRef.current?.focus();
  };

  const pickMode = (m: ChatMode | null) => {
    setMode(m);
    inputRef.current?.focus();
  };

  const newChat = () => {
    setMenuOpen(false);
    setHistoryOpen(false);
    chat.reset();
    setMode(null);
    inputRef.current?.focus();
  };

  const openChat = (id: string) => {
    setHistoryOpen(false);
    setMenuOpen(false);
    setMode(null);
    if (id !== chat.conversationId || chat.messages.length === 0) void chat.open(id);
  };

  const clearHistory = async () => {
    setMenuOpen(false);
    if (!window.confirm("Delete all your assistant chats? Your posts and drafts stay as they are.")) return;
    const res = await fetch("/api/concierge/conversations", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      toast.error("Couldn't clear history. Please try again.");
      return;
    }
    chat.reset();
    setMode(null);
    void recent.refresh();
    toast.success("Chat history cleared");
  };

  const empty = chat.messages.length === 0 && !chat.loadingHistory;

  const menu = (
    <div className="relative">
      <button
        type="button"
        aria-label="Chat options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-900 light:hover:bg-black/[0.06]"
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {menuOpen && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 py-1 shadow-xl light:border-black/10 light:bg-white">
          <button role="menuitem" type="button" onClick={newChat} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-white/5 light:hover:bg-black/[0.03]">
            <SquarePen className="size-4" aria-hidden /> New chat
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setHistoryOpen(true);
              void recent.refresh();
            }}
            className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-white/5 light:hover:bg-black/[0.03]"
          >
            <History className="size-4" aria-hidden /> Recent chats
          </button>
          <button role="menuitem" type="button" onClick={clearHistory} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm text-red-300 hover:bg-white/5 light:hover:bg-black/[0.03]">
            <Trash2 className="size-4" aria-hidden /> Clear history
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className={cn("flex flex-col bg-black text-white light:bg-neutral-50 light:text-neutral-900", variant === "sheet" ? "h-full" : "h-dvh")}>
      {variant === "sheet" ? (
        <div className="relative flex shrink-0 items-center justify-between border-b border-white/10 px-2 pb-1.5 pt-2 light:border-black/10">
          <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-white/25 light:bg-black/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="mt-1.5 grid size-11 place-items-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-900 light:hover:bg-black/[0.06]"
          >
            <X className="size-5" aria-hidden />
          </button>
          <h2 className="mt-1.5 text-[17px] font-semibold tracking-tight">Ask xivago</h2>
          <div className="mt-1.5">{menu}</div>
        </div>
      ) : (
        <PageHeader title="Ask xivago" fallbackHref="/" className="border-b border-white/10 light:border-black/10" action={menu} />
      )}

      {!online && (
        <p role="status" className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-sm text-amber-100">
          <WifiOff className="size-4" aria-hidden /> You&apos;re offline. Messages will send once you reconnect.
        </p>
      )}

      {/* Screen readers hear finished replies and progress, not every streamed word. */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {streaming ? (chat.activity ?? "") : chat.announcement}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {chat.loadingHistory && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-300 light:text-neutral-700">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your chat…
          </p>
        )}

        {empty && (
          <div className="mx-auto max-w-md pt-6">
            <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-brand-600/20 text-brand-300">
              <Sparkles className="size-6" />
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight">What do you need?</h2>
            <p className="mt-2 text-[15px] text-neutral-300 light:text-neutral-700">
              Ask in English, Hindi or Hinglish. Pick what you want to do, or just type. Nothing gets posted until you confirm.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2" role="group" aria-label="What do you want to do?">
              {CHAT_MODES.map((m) => {
                const Icon = MODE_ICONS[m];
                const on = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickMode(on ? null : m)}
                    className={cn(
                      "flex min-h-16 items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                      on ? "border-white bg-white text-black light:border-neutral-900 light:bg-neutral-900 light:text-white" : "border-white/10 bg-neutral-900/70 text-white hover:bg-white/5 light:border-black/10 light:bg-white/70 light:text-neutral-900 light:hover:bg-black/[0.03]",
                    )}
                  >
                    <Icon className={cn("size-5 shrink-0", on ? "text-black" : "text-brand-300")} aria-hidden />
                    {CHAT_MODE_INFO[m].label}
                  </button>
                );
              })}
            </div>

            {recent.chats && recent.chats.length > 0 && (
              <section className="mt-7" aria-labelledby="continue-heading">
                <div className="mb-2 flex items-center justify-between">
                  <h3 id="continue-heading" className="text-sm font-semibold text-neutral-200 light:text-neutral-800">
                    Continue where you left off
                  </h3>
                  {recent.chats.length > 3 && (
                    <button type="button" onClick={() => setHistoryOpen(true)} className="min-h-11 px-2 text-sm font-medium text-brand-300">
                      See all
                    </button>
                  )}
                </div>
                <RecentChatList chats={recent.chats} limit={3} onOpen={openChat} />
              </section>
            )}

            {(chips ?? []).length > 0 && (
              <ul className="mt-7 flex flex-wrap gap-2" aria-label="Suggestions">
                {(chips ?? []).map((c) => (
                  <li key={c.label}>
                    <button
                      type="button"
                      onClick={() => submit(c.prompt, null)}
                      disabled={!online}
                      className="min-h-11 rounded-full border border-white/15 px-4 text-sm text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 light:border-black/15 light:text-neutral-900 light:hover:bg-black/[0.03]"
                    >
                      {c.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <ol className="mx-auto flex max-w-2xl flex-col gap-5" aria-label="Conversation">
          {chat.messages.map((m, i) => (
            <Bubble
              key={m.id}
              message={m}
              location={location}
              onDraftChange={chat.replaceDraft}
              onRetry={() => chat.retry(m.id)}
              live={streaming && i === chat.messages.length - 1}
              activity={chat.activity}
            />
          ))}
        </ol>
        <div ref={endRef} />
      </div>

      <form
        className="border-t border-white/10 bg-black px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2 light:border-black/10 light:bg-neutral-50"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {!empty && (
          <div className="mx-auto max-w-2xl">
            <ModePicker mode={mode} onChange={pickMode} disabled={streaming} />
          </div>
        )}
        <p className="mx-auto mb-2 flex max-w-2xl items-center gap-1.5 text-xs text-neutral-400 light:text-neutral-500">
          <ShieldCheck className="size-3.5" aria-hidden /> Answers come from xivago posts. Check details before you pay anyone.
        </p>
        <div className="mx-auto flex max-w-2xl items-end gap-1 rounded-3xl border border-white/15 bg-neutral-900 p-1.5 focus-within:border-brand-400 light:border-black/15 light:bg-white">
          <label htmlFor="concierge-input" className="sr-only">
            Message xivago
          </label>
          <ComposerTextarea
            id="concierge-input"
            ref={inputRef}
            value={input}
            onValueChange={setInput}
            onSubmit={() => submit()}
            maxLength={2000}
            maxRows={5}
            placeholder={mode ? CHAT_MODE_INFO[mode].placeholder : "e.g. Noida mein GST ke liye CA chahiye"}
            className="min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] text-white placeholder:text-neutral-500 focus:outline-none light:text-neutral-900"
          />
          {speech && (
          <button
            type="button"
            onClick={() => setVoiceLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
            aria-label={`Voice language: ${voiceLang === "hi-IN" ? "Hindi" : "English"}. Tap to switch.`}
            className="grid size-11 shrink-0 place-items-center rounded-full text-xs font-semibold text-neutral-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-700 light:hover:bg-black/[0.06]"
          >
            {voiceLang === "hi-IN" ? "हि" : "EN"}
          </button>
          )}
          <MicButton
            lang={voiceLang}
            disabled={streaming}
            onTranscript={(text, final) => {
              setInput(text);
              if (final) inputRef.current?.focus();
            }}
            onError={(message) => toast.error(message)}
          />
          {streaming ? (
            <button
              type="button"
              onClick={chat.stop}
              aria-label="Stop"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:bg-neutral-900 light:text-white"
            >
              <Square className="size-4 fill-current" aria-hidden />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                canSend ? "bg-white text-black light:bg-neutral-900 light:text-white" : "bg-white/10 text-neutral-400 light:bg-black/[0.06] light:text-neutral-500",
              )}
            >
              <ArrowUp className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </form>

      {historyOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="history-title" className="fixed inset-0 z-[60] flex flex-col bg-black light:bg-neutral-50">
          <div className="flex items-center justify-between border-b border-white/10 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] light:border-black/10">
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close recent chats"
              autoFocus
              className="grid size-11 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:hover:bg-black/[0.06]"
            >
              <X className="size-5" aria-hidden />
            </button>
            <h2 id="history-title" className="text-[17px] font-semibold">
              Recent chats
            </h2>
            <button
              type="button"
              onClick={newChat}
              aria-label="New chat"
              className="grid size-11 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:hover:bg-black/[0.06]"
            >
              <SquarePen className="size-5" aria-hidden />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4" onKeyDown={(e) => e.key === "Escape" && setHistoryOpen(false)}>
            {recent.chats === null ? (
              <p className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-300 light:text-neutral-700">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
              </p>
            ) : recent.chats.length === 0 ? (
              <p className="py-10 text-center text-sm text-neutral-300 light:text-neutral-700">No saved chats yet.</p>
            ) : (
              <RecentChatList className="mx-auto max-w-2xl" chats={recent.chats} activeId={chat.conversationId} onOpen={openChat} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
