/**
 * One place for the legal entity, contacts and policy versions shown on the
 * /legal pages, in the app and in emails. Safe to import from client code.
 *
 * OWNER TODO before public launch (see COMPLIANCE_REVIEW.md, section 9):
 * fill every empty string below. Empty values are simply left out of the
 * pages, so nothing shows a raw placeholder in production.
 */

/**
 * Until separate mailboxes exist, every contact falls back to this one
 * address (it must exist and be read daily). Override each with its env var.
 */
const FALLBACK_EMAIL = "privacy@xivago.com";

export const LEGAL_ENTITY = {
  /** Registered company name, as on the certificate of incorporation. */
  name: "Xivago Private Limited",
  /** Corporate Identification Number. */
  cin: "" as string,
  /** Registered office address, one line. */
  address: "" as string,
  /** City whose courts hear disputes (Terms s.27). Empty = courts at the registered office. */
  jurisdictionCity: "" as string,
} as const;

/**
 * Grievance Officer (IT Rules 2021, Rule 3(2)) and privacy contact (DPDP Act
 * s.8(9)). The IT Rules require the officer's name and contact details to be
 * published: fill `name` and `phone` before launch.
 */
export const GRIEVANCE_OFFICER = {
  name: "" as string,
  designation: "Grievance Officer",
  email: process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL || FALLBACK_EMAIL,
  phone: "" as string,
  hours: "10:00 to 18:00 IST, Monday to Friday (except public holidays)",
} as const;

export const CONTACTS = {
  /** General support. */
  support: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || FALLBACK_EMAIL,
  /** Privacy / data protection contact (DPO role until one is appointed). */
  privacy: process.env.NEXT_PUBLIC_PRIVACY_EMAIL || FALLBACK_EMAIL,
  /** Law-enforcement and government requests (Grievance policy s.9). */
  lawEnforcement: process.env.NEXT_PUBLIC_LAW_ENFORCEMENT_EMAIL || FALLBACK_EMAIL,
} as const;

/** Response times promised in the Grievance policy (IT Rules as amended in 2026). */
export const RESPONSE_TIMES = {
  acknowledge: "24 hours",
  intimateImagery: "2 hours",
  unlawfulContent: "36 hours",
  general: "7 days",
  dataProtection: "30 days (90 days at most)",
} as const;

/**
 * Version and dates of the published policy pack. Bump `version` and
 * `updated` together with POLICY_VERSION in lib/consent.ts whenever the Terms
 * or Privacy Policy change in a way users must accept again, and add a line
 * to CHANGE_LOG.
 */
export const POLICY_META = {
  version: "2.0",
  effective: "18 December 2026",
  updated: "18 December 2026",
} as const;

export const LEGAL_PAGES = [
  {
    slug: "terms",
    title: "Terms of Use",
    summary: "The agreement between you and xivago: who can use it, how requests, offers and response spots work, and what is not allowed.",
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What personal data we collect, why, who we share it with, how long we keep it, and your rights under the DPDP Act.",
  },
  {
    slug: "community-guidelines",
    title: "Community & Thread Guidelines",
    summary: "How to behave in posts, communities, requests, offers, reviews and chats, and how we enforce the rules.",
  },
  {
    slug: "credits",
    title: "Credits & Referral Terms",
    summary: "How credits are bought, used and refunded, and how referral and Spin & Win rewards work.",
  },
  {
    slug: "grievance",
    title: "Grievance Redressal & Reporting",
    summary: "How to report content or raise a complaint, our response times, and how to appeal.",
  },
  {
    slug: "delete-account",
    title: "Delete your account",
    summary: "How to delete your xivago account and data, with or without the app.",
  },
] as const;

export type LegalSlug = (typeof LEGAL_PAGES)[number]["slug"];

export const CHANGE_LOG = [
  {
    date: "18 December 2026",
    policy: "All policies",
    summary:
      "Published the full policy pack under /legal: Terms of Use, Privacy Policy, Community Guidelines, Credits & Referral Terms and Grievance policy. Added separate consents, blocking, reporting everywhere and nomination.",
  },
  {
    date: "15 November 2026",
    policy: "Terms of Service, Privacy Policy",
    summary: "First short versions of the Terms and Privacy Policy.",
  },
] as const;

export function legalHref(slug: LegalSlug): string {
  return `/legal/${slug}`;
}
