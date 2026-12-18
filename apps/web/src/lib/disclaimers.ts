/**
 * In-app disclaimer copy, one place for legal to review.
 * Numbers match "xivago in-app disclaimers.pdf". Each entry is a short bold
 * lead (optional) plus the body; <FinePrint> renders them as quiet footnotes
 * under the section they belong to, never as alert boxes.
 */
export interface Disclaimer {
  lead?: string;
  body: string;
}

export const DISCLAIMERS = {
  /** 1 · Profile header, next to the verified badge. */
  idVerified: {
    lead: "“ID verified” confirms identity only.",
    body: "Qualifications, licences and experience are self-declared. Please check them before you hire.",
  },
  /** 2 · Under credentials on a profile. */
  selfDeclared: {
    lead: "Self-declared by the provider.",
    body: "xivago doesn't verify qualifications or run background checks.",
  },
  /** 3 · Above the CTA on a request / offer. */
  verifyBeforeHire: {
    lead: "Verify providers yourself before you hire.",
    body: "xivago connects you but isn't part of any deal between users.",
  },
  /** 4 · Top of every chat. */
  chatSafety: {
    lead: "Keep chats and payments safe.",
    body: "Never pay advance fees outside xivago, never share OTPs, and check qualifications before you hire. Chats aren't end-to-end encrypted: if something's wrong, hold a message to report it, and our team will review it.",
  },
  /** Under every post's text: posts are users' opinions (Community Guidelines). */
  userContent: {
    body: "Posts are the opinions of the people who write them. xivago doesn't check them for accuracy.",
  },
  /** 5 · Under ratings. */
  ratings: {
    body: "Ratings come from users after a real interaction on xivago.",
  },
  /** 6 · Post anonymously. */
  anonymous: {
    lead: "Your privacy comes first.",
    body: "Post anonymously and your name stays hidden. It's shown only to Providers who take a response spot on your request, so you know who you're talking to.",
  },
  /** 6 · Requests are always anonymous today (no toggle): same promise, stated as fact. */
  anonymousAlways: {
    lead: "Your privacy comes first.",
    body: "Your name stays hidden on this request. It's shown only to Providers who take a response spot, so you know who you're talking to.",
  },
  /** 7 · DigiLocker. */
  digilocker: {
    lead: "We confirm you're real.",
    body: "We never store your ID documents, only a secure one-way code.",
  },
  /** 8 · Location permission. */
  location: {
    body: "Used only to show people and posts near you. We save your city, not your exact spot. You can turn it off in Settings.",
  },
  /** 9 · Profile QR code. */
  qr: {
    body: "Anyone who scans this sees your public profile. Your phone, email and wallet stay private.",
  },
  /** 10 · Regulated categories (legal, finance, health). */
  regulatedAdvice: {
    body: "Providers give their own advice, not xivago's. Check their registration (Bar Council, SEBI, NMC, RCI) before you rely on it.",
  },
  /** 10 · Health / mental-health addendum. */
  emergency: {
    body: "In an emergency, call 112. For mental-health support, call Tele-MANAS on 14416.",
  },
  /** 11 · Add credits. */
  credits: {
    lead: "Credits pay only for xivago services and can't be transferred.",
    body: "Unspent purchased credits can be refunded to the card or UPI you paid with, minus gateway fees and GST. Reward credits can't be refunded.",
  },
  /** 12 · Refunds. */
  refunds: {
    lead: "Refunds go only to your original payment method.",
    body: "Gateway fees and GST aren't refunded. Usually 5–7 working days.",
  },
  /** 13 · Spin & Win. */
  spin: {
    lead: "Free to play, no purchase needed.",
    body: "Prizes are reward credits that can't be withdrawn or exchanged for money.",
  },
  /** 14 · Refer & Earn. */
  referral: {
    lead: "Rewards are reward credits.",
    body: "They're cancelled for self-referrals, fake or duplicate accounts. Please share only with people who'd welcome it.",
  },
} satisfies Record<string, Disclaimer>;

/** 15 · Label appended to Featured / Boosted badges. */
export const PAID_PLACEMENT = "Paid placement";

/**
 * Categories whose providers give regulated advice (#10): Health & Wellness
 * (13), Legal & Compliance (14), Financial Advisory (15), IP & Patent Law (18).
 * Accepts a taxonomy id ("14", "13.1"), a name, or an "A › B" path.
 */
const REGULATED_IDS = ["13", "14", "15", "18"];
const HEALTH_IDS = ["13"];
const REGULATED_WORDS = [
  "legal",
  "law",
  "financ",
  "wealth",
  "tax",
  "health",
  "medical",
  "mental",
  "therap",
  "patent",
];
const HEALTH_WORDS = ["health", "medical", "mental", "therap", "counsell"];

function matches(
  v: string | null | undefined,
  ids: string[],
  words: string[],
): boolean {
  if (!v) return false;
  const s = String(v).toLowerCase().trim();
  const root = s.split(".")[0]!;
  return ids.includes(root) || words.some((w) => s.includes(w));
}

/** True when a category is legal / finance / health. */
export function isRegulatedCategory(
  ...values: (string | null | undefined)[]
): boolean {
  return values.some((v) => matches(v, REGULATED_IDS, REGULATED_WORDS));
}

/** True when a category is health or mental health, for the emergency line. */
export function isHealthCategory(
  ...values: (string | null | undefined)[]
): boolean {
  return values.some((v) => matches(v, HEALTH_IDS, HEALTH_WORDS));
}
