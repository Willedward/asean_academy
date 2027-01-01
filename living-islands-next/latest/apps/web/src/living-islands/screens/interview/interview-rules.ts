/* Interview practice: which questions come up, follow-ups from the child's own best 5, the timers and the self-check.
 * No AI interviewer (standing decision). No React here. */
import type { Best } from "../application/application-rules";
import { BANK, THEMES, type Question, type ThemeId } from "./interview-bank";

export const THINK_SECS = 30;
/** One answer. Past applicants describe short answers with follow-up questions. */
export const ANSWER_SECS = 90;

/** A question to practise. `about`: the line from the child's best 5 it follows up. */
export interface Card { id: string; q: string; tip: string; label: string; about?: string }
export type SetId = ThemeId | "mine";

const card = (x: Question): Card => ({ id: x.id, q: x.q, tip: x.tip, label: THEMES.find((t) => t.id === x.theme)!.name });

/** Three follow-ups for each thing on the child's list, the same ones every time. */
export function followUps(best: readonly Best[]): Card[] {
  return best.flatMap((b) => {
    const about = `${b.title}, ${b.year}`, label = "From your best 5";
    const first = b.did.trim() ? "Say what you did yourself, in order." : "You haven't written what you did yet. Say it out loud first, then add it to your list.";
    const qs: [string, string][] = b.kind === "award"
      ? [["How did you get ready for this?", first], ["What was the hardest moment, and what did you do?", "Describe one moment, not the whole day."], ["What would you do differently next time?", "One change is enough. Say why."]]
      : [["What did you do, and what did other people do?", first], ["Tell us about a day when it went wrong.", "Say what you did next."], ["What did you learn that you still use?", "Give an example from this month."]];
    return qs.map(([q, tip], i) => ({ id: `${b.id}-${i}`, q, tip, label, about }));
  });
}

/** The cards for a theme. "mine" is the child's own list. */
export function cardsFor(set: SetId, best: readonly Best[]): Card[] {
  return set === "mine" ? followUps(best) : BANK.filter((x) => x.theme === set).map(card);
}
export const cardById = (id: string, best: readonly Best[]): Card | undefined => {
  const b = BANK.find((x) => x.id === id);
  return b ? card(b) : followUps(best).find((x) => x.id === id);
};
/** One question a day, the same all day, through the whole bank before any comes back. */
export const dailyCard = (day: number): Card => card(BANK[(((day * 11) % BANK.length) + BANK.length) % BANK.length]!);

export const CHECKS = [
  { id: "asked", text: "I answered the question they asked", fix: "Say the question again in your own words first, then answer it." },
  { id: "example", text: "I gave one real example", fix: "Add one true story: when, where and what happened." },
  { id: "me", text: "I said what I did myself", fix: "Change one \"we\" to \"I\" and say your part." },
  { id: "slow", text: "I spoke slowly enough to follow", fix: "Stop for a breath after each idea." },
  { id: "end", text: "I had a clear last sentence", fix: "Decide your last sentence before you start." },
] as const;
export type CheckId = (typeof CHECKS)[number]["id"];
/** What to try next time: the first thing not ticked. */
export const nextFix = (done: readonly CheckId[]): string | null => CHECKS.find((c) => !done.includes(c.id))?.fix ?? null;

export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.max(0, Math.floor(secs % 60))).padStart(2, "0")}`;

/** Why recording isn't possible, in words the child can act on. */
export type MicProblem = "blocked" | "none" | "unsupported";
export function micProblem(err: unknown): MicProblem {
  const name = (err as { name?: string } | null)?.name ?? "";
  return name === "NotFoundError" || name === "DevicesNotFoundError" ? "none" : name === "NotAllowedError" || name === "SecurityError" || name === "NotReadableError" ? "blocked" : "unsupported";
}

/* ---------------- the mentor mock's score sheet ---------------- */

export interface ScoreRow { what: string; level: 1 | 2 | 3 | 4; note: string }
export interface ScoreSheet { mentorId: string; noteTakerId: string; mins: number; rows: ScoreRow[]; keep: string; fix: { text: string; practise: string }[] }
export const LEVEL = { 1: "Just starting", 2: "Getting there", 3: "Good", 4: "Strong" } as const;

/** A made-up sheet that shows what a family gets after a mock. // NEW */
export const SAMPLE_SHEET: ScoreSheet = { // NEW
  mentorId: "bayu", noteTakerId: "sari", mins: 22,
  rows: [
    { what: "Answering the question", level: 3, note: "Most answers were on the question. For \"Why Singapore?\" you talked about the food first and got to school at the end." },
    { what: "Real examples", level: 4, note: "The camp story, when the rain came in and you moved eight tents, was clear and easy to picture." },
    { what: "Knowing your own form", level: 2, note: "You weren't sure which year the debate was. Read your best 5 again the night before." },
    { what: "Speaking so we can follow", level: 2, note: "You sped up when you were nervous. After a breath you were much clearer." },
    { what: "Being yourself", level: 4, note: "You laughed at your own mistake and carried on. Keep doing that." },
  ],
  keep: "Your scout camp story. Use it when they ask about leading or about a hard day.",
  fix: [
    { text: "Start \"Why Singapore?\" with school, then one example.", practise: "q14" },
    { text: "Breathe before you answer, and stop after each idea.", practise: "q34" },
    { text: "Have two questions ready for the end.", practise: "q58" },
  ],
};
