import { modeFromNote, stripModeNote } from "@/lib/concierge/modes";
import type { LlmContentBlock, LlmMessage, LlmProvider, LlmTurnRequest } from "@/lib/concierge/llm/types";

/**
 * A provider with no network: replays scripted turns. Used by the tests, by
 * offline evals and when CONCIERGE_PROVIDER=mock (local dev without a key).
 */

export interface MockTurn {
  text?: string;
  toolCalls?: Array<{ name: string; input: unknown }>;
  stopReason?: "end_turn" | "max_tokens" | "refusal";
}

export type MockScript = (state: { messages: LlmMessage[]; request: LlmTurnRequest }) => MockTurn;

let toolSeq = 0;

export function createMockProvider(script: MockScript = heuristicScript): LlmProvider {
  return {
    name: "mock",
    async streamTurn(req, onText) {
      if (req.signal.aborted) throw new Error("aborted");
      const turn = script({ messages: req.messages, request: req });
      const content: LlmContentBlock[] = [];
      if (turn.text) {
        // Stream in a few chunks, like a real model.
        for (const chunk of turn.text.match(/.{1,24}/gs) ?? []) onText(chunk);
        content.push({ type: "text", text: turn.text });
      }
      for (const call of turn.toolCalls ?? []) {
        content.push({ type: "tool_use", id: `toolu_mock_${++toolSeq}`, name: call.name, input: call.input as Record<string, unknown> });
      }
      return {
        content,
        stopReason: turn.stopReason ?? (turn.toolCalls?.length ? "tool_use" : "end_turn"),
        inputTokens: 0,
        outputTokens: 0,
      };
    },
  };
}

/** The last thing the user typed (not a tool result). */
export function lastUserText(messages: LlmMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    if (m.role !== "user") continue;
    if (typeof m.content === "string") return m.content;
    const text = m.content.find((b) => b.type === "text");
    if (text && text.type === "text") return text.text;
  }
  return "";
}

function lastIsToolResult(messages: LlmMessage[]): boolean {
  const last = messages[messages.length - 1];
  return Boolean(last && last.role === "user" && Array.isArray(last.content) && last.content.some((b) => b.type === "tool_result"));
}

/**
 * Keyword routing, good enough to exercise the plumbing end to end. Real
 * intent quality is measured against the real model in the evals.
 */
export function heuristicScript({ messages }: { messages: LlmMessage[] }): MockTurn {
  if (lastIsToolResult(messages)) return { text: "Here's what I found on xivago." };

  const raw = lastUserText(messages);
  const mode = modeFromNote(raw);
  const text = stripModeNote(raw);
  const lower = text.toLowerCase();

  // A mode picked in the app wins over keyword guessing.
  if (mode === "request" || mode === "offer") {
    return { toolCalls: [{ name: "draft_post", input: { postType: mode, headline: text.slice(0, 60) } }] };
  }
  if (mode === "work") return { toolCalls: [{ name: "search_posts", input: { type: "request", query: text.slice(0, 120) } }] };
  if (mode === "find") {
    return {
      toolCalls: [
        { name: "search_posts", input: { type: "offer", query: text.slice(0, 120) } },
        { name: "search_providers", input: { query: text.slice(0, 120) } },
      ],
    };
  }

  // Devanagari has no \b word boundaries in JS regexes, so Hindi words are matched plainly.
  const isPost = /\b(post|list my|publish|daal|daalo|post karo|post kar)\b/.test(lower) || /पोस्ट|डाल/.test(text);
  if (isPost) {
    const isOffer = /\b(offer|my .*(classes|service|services)|i (teach|provide|offer|do)|meri|mera)\b/.test(lower) || /ऑफर|सिखा|मेरी सर्विस/.test(text);
    return { toolCalls: [{ name: "draft_post", input: { postType: isOffer ? "offer" : "request", headline: text.slice(0, 60) } }] };
  }
  const findsWork = /\b(find (me )?work|jobs?|clients|gigs|kaam|i'm a|i am a|main .* hoon)\b/.test(lower) || /काम|मैं .* हूँ/.test(text);
  if (findsWork) return { toolCalls: [{ name: "search_posts", input: { type: "request", query: text.slice(0, 120) } }] };
  return {
    toolCalls: [
      { name: "search_posts", input: { type: "offer", query: text.slice(0, 120) } },
      { name: "search_providers", input: { query: text.slice(0, 120) } },
    ],
  };
}
