/* ------------------------------------------------------------------------------------------------
 * The welcome questions (4 Dec 2026, G54; plan: design/welcome-questions-plan-2026-12.md). Pure rules, no React:
 *   the answers and the safe choice for each one when the student skips
 *   what the egg says back
 *   the study plan made from the answers (the same numbers as the Plan page)
 *   the first card on Home, and where the readiness check sits on it
 * Every question changes something the student sees. Nothing here is used for marketing.
 * ---------------------------------------------------------------------------------------------- */
import type { UpNext } from "../../types";
import { MONTHS, daysToTest, testDayFor } from "../../lib/dates";
import { DEFAULT_DAYS, MIXES, planPace, planToday, planWeek, type DayCount, type Mix, type PlanInput } from "../pages/plan/plan-rules";
import { planKey, type ReadyFeel, type SavedPlan } from "../../student-store";
import { CHECK_PARTS, PART_MINUTES } from "./readiness-parts";
import type { CheckStatus } from "./readiness-store";

export type { ReadyFeel };
export type Hardest = "maths" | "english" | "patterns" | "unsure";
export interface WelcomeAnswers { testMonth: string; feel: ReadyFeel; hardest: Hardest; days: DayCount }

/** What a skipped question counts as. */
export const SAFE: WelcomeAnswers = { testMonth: "Not sure yet", feel: "unsure", hardest: "unsure", days: 5 };

export const FEELS: { key: ReadyFeel; label: string; back: string }[] = [
  { key: "new", label: "I've never seen the test", back: "Good to know. We'll start with what the test looks like." },
  { key: "tried", label: "I've tried some questions", back: "Nice. Lesson 1 is a good place to start." },
  { key: "papers", label: "I'm doing full papers", back: "Great. We'll find your gaps first." },
  { key: "unsure", label: "Not sure", back: "That's fine. We'll start with lesson 1 and see." },
];
export const HARDEST: { key: Hardest; label: string; back: string }[] = [
  { key: "maths", label: "Maths", back: "Okay. You'll see more maths in your week." },
  { key: "english", label: "English", back: "Okay. You'll get an extra English lesson each week." },
  { key: "patterns", label: "Patterns", back: "Okay. You'll get pattern lessons as well as Today's 5." },
  { key: "unsure", label: "Not sure", back: "No problem. You'll get a balanced mix." },
];
export const mixFor = (h: Hardest): Mix => (h === "unsure" ? "balanced" : h);

/** "3 April 2027" for a known month, or null when the student isn't sure. */
export function testDayText(month: string): string | null {
  if (!/\d{4}$/.test(month)) return null;
  const d = testDayFor(month);
  return month === "April 2027" ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : month;
}
export const countdownLine = (month: string, indonesia = true) =>
  indonesia && month === "April 2027" ? `3 April is ${daysToTest(month)} days from today. That's enough time for a steady plan.`
    : testDayText(month) ? `${month} is about ${Math.round(daysToTest(month) / 7)} weeks away.`
      : "No problem. We'll plan for April 2027 until you know.";

/** A brand new student: island 1, lesson 1, E0 lesson 1. */
export function freshPlanInput(days: DayCount, mix: Mix, test: string): PlanInput {
  return {
    island: 0, lessonsDone: 0, englishModule: 0, englishLesson: 1, gatDailyDone: false, gatDailyGot: 0,
    days: DEFAULT_DAYS[days].slice(), mix, test, home: "first", currentLessonState: "not_started",
    reviewed: false, mixedDone: false, recheckLessons: null, finalCheckOpen: false, readiness: { state: "none" },
  };
}
export const lessonsADay = (n: number) => `about ${n} maths ${n === 1 ? "lesson" : "lessons"} a day`;
export function daysLine(days: DayCount, mix: Mix, test: string): string {
  const p = planPace(freshPlanInput(days, mix, test));
  return `${days} days a week: ${lessonsADay(p.perDay)}${p.tight ? ". That's a lot, so one more day would help." : " gets you through every island before the test."}`;
}
/** The plan the welcome makes, saved like the Plan page saves it. */
export function planFromWelcome(a: Pick<WelcomeAnswers, "days" | "hardest" | "testMonth">): SavedPlan {
  const x = freshPlanInput(a.days, mixFor(a.hardest), a.testMonth), pace = planPace(x);
  const today = (planToday(x, pace, planWeek(x, pace)) ?? []).flatMap((t) => (!t.done && t.act?.kind === "go" ? [{ label: t.title, sub: t.sub, target: t.act.target }] : []));
  return { days: x.days, mix: x.mix, set: true, perDay: pace.perDay, today, todayFor: planKey({ maths: { island: 0, lessonsDone: 0 }, english: { module: 0, lesson: 1 }, gat: { dailyDone: false } }) };
}
export const mixName = (h: Hardest) => MIXES[mixFor(h)].name;

/* ---------------- the first thing to do, and the Home card ---------------- */

export interface FirstStep { label: string; target: string }
/** The last welcome screen's button, and the first gold button on Home. */
export const firstStep = (feel: ReadyFeel): FirstStep =>
  feel === "new" ? { label: "See what the test looks like", target: "test-look" }
    : feel === "papers" ? { label: "Find your starting point", target: "readiness" }
      : { label: "Start your first lesson", target: "lesson" };

export interface HomeStart { feel?: ReadyFeel; seenTest: boolean; island: number; lessonsDone: number; check: CheckStatus }

/** "Find your starting point" with its next part. */
function checkCard(c: CheckStatus, other: UpNext["secondary"]): UpNext {
  const part = Math.min(CHECK_PARTS, c.partsDone + 1);
  return {
    eyebrow: `Up next · about ${PART_MINUTES} min`, title: "Find your starting point",
    detail: `A maths check in ${CHECK_PARTS} short parts. It shows what you know and what to work on first.`,
    primary: { label: c.state === "progress" ? `Continue part ${part}` : "Start part 1", target: "readiness" },
    secondary: other,
  };
}
/** A new student's Up next card. The check comes first right after lesson 1 (or at once for someone doing full papers).
 *  Once they close it, the lesson is first again and the check stays as the second button until it is done. */
export function startUpNext(up: UpNext, s: HomeStart): UpNext {
  const { check: c } = s, before = s.island === 0 && s.lessonsDone === 0;
  const lesson = { label: before ? "Go to lesson 1" : /^checkpoint/.test(up.primary.target) ? "Take the checkpoint" : `Go to lesson ${s.lessonsDone + 1}`, target: up.primary.target };
  if (before && s.feel === "new" && !s.seenTest) return {
    eyebrow: "Up next · about 2 min", title: "See what the test looks like",
    detail: "Maths, English and patterns, with one small example of each.",
    primary: { label: "Take a look", target: "test-look" }, secondary: lesson,
  };
  if (c.state === "done" || (before && s.feel !== "papers")) return up;
  if (!c.later) return checkCard(c, lesson);
  return { ...up, secondary: { label: c.state === "progress" ? `Starting point: part ${Math.min(CHECK_PARTS, c.partsDone + 1)} of ${CHECK_PARTS}` : "Find your starting point", target: "readiness" } };
}
