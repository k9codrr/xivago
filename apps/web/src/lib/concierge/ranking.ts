/**
 * Ranks search results and explains each match. Order of importance:
 * niche match > text relevance > distance / online fit > spots open >
 * budget fit > recency > verified. Each factor is bucketed and weighted so a
 * higher factor always wins and lower ones only break ties. Pure.
 */

export interface RankSignals {
  /** 3 = provider type matched, 2 = niche (sub-category), 1 = main category, 0 = none. */
  nicheLevel: 0 | 1 | 2 | 3;
  /** Name shown in the reason, e.g. "GST filing". */
  nicheLabel?: string | null;
  /** How many of the query's keywords appear in the text (0 when there was no query). */
  textHits: number;
  textTerms: number;
  /** Null when either side has no coordinates. */
  distanceKm: number | null;
  /** Providers without coordinates whose profile location names the searched place. */
  placeMatchLabel?: string | null;
  /** The result works online or all over India. */
  online: boolean;
  /** The searcher asked for online work. */
  wantsOnline?: boolean;
  radiusKm?: number;
  /** Null when spots don't apply (providers). */
  spotsLeft: number | null;
  price: number | null;
  budgetMin?: number;
  budgetMax?: number;
  ageHours: number | null;
  verified: boolean;
  /** "offers" for offers and providers, "needs" for requests. */
  verb: "offers" | "needs";
}

export interface Ranked {
  score: number;
  reasons: string[];
}

const MAX_REASONS = 3;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function formatKm(km: number): string {
  if (km < 1) return "under 1 km";
  return `${km < 10 ? Math.round(km * 2) / 2 : Math.round(km)} km`;
}

export function formatRupees(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

export function rankResult(s: RankSignals): Ranked {
  const reasons: string[] = [];

  // 1. Niche
  const niche = s.nicheLevel;
  if (niche >= 2 && s.nicheLabel) reasons.push(`${s.verb} ${s.nicheLabel}`);

  // 2. Text relevance, 0..10
  const text = s.textTerms > 0 ? Math.round(clamp(s.textHits / s.textTerms, 0, 1) * 10) : 0;
  if (niche < 2 && s.textTerms > 0 && s.textHits > 0) reasons.push("matches your search");

  // 3. Distance / online fit, 0..10
  let place = 0;
  if (s.wantsOnline) {
    place = s.online ? 10 : 0;
    if (s.online) reasons.push("works online");
  } else if (s.distanceKm != null) {
    const radius = s.radiusKm ?? 25;
    place = Math.round(clamp(1 - s.distanceKm / Math.max(radius * 2, 1), 0, 1) * 10);
    reasons.push(`${formatKm(s.distanceKm)} away`);
  } else if (s.placeMatchLabel) {
    place = 8;
    reasons.push(`based in ${s.placeMatchLabel}`);
  } else if (s.online) {
    place = 5;
    reasons.push("works online");
  }

  // 4. Spots open, 0..5
  let spots = 0;
  if (s.spotsLeft != null && s.spotsLeft > 0) {
    spots = clamp(s.spotsLeft, 1, 5);
    reasons.push(`${s.spotsLeft} spot${s.spotsLeft === 1 ? "" : "s"} open`);
  }

  // 5. Budget fit, 0..2
  let budget = 0;
  if (s.price != null) {
    if (s.budgetMax != null && s.price <= s.budgetMax) {
      budget = 2;
      reasons.push(s.verb === "needs" ? "within your range" : "under your budget");
    } else if (s.budgetMin != null && s.price >= s.budgetMin) {
      budget = 2;
      reasons.push(`pays ${formatRupees(s.price)}`);
    } else if (s.budgetMax == null && s.budgetMin == null) {
      budget = 1;
    }
  }

  // 6. Recency, 0..5
  let recent = 0;
  if (s.ageHours != null) {
    if (s.ageHours < 24) {
      recent = 5;
      reasons.push("posted today");
    } else if (s.ageHours < 72) recent = 3;
    else if (s.ageHours < 168) recent = 1;
  }

  // 7. Verified, 0..1
  const verified = s.verified ? 1 : 0;
  if (s.verified) reasons.push("ID verified");

  const score =
    niche * 1e8 + text * 1e6 + place * 1e4 + spots * 1e3 + budget * 1e2 + recent * 10 + verified;

  return { score, reasons: reasons.slice(0, MAX_REASONS) };
}

/** Lowercase keywords from a query, without filler words (English and common Hinglish). */
const STOPWORDS = new Set([
  "a", "an", "the", "for", "to", "in", "on", "at", "of", "and", "or", "with", "my", "me", "i", "need", "want",
  "looking", "find", "someone", "who", "can", "near", "nearby", "please", "help", "some", "any",
  "mujhe", "chahiye", "ke", "ki", "ka", "ko", "mein", "liye", "hai", "koi", "aur", "se",
]);

export function queryTerms(query: string | undefined | null, max = 6): string[] {
  if (!query) return [];
  const words = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s+#.&-]/gu, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return Array.from(new Set(words)).slice(0, max);
}

export function countHits(terms: string[], haystack: string): number {
  const text = haystack.toLowerCase();
  return terms.reduce((n, t) => n + (text.includes(t) ? 1 : 0), 0);
}
