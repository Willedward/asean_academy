/* Where a student is in the welcome questions, so leaving halfway carries on from the same screen (4 Dec 2026). Kept in
 * memory for the preview and cleared when the welcome is finished. In the app: // NEW (a draft on the student profile). */
import type { WelcomeAnswers } from "./welcome-rules";

export interface WelcomeDraft { who: string; step: string; name: string; parent: string; country: "id" | "other" | "unsure" | null; picked: Partial<WelcomeAnswers> }
let draft: WelcomeDraft | null = null;
export const welcomeStore = {
  /** The saved draft, only if it is this student's. */
  get: (who: string) => (draft?.who === who ? draft : null),
  save(d: WelcomeDraft) { draft = d; },
  clear() { draft = null; },
};
