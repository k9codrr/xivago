"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { ArrowUp, Briefcase, FilePlus2, History, Loader2, Megaphone, MoreHorizontal, RotateCcw, Search, ShieldCheck, Square, SquarePen, Trash2, WifiOff, X, type LucideIcon } from "lucide-react";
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
const MODE_TINT: Record<ChatMode, string> = { find: "text-sky-400", work: "text-amber-400", request: "text-emerald-400", offer: "text-pink-400" };

/** The four things people come here to do. Picking one tells the assistant exactly what to do with the next message. */
function ModePicker({ mode, onChange, disabled }: { mode: ChatMode | null; onChange: (m: ChatMode | null) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="What do you want to do?" className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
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
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50",
              on
                ? "bg-[#5B45E8]/25 text-[#CBBEFF] light:bg-[#5B45E8]/12 light:text-[#3B1D96]"
                : "text-neutral-300 hover:bg-white/[0.06] light:text-neutral-600 light:hover:bg-black/[0.04]",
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

/** The assistant's mark: a four-point star in the Dusk violet. */
function Spark({ className, spinning }: { className?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn(className, spinning && "animate-[spin_2.4s_linear_infinite]")}>
      <defs>
        <linearGradient id="xv-spark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8E7CF0" />
          <stop offset="55%" stopColor="#5B45E8" />
          <stop offset="100%" stopColor="#E77FB3" />
        </linearGradient>
      </defs>
      <path
        fill="url(#xv-spark)"
        d="M12 1.5c.6 4.9 2.9 8.6 10.5 10.5-7.6 1.9-9.9 5.6-10.5 10.5-.6-4.9-2.9-8.6-10.5-10.5C9.1 10.1 11.4 6.4 12 1.5Z"
      />
    </svg>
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
        <div className="max-w-[85%] rounded-[22px] rounded-tr-md bg-neutral-800 px-4 py-2.5 text-white light:bg-neutral-200/80 light:text-neutral-900">
          <span className="sr-only">You said: </span>
          <Prose text={text} />
        </div>
      </li>
    );
  }
  return (
    <li className="flex gap-3 text-neutral-100 light:text-neutral-900">
      <Spark className="mt-0.5 size-6 shrink-0" spinning={live} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="sr-only">xivago assistant:</span>
        {message.parts.map((part, i) => (
          <Part key={i} part={part} location={location} onDraftChange={onDraftChange} onRetry={onRetry} />
        ))}
        {live && activity && (
          <p className="flex items-center gap-2 text-sm text-neutral-400 light:text-neutral-600">
            <span className="animate-pulse">{activity}</span>
          </p>
        )}
      </div>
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
  const { data: session } = useSession();
  const firstName = (session?.user?.name ?? "").trim().split(/\s+/)[0] ?? "";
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
    <div className={cn("flex flex-col bg-[#0E0D12] text-white light:bg-white light:text-neutral-900", variant === "sheet" ? "h-full" : "h-dvh")}>
      {variant === "sheet" ? (
        <div className="relative flex shrink-0 items-center justify-between px-2 pb-1 pt-2">
          <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-9 -translate-x-1/2 rounded-full bg-white/20 light:bg-black/15" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="mt-1.5 grid size-11 place-items-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-900 light:hover:bg-black/[0.06]"
          >
            <X className="size-5" aria-hidden />
          </button>
          <h2 className="mt-1.5 flex items-center gap-1.5 text-[17px] font-semibold tracking-tight">
            <Spark className="size-[18px]" /> Ask xivago
          </h2>
          <div className="mt-1.5 flex items-center">
            {!empty && (
              <button
                type="button"
                onClick={newChat}
                aria-label="New chat"
                className="grid size-11 place-items-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-900 light:hover:bg-black/[0.06]"
              >
                <SquarePen className="size-5" aria-hidden />
              </button>
            )}
            {menu}
          </div>
        </div>
      ) : (
        <PageHeader title="Ask xivago" fallbackHref="/" action={menu} />
      )}

      {!online && (
        <p role="status" className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-sm text-amber-100 light:text-amber-800">
          <WifiOff className="size-4" aria-hidden /> You&apos;re offline. Messages will send once you reconnect.
        </p>
      )}

      {/* Screen readers hear finished replies and progress, not every streamed word. */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {streaming ? (chat.activity ?? "") : chat.announcement}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {chat.loadingHistory && (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-300 light:text-neutral-700">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your chat…
          </p>
        )}

        {empty && (
          <div className="mx-auto max-w-md pt-[8vh]">
            <p className="flex items-center gap-2 text-[22px] font-medium tracking-tight text-neutral-400 light:text-neutral-500">
              <Spark className="size-6" /> {firstName ? `Hi ${firstName}` : "Hi there"}
            </p>
            <h2 className="mt-1 text-[32px] font-semibold leading-[1.15] tracking-[-0.025em]">Where should we start?</h2>

            <div className="mt-7 flex flex-col items-start gap-2" role="group" aria-label="What do you want to do?">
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
                      "inline-flex min-h-11 items-center gap-2.5 rounded-full px-4 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                      on
                        ? "bg-[#5B45E8]/25 text-[#E4DEFF] ring-1 ring-inset ring-[#8E7CF0]/50 light:bg-[#5B45E8]/12 light:text-[#2A1470]"
                        : "bg-white/[0.06] text-neutral-100 hover:bg-white/[0.1] light:bg-neutral-100 light:text-neutral-800 light:hover:bg-neutral-200/70",
                    )}
                  >
                    <Icon className={cn("size-[18px] shrink-0", MODE_TINT[m])} aria-hidden />
                    {CHAT_MODE_INFO[m].label}
                  </button>
                );
              })}
              {(chips ?? []).map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => submit(c.prompt, null)}
                  disabled={!online}
                  className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-white/[0.06] px-4 text-[15px] font-medium text-neutral-100 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 light:bg-neutral-100 light:text-neutral-800 light:hover:bg-neutral-200/70"
                >
                  <Search className="size-[18px] shrink-0 text-neutral-400" aria-hidden />
                  {c.label}
                </button>
              ))}
            </div>

            {recent.chats && recent.chats.length > 0 && (
              <section className="mt-9" aria-labelledby="continue-heading">
                <div className="mb-1 flex items-center justify-between">
                  <h3 id="continue-heading" className="text-[14px] font-medium text-neutral-400 light:text-neutral-500">
                    Recent
                  </h3>
                  {recent.chats.length > 3 && (
                    <button type="button" onClick={() => setHistoryOpen(true)} className="min-h-11 px-2 text-sm font-medium text-[#B8A9FF] light:text-[#4B27B8]">
                      See all
                    </button>
                  )}
                </div>
                <RecentChatList chats={recent.chats} limit={3} onOpen={openChat} />
              </section>
            )}
          </div>
        )}

        <ol className="mx-auto flex max-w-2xl flex-col gap-6" aria-label="Conversation">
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

      {/* Composer: one rounded card, text on top and tools underneath. Sits above
          the home indicator; the bottom nav is hidden or covered on this screen. */}
      <form
        className="shrink-0 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mx-auto max-w-2xl rounded-[28px] bg-neutral-900 p-2 ring-1 ring-inset ring-white/[0.08] transition-shadow focus-within:ring-[#8E7CF0]/60 light:bg-neutral-100 light:ring-black/[0.06]">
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
            placeholder={mode ? CHAT_MODE_INFO[mode].placeholder : "Ask xivago"}
            className="min-h-11 w-full resize-none bg-transparent px-3 pb-1 pt-2.5 text-[16px] text-white placeholder:text-neutral-500 focus:outline-none light:text-neutral-900"
          />
          <div className="flex items-center gap-1">
            <ModePicker mode={mode} onChange={pickMode} disabled={streaming} />
            {speech && (
              <button
                type="button"
                onClick={() => setVoiceLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
                aria-label={`Voice language: ${voiceLang === "hi-IN" ? "Hindi" : "English"}. Tap to switch.`}
                className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold text-neutral-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:text-neutral-700 light:hover:bg-black/[0.06]"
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
                className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 light:bg-neutral-900 light:text-white"
              >
                <Square className="size-3.5 fill-current" aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send"
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400",
                  canSend ? "bg-[#5B45E8] text-white" : "bg-white/[0.08] text-neutral-500 light:bg-black/[0.06] light:text-neutral-400",
                )}
              >
                <ArrowUp className="size-5" aria-hidden />
              </button>
            )}
          </div>
        </div>
        <p className="mx-auto mt-2 flex max-w-2xl items-center justify-center gap-1.5 text-center text-[11.5px] text-neutral-500">
          <ShieldCheck className="size-3.5 shrink-0" aria-hidden /> Answers come from xivago posts. Check details before you pay anyone.
        </p>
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
