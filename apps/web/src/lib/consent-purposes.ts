/**
 * Purpose-specific consents (DPDP Act 2023 s.6: consent must be free,
 * specific, informed and given by a clear affirmative action, and can be
 * withdrawn as easily as it was given). Each purpose has its own unticked
 * checkbox at the point where it matters, and its own row in UserConsent.
 * Safe to import from client code.
 *
 * Bump a purpose's `version` when its notice text changes in a way users
 * must accept again: they are then asked again before the feature is used.
 */

export const CONSENT_PURPOSES = {
  MARKETING: {
    version: "2026-12-18",
    title: "News and offers",
    checkbox: "Send me news, offers and updates from xivago by email, push or WhatsApp. I can unsubscribe at any time.",
    notice:
      "Optional. We use your email, phone and push token only to send these messages, and stop as soon as you switch this off. Service messages (security, payments, replies) are not affected.",
    /** Withdrawing has no effect on using xivago. */
    required: false,
  },
  AI_ASSISTANT: {
    version: "2026-12-18",
    title: "Ask xivago (AI assistant)",
    checkbox:
      "I agree that what I type into Ask xivago, and the public posts it looks up for me, are sent to xivago's AI provider (Anthropic or Google) to generate answers.",
    notice:
      "Ask xivago is optional. Your messages go to an AI provider that processes them on our behalf and does not use them to train its models. Please don't type passwords, OTPs, ID numbers, health or bank details. You can switch this off any time in Settings > Privacy & data.",
    required: false,
  },
  REQUEST_SHARING: {
    version: "2026-12-18",
    title: "Sharing your details when a provider takes a spot",
    checkbox:
      "I agree that my profile name, photo, and any location, files or contact details I choose to share on a request are shown to each provider who takes a response spot on it.",
    notice:
      "Your request is posted without your name. Providers see the request text, category, area, timing and budget. When a provider takes one of the response spots you set, they see your profile name and photo, anything you marked to share, and can chat with you. Phone and email are shared only if you switch on \"Share contact\" for that request. xivago always knows who posted a request and keeps records for safety and legal reasons. Withdrawing this consent stops new requests; requests already shared stay shared with the providers who took a spot.",
    required: true,
  },
  PROVIDER_DECLARATION: {
    version: "2026-12-18",
    title: "Provider declaration",
    checkbox:
      "My credentials, experience and claims are true, and I hold every licence and registration the law requires for the services I offer.",
    notice:
      "xivago does not check providers' qualifications, licences or background. They are shown as self-declared. Posting false credentials can lead to removal of your account and may be unlawful.",
    required: true,
  },
  UNLOCK_OBLIGATIONS: {
    version: "2026-12-18",
    title: "Using a requester's details",
    checkbox:
      "I'll use this requester's details only to reply to this request. I won't copy, sell or share them, add them to any list, or keep contacting them if they ask me to stop.",
    notice:
      "Misuse can lead to suspension, loss of credits and legal action. If a request turns out to be fake, report it within 7 days.",
    required: true,
  },
} as const;

export type ConsentPurpose = keyof typeof CONSENT_PURPOSES;

export const CONSENT_PURPOSE_KEYS = Object.keys(CONSENT_PURPOSES) as ConsentPurpose[];

/** Purposes a user can switch on and off in Settings > Privacy & data. */
export const WITHDRAWABLE_PURPOSES: ConsentPurpose[] = ["MARKETING", "AI_ASSISTANT", "REQUEST_SHARING", "PROVIDER_DECLARATION"];

export function isConsentPurpose(v: unknown): v is ConsentPurpose {
  return typeof v === "string" && v in CONSENT_PURPOSES;
}
