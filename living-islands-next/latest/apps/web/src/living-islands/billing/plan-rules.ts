/* ------------------------------------------------------------------------------------------------
 * Phase 21: the free plan and billing, as pure rules (approved by Alvaro, decisions A68, A72, A82; 2 and 3 Nov 2026).
 *
 *   Free:   the readiness check and its report, Lesson 1 of each unit (maths island or English stop), practice on
 *           those lessons, 5 worked solutions a week (refill on Monday), hints and clues, group Q&A with alumni.
 *   Locked: the AI tutor, checkpoints, the full planner (the Plan page shows a simple view), lessons after Lesson 1.
 *   Full:   everything. Beta: everything while the beta runs.
 *
 * Paying (24 Dec 2026, redrawn to William's real flow): see pay-rules.ts. Manual QRIS or bank transfer with a
 * unique amount and a screenshot, checked by a founder. Prices are William's (Practice Rp 299.000 a month, Practice +
 * AI Tutor Rp 549.000). Nothing renews by itself. The old payment-partner rules (cards, auto-renew, discount codes,
 * "Price to be set") are in living-islands-next/_archive/billing-2026-12-24/.
 * "full" here means a paid plan (Practice or Practice + AI Tutor; plan-store keeps which).
 * ---------------------------------------------------------------------------------------------- */

import type { Tier } from "./pay-rules";

export type PlanKind = "free" | "full" | "beta";
export type LockReason = "tutor" | "checkpoint" | "lesson" | "planner" | "solutions";

/** Worked solutions a week on the free plan. */
export const FREE_SOLUTIONS = 5;

/** true when every feature is open. */
export const hasFull = (k: PlanKind) => k !== "free";

/** Lesson 1 of each unit is free. `index0` is 0-based (maths targets); English uses 1-based positions. */
export const lessonOpen = (k: PlanKind, index0: number) => hasFull(k) || index0 <= 0;
export const englishLessonOpen = (k: PlanKind, position: number) => lessonOpen(k, position - 1);

/**
 * Which lock, if any, stops a target on this plan. Only the decided locks: lessons after Lesson 1 (and their
 * practice and notes), maths and English checkpoints, and the AI tutor. Everything else stays open.
 *   lesson:<island>:<k>  practise:<island>:<k>  retry:<island>:<k>  notes:<island>:<k>   (k 0-based)
 *   english-lesson:<code>:<n>                                                            (n 1-based)
 *   checkpoint:<island>   english-checkpoint:<form>   tutor
 */
export function lockFor(k: PlanKind, target: string): LockReason | null {
  if (hasFull(k)) return null;
  const [what, , c] = target.split(":");
  if (what === "tutor") return "tutor";
  if (what === "checkpoint" || what === "english-checkpoint") return target.split(":").length > 1 ? "checkpoint" : null;
  if ((what === "lesson" || what === "practise" || what === "retry" || what === "notes") && c !== undefined && /^\d+$/.test(c)) return lessonOpen(k, +c) ? null : "lesson";
  if (what === "english-lesson" && c !== undefined && /^\d+$/.test(c)) return englishLessonOpen(k, +c) ? null : "lesson";
  return null;
}

/* ---------------- worked solutions ---------------- */

/** Worked solutions left this week (Infinity on the full and beta plans). */
export const solutionsLeft = (k: PlanKind, used: number) => (hasFull(k) ? Infinity : Math.max(0, FREE_SOLUTIONS - used));

/** The Monday after `today` (the allowance refills then). A Monday's own refill has already happened, so it is the next one. */
export function nextMonday(today: Date): Date {
  const add = ((8 - today.getDay()) % 7) || 7;
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + add);
}
/** The Monday that starts `d`'s week (the key the weekly count belongs to). */
export function weekStart(d: Date): Date {
  const back = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}
/** How many uses count this week: uses from an earlier week don't (the Monday refill). */
export const usedThisWeek = (uses: Date[], today: Date) => uses.filter((u) => weekStart(u).getTime() === weekStart(today).getTime() && u <= today).length;

/** "3 of 5 left this week, more on Monday" (or the empty line). */
export function solutionsLine(left: number): string {
  if (!Number.isFinite(left)) return "";
  if (left <= 0) return `No worked solutions left this week. More on Monday. Hints are still free.`;
  return `${left} of ${FREE_SOLUTIONS} worked solutions left this week, more on Monday`;
}

/* ---------------- the lock copy (students never see prices) ---------------- */

/* U-19 (5 Nov 2026): the child is never asked to get a parent to pay. The free list stays the main message, the note
 * says a parent can turn the feature on, and the button shows the parent (it sends them a link in the app).
 * The student screens are English for now; the ID lines are ready for when they get Bahasa Indonesia. */
export const LOCK_NOTE = "Your parent can turn this on.";
export const LOCK_NOTE_ID = "Orang tuamu bisa menyalakan fitur ini.";
export const SHOW_PARENT = { en: "Show my parent", id: "Tunjukkan ke orang tuaku" } as const;
export const YOURS_NOW = { en: "Yours to use now", id: "Sudah bisa kamu pakai" } as const;
export const LOCK_COPY: Record<LockReason, { title: string; line: string }> = {
  tutor: { title: "The AI tutor", line: "It talks you through each step, whenever you're stuck." },
  checkpoint: { title: "Checkpoints", line: "Test a whole island or harbour stop, then sail on to the next one." },
  lesson: { title: "The next lessons", line: "Lesson 1 of every island and harbour stop is yours to try. The rest come with the full plan." },
  planner: { title: "The full study planner", line: "A day-by-day plan to your test, the week view, your pace and focus topics." },
  solutions: { title: "More worked solutions", line: "You've used this week's 5 worked solutions. More on Monday, and hints are still free." },
};
/** What a student on the free plan has, in one short list. */
export const FREE_FOR_YOU = ["Lesson 1 of every island and harbour stop", "Practice on those lessons, with hints", "5 worked solutions a week", "Your readiness check and report", "Group Q&A with alumni"];

/* ---------------- plans, for the parent (William's plans page, 16 Dec 2026) ---------------- */

export type Cell = true | false | { en: string; id: string };
export interface Row { en: string; id: string; free: Cell; practice: Cell; tutor: Cell }
const T = (en: string, id: string) => ({ en, id });
/** The comparison table, row for row as William's /plans (prices are added by the page). */
export const COMPARE: Row[] = [
  { ...T("Readiness check and report", "Cek kesiapan dan laporannya"), free: true, practice: true, tutor: true },
  { ...T("Maths lessons", "Pelajaran matematika"), free: T("First of each unit", "Pertama di tiap unit"), practice: T("All", "Semua"), tutor: T("All", "Semua") },
  { ...T("Worked solutions", "Pembahasan soal"), free: T("5 a week", "5 per minggu"), practice: T("Unlimited", "Tanpa batas"), tutor: T("Unlimited", "Tanpa batas") },
  { ...T("Hints", "Petunjuk"), free: true, practice: true, tutor: true },
  { ...T("English practice", "Latihan bahasa Inggris"), free: false, practice: true, tutor: true },
  { ...T("Checkpoints and mock tests", "Checkpoint dan tes simulasi"), free: false, practice: true, tutor: true },
  { ...T("GAT practice tests", "Tes latihan GAT"), free: false, practice: true, tutor: true },
  { ...T("Study planner", "Rencana belajar"), free: T("First week", "Minggu pertama"), practice: T("Full", "Lengkap"), tutor: T("Full", "Lengkap") },
  { ...T("AI tutor", "Tutor AI"), free: false, practice: false, tutor: T("50 messages a day", "50 pesan per hari") },
  { ...T("\u201cAsk about this lesson\u201d chat", "Chat \u201cTanya soal pelajaran ini\u201d"), free: false, practice: false, tutor: true },
  { ...T("Essay feedback", "Masukan esai"), free: false, practice: false, tutor: T("15 a month", "15 per bulan") },
  { ...T("Group Q&A with alumni", "Tanya jawab grup dengan alumni"), free: false, practice: T("Coming later", "Menyusul"), tutor: T("Coming later", "Menyusul") },
];

/** The lock on a paid tier too: Practice has no AI tutor (it comes with Practice + AI Tutor). */
export function lockForTier(k: PlanKind, tier: Tier, target: string): LockReason | null {
  if (k === "full" && tier === "practice" && target.split(":")[0] === "tutor") return "tutor";
  return lockFor(k, target);
}
