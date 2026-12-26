/* The first readiness check in short parts (4 Dec 2026, G54). It moved from the first visit to after lesson 1, and its
 * 38 questions are split into 6 parts of 6 or 7 (about 10 minutes each). One sitting or six, the answers are the same
 * and the report comes after the last part. Pure, so the Home card, the check and the parent page agree. */

export const CHECK_PARTS = 6;
export const PART_MINUTES = 10;

/** First question (0-based) of each part, for a check of n questions. */
export function partStarts(n: number, parts = CHECK_PARTS): number[] {
  const base = Math.floor(n / parts), extra = n % parts;
  return Array.from({ length: parts }, (_, p) => p * base + Math.min(p, extra));
}
/** The part (1-based) question k (0-based) is in. */
export function partOf(k: number, n: number, parts = CHECK_PARTS): number {
  const s = partStarts(n, parts);
  let p = 1;
  for (let i = 1; i < s.length; i++) if (k >= s[i]!) p = i + 1;
  return p;
}
/** The part that ends just before question k, or 0 when k is not the first question of a part. */
export const partEndedAt = (k: number, n: number, parts = CHECK_PARTS) => Math.max(0, partStarts(n, parts).indexOf(k));
