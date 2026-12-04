/**
 * What the user picked in the app before typing: find help, find work, post a
 * request or post an offer. Pure: shared by the UI, the agent and the mock.
 *
 * The pick reaches the model as a short app note in front of the user's text.
 * It only steers which tool comes first; it can't unlock anything, since every
 * tool is still read-only or draft-only.
 */

export const CHAT_MODES = ["find", "work", "request", "offer"] as const;
export type ChatMode = (typeof CHAT_MODES)[number];

export const CHAT_MODE_INFO: Record<ChatMode, { label: string; placeholder: string; hint: string }> = {
  find: {
    label: "Find help",
    placeholder: "Who do you need? e.g. CA for GST in Noida",
    hint: "find a provider or service (search offers and providers)",
  },
  work: {
    label: "Find work",
    placeholder: "What work do you do? e.g. wedding photography",
    hint: "find work they can do (search requests)",
  },
  request: {
    label: "Post a request",
    placeholder: "What do you need done? Budget, place, when",
    hint: "post a REQUEST (draft it with draft_post, postType request)",
  },
  offer: {
    label: "Post an offer",
    placeholder: "What service do you offer? Price, area",
    hint: "post an OFFER for their service (draft it with draft_post, postType offer)",
  },
};

export function isChatMode(v: unknown): v is ChatMode {
  return typeof v === "string" && (CHAT_MODES as readonly string[]).includes(v);
}

const NOTE_RE = /^<app_note>[^<]*<\/app_note>\n/;

/** The text the model sees: an app note naming the picked mode, then the user's own words. */
export function withModeNote(userText: string, mode: ChatMode | undefined): string {
  if (!mode) return userText;
  return `<app_note>The user picked "${CHAT_MODE_INFO[mode].label}" in the app: they want to ${CHAT_MODE_INFO[mode].hint}.</app_note>\n${userText}`;
}

/** The mode in a model-facing user message, if any (used by the mock provider). */
export function modeFromNote(text: string): ChatMode | null {
  const m = /^<app_note>The user picked "([^"]+)"/.exec(text);
  if (!m) return null;
  return CHAT_MODES.find((k) => CHAT_MODE_INFO[k].label === m[1]) ?? null;
}

/** The user's own words without the app note. */
export function stripModeNote(text: string): string {
  return text.replace(NOTE_RE, "");
}
