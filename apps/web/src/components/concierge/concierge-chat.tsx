"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowUp, Loader2, MoreHorizontal, RotateCcw, ShieldCheck, Sparkles, Square, SquarePen, Trash2, WifiOff } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ComposerTextarea } from "@/components/ui/composer-textarea";
import { DraftCard } from "@/components/concierge/draft-card";
import { MicButton, useSpeechSupported, type VoiceLang } from "@/components/concierge/mic-button";
import { PostResultCard, ProviderResultCard } from "@/components/concierge/result-cards";
import { useConciergeChat, type ChatLocation, type ChatMessage } from "@/components/concierge/use-concierge-chat";
import type { UiPart } from "@/lib/concierge/schemas";
import { useUserLocation } from "@/lib/user-location";
import { cn } from "@/lib/utils";

interface Chip {
  label: string;
  prompt: string;
}

const FALLBACK_CHIPS: Chip[] = [
  { label: "Post a request", prompt: "Help me post a request" },
  { label: "Post an offer", prompt: "Help me post an offer for my service" },
];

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
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/20 px-3 font-semibold text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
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
    <li className="flex flex-col gap-2 text-neutral-100">
      <span className="sr-only">xivago assistant:</span>
      {message.parts.map((part, i) => (
        <Part key={i} part={part} location={location} onDraftChange={onDraftChange} onRetry={onRetry} />
      ))}
      {live && activity && (
        <p className="flex items-center gap-2 text-sm text-neutral-300">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {activity}
        </p>
      )}
    </li>
  );
}

export function ConciergeChat({ initialQuery, initialConversationId }: { initialQuery?: string; initialConversationId?: string }) {
  const router = useRouter();
  const saved = useUserLocation();
  const location: ChatLocation | null = saved ? { lat: saved.lat, lng: saved.lng, label: saved.name } : null;
  const chat = useConciergeChat({ initialConversationId, location });
  const online = useOnline();
  const speech = useSpeechSupported();

  const [input, setInput] = useState("");
  const [chips, setChips] = useState<Chip[] | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-IN");
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const sentInitial = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/concierge/status")
      .then((r) => (r.ok ? (r.json() as Promise<{ enabled: boolean; chips: Chip[] }>) : null))
      .then((data) => {
        if (!cancelled) setChips(data?.chips.length ? data.chips : FALLBACK_CHIPS);
      })
      .catch(() => {
        if (!cancelled) setChips(FALLBACK_CHIPS);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // "Ask xivago" on Home hands its question over in ?q=.
  useEffect(() => {
    if (sentInitial.current || !initialQuery?.trim() || chat.loadingHistory) return;
    sentInitial.current = true;
    void chat.send(initialQuery);
    router.replace("/assistant", { scroll: false });
  }, [initialQuery, chat, router]);

  // Keep the newest message in view while it streams.
  const lastParts = chat.messages[chat.messages.length - 1]?.parts;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [chat.messages.length, lastParts, chat.activity]);

  const streaming = chat.status === "streaming";
  const canSend = input.trim().length > 0 && !streaming && online;

  const submit = (text = input) => {
    if (!text.trim() || streaming) return;
    if (!online) {
      toast.error("You're offline. Reconnect to send.");
      return;
    }
    setInput("");
    void chat.send(text);
    inputRef.current?.focus();
  };

  const newChat = () => {
    setMenuOpen(false);
    chat.reset();
    router.replace("/assistant", { scroll: false });
    inputRef.current?.focus();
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
    router.replace("/assistant", { scroll: false });
    toast.success("Chat history cleared");
  };

  const empty = chat.messages.length === 0 && !chat.loadingHistory;

  return (
    <div className="flex h-dvh flex-col bg-black text-white">
      <PageHeader
        title="Ask xivago"
        fallbackHref="/"
        className="border-b border-white/10"
        action={
          <div className="relative">
            <button
              type="button"
              aria-label="Chat options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="grid size-11 place-items-center rounded-full text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <MoreHorizontal className="size-5" aria-hidden />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 py-1 shadow-xl">
                <button role="menuitem" type="button" onClick={newChat} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm hover:bg-white/5">
                  <SquarePen className="size-4" aria-hidden /> New chat
                </button>
                <button role="menuitem" type="button" onClick={clearHistory} className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm text-red-300 hover:bg-white/5">
                  <Trash2 className="size-4" aria-hidden /> Clear history
                </button>
              </div>
            )}
          </div>
        }
      />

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
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-300">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your chat…
          </p>
        )}

        {empty && (
          <div className="mx-auto max-w-md pt-6">
            <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-brand-600/20 text-brand-300">
              <Sparkles className="size-6" />
            </span>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight">What do you need?</h2>
            <p className="mt-2 text-[15px] text-neutral-300">
              Ask in English, Hindi or Hinglish. I&apos;ll find posts and people that match, or help you write a request or offer. Nothing gets posted until you confirm.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Suggestions">
              {(chips ?? []).map((c) => (
                <li key={c.label}>
                  <button
                    type="button"
                    onClick={() => submit(c.prompt)}
                    disabled={!online}
                    className="min-h-11 rounded-full border border-white/15 px-4 text-sm text-white hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
                  >
                    {c.label}
                  </button>
                </li>
              ))}
              {chips === null && <li className="h-11 w-40 animate-pulse rounded-full bg-white/5" aria-hidden />}
            </ul>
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
        className="border-t border-white/10 bg-black px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="mx-auto mb-2 flex max-w-2xl items-center gap-1.5 text-xs text-neutral-400">
          <ShieldCheck className="size-3.5" aria-hidden /> Answers come from xivago posts. Check details before you pay anyone.
        </p>
        <div className="mx-auto flex max-w-2xl items-end gap-1 rounded-3xl border border-white/15 bg-neutral-900 p-1.5 focus-within:border-brand-400">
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
            placeholder="e.g. Noida mein GST ke liye CA chahiye"
            className="min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] text-white placeholder:text-neutral-500 focus:outline-none"
          />
          {speech && (
          <button
            type="button"
            onClick={() => setVoiceLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
            aria-label={`Voice language: ${voiceLang === "hi-IN" ? "Hindi" : "English"}. Tap to switch.`}
            className="grid size-11 shrink-0 place-items-center rounded-full text-xs font-semibold text-neutral-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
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
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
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
                canSend ? "bg-white text-black" : "bg-white/10 text-neutral-400",
              )}
            >
              <ArrowUp className="size-5" aria-hidden />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
