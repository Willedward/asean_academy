/* The review ladder's steps and their words, as plain constants and functions (audit F-066, 2 Dec 2026). Moved out
 * of screens/review/spaced-ladder.ts so shared code (lib/words.ts) does not import from a screen. spaced-ladder.ts
 * re-exports all of it, so screens keep their imports. */

/** Days before each comeback, step 1 to 5. */
export const LADDER_DAYS = [1, 3, 7, 16, 35] as const;
export const LADDER_STEPS = LADDER_DAYS.length;

/** The gap for a step (1-based, clamped to 1..5). */
export const gapFor = (step: number) => LADDER_DAYS[Math.min(LADDER_STEPS, Math.max(1, Math.round(step))) - 1]!;

/** "tomorrow" or "in 7 days". */
export const backIn = (days: number) => (days <= 1 ? "tomorrow" : `in ${days} days`);
/** "Tomorrow" or "In 7 days", for the due pill. */
export const duePill = (days: number) => (days <= 1 ? "Tomorrow" : `In ${days} days`);
/** "Step 3 of 5, back in 7 days". */
export const stepLabel = (step: number, days: number) => `Step ${step} of ${LADDER_STEPS}, back ${backIn(days)}`;
