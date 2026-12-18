import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

/**
 * Word/pattern text check shared by the forum (via lib/moderation.ts) and the
 * post-draft validator. Kept free of server-only imports so pure code and
 * tests can use it.
 */
const textMatcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export function isTextClean(text: string): boolean {
  return !textMatcher.hasMatch(text);
}

/** True when every non-empty string passed is clean. For profile fields and similar. */
export function areFieldsClean(...values: Array<string | null | undefined>): boolean {
  return values.every((v) => !v || isTextClean(v));
}
