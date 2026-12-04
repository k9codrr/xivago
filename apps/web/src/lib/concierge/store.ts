import type { TurnMessage } from "@/lib/concierge/agent";
import type { LlmMessage } from "@/lib/concierge/llm/types";

/** Where conversations live. Prisma implementation in store-prisma.ts; fake in test-fakes.ts. */

export interface StoredMessageRow {
  id: string;
  role: string;
  content: unknown;
  uiParts: unknown;
  createdAt: Date;
}

export interface ConversationSummary {
  id: string;
  title: string | null;
  updatedAt: Date;
}

export interface ConversationStore {
  /** The user's conversation, or a new one when no id is given. Null when the id isn't theirs. */
  open(userId: string, conversationId: string | undefined, title: string): Promise<{ id: string } | null>;
  /** Messages to replay to the model, oldest first, and how many typed user turns there were. */
  history(conversationId: string): Promise<{ messages: LlmMessage[]; userTurns: number }>;
  /** Appends a finished turn. Returns the id of the last message written. */
  append(conversationId: string, messages: TurnMessage[]): Promise<string>;
  list(userId: string): Promise<ConversationSummary[]>;
  rows(userId: string, conversationId: string): Promise<StoredMessageRow[] | null>;
  /** Deletes all of the user's conversations (drafts stay, unlinked). */
  clear(userId: string): Promise<number>;
}
