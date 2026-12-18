/**
 * Hides phone numbers and email addresses written into public text (Terms of
 * Use s.8.3): a Request is anonymous until a provider takes a spot, so contact
 * details belong in "Share contact", not in the text everyone can read.
 * Pure, so it can be unit-tested and used on the client for a preview.
 */

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// 10-digit Indian mobiles with optional +91 / 0 prefix and spaces, dots or
// dashes between digits, plus any other run of 10 to 13 digits.
const PHONE = /(?:\+?\s*91[\s.-]*|0)?(?:\d[\s.-]?){9,12}\d/g;

export const MASK = "[contact hidden]";

export function maskContactDetails(text: string): { text: string; masked: boolean } {
  let masked = false;
  let out = text.replace(EMAIL, () => {
    masked = true;
    return MASK;
  });
  out = out.replace(PHONE, (m) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length < 10) return m;
    masked = true;
    return MASK;
  });
  return { text: out, masked };
}
