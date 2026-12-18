"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatStreamEvent, DraftView, UiPart } from "@/lib/concierge/schemas";
import type { ChatMode } from "@/lib/concierge/modes";
import { ensurePurposeConsent } from "@/components/purpose-consent";

/** Client state for the assistant: messages, the live stream, and its failure modes. */

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  parts: UiPart[];
  /** The user text (and mode) this reply answers, kept so a failed turn can be retried. */
  retryText?: string;
  retryMode?: ChatMode;
}

export type ChatStatus = "idle" | "streaming" | "error";

/** Keeps the address bar on the open chat (?c=id), so a refresh or a later visit resumes it. */
function syncUrl(conversationId: string | null) {
  if (typeof window === "undefined") return;
  const url = conversationId ? `/assistant?c=${encodeURIComponent(conversationId)}` : "/assistant?new=1";
  // history.replaceState, not router.replace: no server round trip while a reply streams.
  window.history.replaceState(window.history.state, "", url);
}

export interface ChatLocation {
  lat: number;
  lng: number;
  label?: string;
}

const TOOL_LABELS: Record<string, string> = {
  get_my_context: "Checking your account…",
  list_categories_and_niches: "Looking up categories…",
  search_posts: "Searching posts…",
  search_providers: "Finding people…",
  get_post: "Opening the post…",
  get_user_public_profile: "Opening the profile…",
  draft_post: "Writing your draft…",
};

let seq = 0;
const localId = () => `local-${Date.now().toString(36)}-${++seq}`;

function appendText(parts: UiPart[], text: string): UiPart[] {
  const last = parts[parts.length - 1];
  if (last?.type === "text") return [...parts.slice(0, -1), { type: "text", text: last.text + text }];
  return [...parts, { type: "text", text }];
}

/** Splits an SSE body into events. Our server only sends `data:` lines. */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut = buffer.indexOf("\n\n");
    while (cut !== -1) {
      const chunk = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      if (chunk.startsWith("data: ")) {
        try {
          yield JSON.parse(chunk.slice(6)) as ChatStreamEvent;
        } catch {
          // A broken frame is skipped; the turn still ends with done or error.
        }
      }
      cut = buffer.indexOf("\n\n");
    }
  }
}

async function errorMessage(res: Response): Promise<{ message: string; retryable: boolean }> {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  const fromServer = body?.error?.message;
  if (res.status === 429) {
    const wait = Number(res.headers.get("Retry-After") ?? "0");
    return { message: wait > 0 ? `You're sending messages quickly. Try again in ${wait}s.` : "You're sending messages quickly. Try again shortly.", retryable: true };
  }
  if (res.status === 409) return { message: fromServer ?? "This chat is full. Start a new one.", retryable: false };
  if (res.status === 401) return { message: "Please sign in again.", retryable: false };
  return { message: fromServer ?? "Something went wrong. Please try again.", retryable: res.status >= 500 };
}

export function useConciergeChat(opts: { initialConversationId?: string | null; location: ChatLocation | null }) {
  const [conversationId, setConversationId] = useState<string | null>(opts.initialConversationId ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [activity, setActivity] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(Boolean(opts.initialConversationId));
  /** Full text of the last finished reply, for the screen-reader live region. */
  const [announcement, setAnnouncement] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const locationRef = useRef(opts.location);
  locationRef.current = opts.location;

  const loadSeq = useRef(0);

  /** Opens a saved chat: its bubbles, cards and drafts, ready to continue. */
  const open = useCallback(async (id: string) => {
    abortRef.current?.abort();
    const seqNo = ++loadSeq.current;
    setLoadingHistory(true);
    setStatus("idle");
    setActivity(null);
    setMessages([]);
    setConversationId(id);
    try {
      const res = await fetch(`/api/concierge/conversations/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { messages: ChatMessage[] };
      if (seqNo !== loadSeq.current) return;
      setMessages(data.messages.map((m) => ({ id: m.id, role: m.role, parts: m.parts })));
      syncUrl(id);
      return true;
    } catch {
      // Gone or not ours: start fresh rather than show an error for an old link.
      if (seqNo !== loadSeq.current) return;
      setConversationId(null);
      syncUrl(null);
      return false;
    } finally {
      if (seqNo === loadSeq.current) setLoadingHistory(false);
    }
  }, []);

  // Resume the chat the page was opened with, once.
  const initialId = useRef(opts.initialConversationId);
  useEffect(() => {
    if (initialId.current) void open(initialId.current);
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateAssistant = useCallback((id: string, fn: (m: ChatMessage) => ChatMessage) => {
    setMessages((all) => all.map((m) => (m.id === id ? fn(m) : m)));
  }, []);

  const send = useCallback(
    async (raw: string, options: { replaceFailed?: string; mode?: ChatMode } = {}) => {
      const text = raw.trim();
      if (!text || status === "streaming") return;
      // DPDP s.6: ask once before the AI reads anything the user types.
      if (!(await ensurePurposeConsent("AI_ASSISTANT", { source: "ASK_XIVAGO" }))) return;

      const userMsg: ChatMessage = { id: localId(), role: "user", parts: [{ type: "text", text }] };
      const replyId = localId();
      const reply: ChatMessage = { id: replyId, role: "assistant", parts: [], retryText: text, retryMode: options.mode };
      setMessages((all) => {
        // Retrying drops the failed attempt (its user bubble and the error) so history reads cleanly.
        const at = options.replaceFailed ? all.findIndex((m) => m.id === options.replaceFailed) : -1;
        const kept = at === -1 ? all : all.filter((_, i) => i !== at && !(i === at - 1 && all[i]?.role === "user"));
        return [...kept, userMsg, reply];
      });
      setStatus("streaming");
      setActivity("Thinking…");
      setAnnouncement("");

      const controller = new AbortController();
      abortRef.current = controller;
      const fail = (message: string, retryable: boolean) => {
        updateAssistant(replyId, (m) => ({ ...m, parts: [...m.parts.filter((p) => p.type !== "error"), { type: "error", message, retryable }] }));
        setStatus("error");
        setAnnouncement(message);
      };

      try {
        const location = locationRef.current;
        const res = await fetch("/api/concierge/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            ...(options.mode ? { mode: options.mode } : {}),
            ...(conversationId ? { conversationId } : {}),
            ...(location ? { location: { lat: location.lat, lng: location.lng, ...(location.label ? { label: location.label.slice(0, 120) } : {}) } } : {}),
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const { message, retryable } = await errorMessage(res);
          fail(message, retryable);
          return;
        }

        let finished = false;
        let finalText = "";
        for await (const ev of readEvents(res.body)) {
          switch (ev.type) {
            case "start":
              setConversationId(ev.conversationId);
              syncUrl(ev.conversationId);
              break;
            case "tool":
              setActivity(TOOL_LABELS[ev.name] ?? "Working…");
              break;
            case "text-delta":
              finalText += ev.text;
              setActivity(null);
              updateAssistant(replyId, (m) => ({ ...m, parts: appendText(m.parts, ev.text) }));
              break;
            case "part":
              updateAssistant(replyId, (m) => ({ ...m, parts: [...m.parts, ev.part] }));
              break;
            case "done":
              finished = true;
              updateAssistant(replyId, (m) => ({ ...m, id: ev.messageId || m.id, retryText: undefined }));
              setStatus("idle");
              setAnnouncement(finalText.trim() || "Results are ready.");
              break;
            case "error":
              finished = true;
              fail(ev.message, ev.retryable);
              break;
          }
        }
        if (!finished) fail("The connection dropped. Please try again.", true);
      } catch (e) {
        if (controller.signal.aborted) {
          fail("Stopped.", true);
        } else {
          const offline = typeof navigator !== "undefined" && !navigator.onLine;
          fail(offline ? "You're offline. Reconnect and try again." : "Couldn't reach xivago. Please try again.", true);
        }
        void e;
      } finally {
        setActivity(null);
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [conversationId, status, updateAssistant],
  );

  const retry = useCallback(
    (failedId: string) => {
      const failed = messages.find((m) => m.id === failedId);
      if (failed?.retryText) void send(failed.retryText, { replaceFailed: failedId, mode: failed.retryMode });
    },
    [messages, send],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    loadSeq.current++;
    setLoadingHistory(false);
    syncUrl(null);
    setMessages([]);
    setConversationId(null);
    setStatus("idle");
    setActivity(null);
    setAnnouncement("");
  }, []);

  /** Keeps a draft card in sync after the user edits or posts it. */
  const replaceDraft = useCallback((draft: DraftView) => {
    setMessages((all) =>
      all.map((m) => ({
        ...m,
        parts: m.parts.map((p) => (p.type === "draft" && p.draft.draftId === draft.draftId ? { type: "draft", draft } : p)),
      })),
    );
  }, []);

  return { conversationId, messages, status, activity, loadingHistory, announcement, send, open, retry, stop, reset, replaceDraft };
}
