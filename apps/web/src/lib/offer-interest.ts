/** Shared by the "Show interest" sheet, the API and the chat preview card. */

/** OLX-style quick messages offered when someone shows interest in an offer. */
export const QUICK_INTEREST_MESSAGES = [
  "Hi, I'm interested in this offer.",
  "Is this still available?",
  "What's your best price?",
  "When can you start?",
  "Can you share more details?",
  "Can we talk on a call?",
] as const;

export const INTEREST_MESSAGE_MAX = 500;

/** Finds the first link to an offer/request post in a chat message (any host, or a bare path). */
export function findDemandLink(text: string): { demandId: string; match: string } | null {
  const m = text.match(/(?:https?:\/\/[^\s/]+)?\/demands\/(c[a-z0-9]{20,32})(?![a-z0-9])/i);
  return m ? { demandId: m[1]!, match: m[0] } : null;
}

export interface InterestedPerson {
  id: string;
  message: string;
  createdAt: string;
  updatedAt: string;
  conversationId: string | null;
  user: {
    id: string;
    name: string | null;
    username: string | null;
    avatarUrl: string | null;
    companyName: string | null;
    isVerified: boolean;
  };
}
