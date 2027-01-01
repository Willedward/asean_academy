/* Me page data (prototype v24/v25: PAGE, STUDENT, WARDROBE, RANKS, BADGES, LEAGUE; pgmod.js progressData; regmod.js
 * EN_PROG, PT_ACC, profProgBox). Everything that the props already know comes from MapProgress and Player; the rest is
 * a named sample marked `// NEW: sample until the API has it`.
 * The maths numbers follow William's API shapes: GET /api/v1/progress (lessons[], checkpoints[]) and
 * GET /api/v1/learning-home (next_action). */
import { STAGE_INFO } from "../../../art/hornbill-art";
import { ISLANDS, MODULES, RULES } from "../../../course";
import type { MapProgress, Player, Subject } from "../../../types";
import { needToPass, practiceCount } from "../../../content/course-summary";
import { mathsTally, type MathsTally } from "../../../maths-tally";

/* ---------------- shared sample numbers ---------------- */

export const HORNBILL_NAME = "Enggi"; // NEW: sample until the API has it (the name the student gave the hornbill)
export const GOOGLE_EMAIL = "dimas.saputra@example.com"; // NEW: sample until the API has it (the same as sign-up and billing)
export const SELECTION_TESTS = ["March 2027", "April 2027", "May 2027", "Not sure yet"] as const;
export const SELECTION_TEST = "April 2027"; // NEW: sample until the API has it
export const QUESTION_REPORTS_SENT = 2; // NEW: sample until the API has it
export const PARENT_LINKS_LINE = "Nothing shared yet"; // NEW: sample until the API has it

/* ---------------- wardrobe and ranks ---------------- */

export interface WardrobeItem { key: string; name: string; unlock: string; unlockLevel?: number; earned?: boolean }
export const WARDROBE: WardrobeItem[] = [
  { key: "scarf", name: "Batik scarf", unlock: "Level 3", unlockLevel: 3 },
  { key: "cap", name: "Scholar cap", unlock: "Level 5", unlockLevel: 5 },
  { key: "headphones", name: "Headphones", unlock: "Level 8", unlockLevel: 8 },
  { key: "glasses", name: "Glasses", unlock: "Level 10", unlockLevel: 10 },
  /* phase 35 (A116, provisional): a mastery reward, not "Top 3 weekly" (leaderboard rewards can hurt; plan 4.5) */
  { key: "crown", name: "Golden crown", unlock: "Master an island", earned: false }, // NEW: sample until the API has it
  { key: "flame", name: "Flame scarf", unlock: "30-day streak", earned: false }, // NEW: sample until the API has it
];
export function wardrobeOpen(w: WardrobeItem, level: number): boolean { return w.unlockLevel !== undefined ? level >= w.unlockLevel : !!w.earned; }

/** Ranks with their level ranges, from the hornbill growth stages. */
export const RANKS = STAGE_INFO.map((s, i) => {
  const next = STAGE_INFO[i + 1];
  return { rank: s.rank, levels: next ? `${s.lv} to ${next.lv - 1}` : `${s.lv}+` };
});

/* ---------------- badges ---------------- */

export type MedalIcon = "star" | "bolt" | "flame" | "target" | "snow" | "trophy" | "boat";
export type Tier = "gold" | "silver" | "bronze";
export interface Badge { name: string; how: string; icon: MedalIcon; tier: Tier; earned: boolean; got?: number; need?: number }
// NEW: sample until the API has it
export const BADGES: Badge[] = [
  { name: "First-try ace", how: "Get 10 questions right first try", icon: "star", tier: "gold", earned: true },
  { name: "Comeback kid", how: "Clear a question you gave up on", icon: "bolt", tier: "silver", earned: true },
  { name: "On fire", how: "Reach a 7-day streak", icon: "flame", tier: "gold", earned: true },
  { name: "Prime time", how: "Get Lesson 1 to proficient", icon: "target", tier: "bronze", earned: true },
  { name: "Review master", how: "Clear 20 review questions", icon: "snow", tier: "silver", earned: false, got: 12, need: 20 },
  { name: "Quest hunter", how: "Finish 30 daily quests", icon: "star", tier: "bronze", earned: false, got: 19, need: 30 },
  { name: "Number master", how: "Master island 1, Numbers", icon: "trophy", tier: "gold", earned: false, got: 2, need: 7 },
  { name: "Two weeks strong", how: "Reach a 14-day streak", icon: "flame", tier: "gold", earned: false, got: 12, need: 14 },
  { name: "Island hopper", how: "Sail to 5 islands", icon: "boat", tier: "silver", earned: false, got: 2, need: 5 },
];

/* The League's sample group is in screens/league/league-data.ts (phase 22). */

/* ---------------- maths progress (pgmod.js progressData) ---------------- */

export type LessonState = "not_started" | "in_progress" | "practice_completed" | "proficient" | "mastered";
export const PG_STATE: Record<LessonState, [string, string]> = {
  not_started: ["Not started", "ns"], in_progress: ["Started", "ip"], practice_completed: ["Retry recommended", "rr"],
  /* QA T3-03, T3-09: "Mastered" and "Proficient" are skill meter words now, so the lesson states say what happened */
  /* U-04: the same Started / Learned / Mastered words as the meter and the other subjects */
  proficient: ["Learned", "pf"], mastered: ["Island passed", "ms"],
};
export type CpState = "passed" | "in_progress" | "available" | "locked";

export interface LessonRow {
  island: number; k: number; position: number; title: string; state: LessonState; unlocked: boolean; hasContent: boolean;
  questionCount: number; resolved: number; correct: number; gaveUp: number; retry: number; pct: number;
}
export interface CheckpointRow { island: number; state: CpState; questionCount: number; lastPct: number | null; hasQuestions: boolean }
export type NextAction =
  | { type: "retry_practice" | "continue_lesson" | "start_lesson"; title: string; description: string; island: number; k: number }
  | { type: "start_checkpoint" | "resume_checkpoint"; title: string; description: string; island: number }
  | { type: "course_complete"; title: string; description: string };
export interface MathsData {
  first: boolean; tally: MathsTally; lessons: LessonRow[]; checkpoints: CheckpointRow[]; retryTotal: number; scheduled: number; nextDue: string | null; next: NextAction;
}

/** Level 1 lessons: the length of the lesson's practice paper (QA T2-12, the same count as the lesson and today's plan);
 *  Level 2 isn't written yet. */
const QUESTIONS_PER_LESSON = { planned: 5 };
/** Checkpoint questions per Level 1 island (form 1). Level 2 checkpoints aren't written yet. */
const CP_QUESTIONS = [8, 8, 8, 8, 8, 8, 8, 7, 8, 8];
const PG_PCT = [100, 86, 92, 78, 100, 83, 90, 88, 75, 96]; // NEW: sample until the API has it (right-in-the-end % per lesson)
const CP_LAST = [88, 75, 100, 88, 75, 88, 100, 88, 75, 88]; // NEW: sample until the API has it (last checkpoint score)
/** Questions waiting in Try again, by island key and lesson index. */
const TRY_AGAIN_SAMPLE: Record<string, number[]> = { n1: [1, 3, 6], n2: [1], n3: [1] }; // NEW: sample until the API has it
/** A recheck is ready on the current island (prototype rcOffers: a lesson finished 14+ days ago). */
export const RECHECK_READY_SAMPLE = true; // NEW: sample until the API has it

/** A brand-new student who hasn't started anything yet. */
export function isFirst(progress: MapProgress, player: Player): boolean {
  return progress.maths.island === 0 && progress.maths.lessonsDone === 0 && player.bestStreakDays === 0;
}

export function mathsData(progress: MapProgress, player: Player): MathsData {
  const first = isFirst(progress, player);
  const cur = progress.maths.island, done = progress.maths.lessonsDone, finale = cur >= ISLANDS.length;
  const lessons: LessonRow[] = [], checkpoints: CheckpointRow[] = [];
  let prevOk = true;
  ISLANDS.forEach((isl, i) => {
    const n = isl.lessons.length, past = finale || i < cur, isCur = !finale && i === cur, allDone = isCur && done >= n;
    const cpPassed = past, written = isl.level === 1;
    const due = TRY_AGAIN_SAMPLE[isl.key] ?? [];
    isl.lessons.forEach((title, k) => {
      const qc = (written ? practiceCount(i, k) : null) ?? QUESTIONS_PER_LESSON.planned;
      let st: LessonState = "not_started", res = 0, cor = 0, gave = 0;
      if (!first && (past || (isCur && (allDone || k < done)))) {
        st = cpPassed ? "mastered" : "proficient"; res = qc;
        cor = Math.max(Math.ceil(qc * 0.7), Math.round((qc * (PG_PCT[(i * 7 + k) % PG_PCT.length] ?? 100)) / 100));
      } else if (!first && isCur && k === done && !allDone) {
        /* the current stop: part-way through, or practice finished under 70% ("retry recommended") */
        if (done % 2 === 1) { st = "practice_completed"; res = qc; cor = Math.max(1, Math.floor(qc * 0.5)); gave = 1; } // NEW: sample until the API has it
        else { st = "in_progress"; res = Math.max(1, Math.floor(qc / 2)); cor = Math.max(0, res - 1); }
      }
      const retry = (st !== "not_started" && !first && due.includes(k) ? 1 : 0) + (st === "practice_completed" ? 2 : 0);
      lessons.push({
        island: i, k, position: k + 1, title, state: st, unlocked: prevOk || st !== "not_started", hasContent: written,
        questionCount: qc, resolved: res, correct: cor, gaveUp: gave, retry, pct: res ? Math.round((cor / res) * 100) : 0,
      });
      prevOk = st === "proficient" || st === "mastered";
    });
    let cst: CpState = "locked", last: number | null = null;
    if (cpPassed) { cst = "passed"; last = CP_LAST[i % 10] ?? 88; }
    else if (isCur && !first && allDone) cst = "available";
    checkpoints.push({ island: i, state: cst, questionCount: CP_QUESTIONS[i] ?? 8, lastPct: last, hasQuestions: written });
  });
  const retryTotal = lessons.reduce((a, l) => a + l.retry, 0);
  return {
    first, tally: mathsTally(progress.maths), lessons, checkpoints, retryTotal,
    scheduled: first ? 0 : retryTotal + 3,
    nextDue: first ? null : retryTotal ? "today" : "tomorrow",
    next: nextAction(lessons, checkpoints),
  };
}

const need = (c: CheckpointRow) => needToPass(c.questionCount);

function nextAction(lessons: LessonRow[], cps: CheckpointRow[]): NextAction {
  const isl = (i: number) => ISLANDS[i]!;
  const c = cps.find((x) => x.state === "available");
  if (c) return c.lastPct != null
    ? { type: "start_checkpoint", title: `Try the ${isl(c.island).code} checkpoint again`, description: `Last score ${c.lastPct}%. New questions this time. Pass with ${need(c)} of ${c.questionCount} to sail on.`, island: c.island }
    : { type: "start_checkpoint", title: `Take the ${isl(c.island).code} checkpoint`, description: `Every lesson on ${isl(c.island).title} is done. Pass with ${need(c)} of ${c.questionCount} to sail on.`, island: c.island };
  const r = lessons.find((l) => l.state === "practice_completed");
  if (r) return { type: "retry_practice", title: `Practise lesson ${r.position} again`, description: `${r.title}. You scored under 70% or used Show me how. One more round moves your skill meter up.`, island: r.island, k: r.k };
  const p = lessons.find((l) => l.state === "in_progress");
  if (p) return { type: "continue_lesson", title: `Continue lesson ${p.position}`, description: `${p.title}. You're part-way through.`, island: p.island, k: p.k };
  const s = lessons.find((l) => l.state === "not_started" && l.unlocked);
  if (s) return { type: "start_lesson", title: `Start lesson ${s.position} on island ${s.island + 1}`, description: `${s.title}. About 10 minutes.`, island: s.island, k: s.k };
  return { type: "course_complete", title: "Every island is done", description: "Keep your islands fresh with review and mixed practice." };
}

export function mathsCounts(d: MathsData) {
  /* lessons and islands from the one maths count (map-builder mathsTally), the same numbers the map shows */
  const all = d.lessons, t = d.first ? { lessonsDone: 0, islandsDone: 0 } : d.tally;
  const res = all.reduce((a, l) => a + l.resolved, 0), cor = all.reduce((a, l) => a + l.correct, 0);
  return { prof: t.lessonsDone, total: d.tally.lessonsTotal, lessonPct: d.first ? 0 : d.tally.pct, mastered: t.islandsDone, cps: d.tally.islandsTotal, res, pct: res ? Math.round((cor / res) * 100) : 0 };
}

/** The short "Next" line on the All view, e.g. "Practise again, Island 3 lesson 4". */
export function mathsNextShort(na: NextAction): string {
  if (na.type === "course_complete") return "Review and mixed practice";
  const n = ISLANDS[na.island]?.n ?? na.island + 1;
  if (!("k" in na)) return `Island ${n} checkpoint`;
  return `${{ retry_practice: "Practise again", continue_lesson: "Continue", start_lesson: "Start" }[na.type]}, Island ${n} lesson ${na.k + 1}`;
}

/* ---------------- English (regmod.js EN_PROG, enCounts) ---------------- */

export type EnState = "ns" | "ip" | "pf";
/** Lesson states for each module: finished modules are proficient, the current one is part-way, the rest not started. */
export function enLessonStates(progress: MapProgress, k: number): EnState[] {
  const m = MODULES[k]; if (!m) return [];
  const e = progress.english;
  return Array.from({ length: m.lessons }, (_, j) =>
    e.done.includes(k) ? "pf" : k === e.module ? (j < e.lesson - 1 ? "pf" : j === e.lesson - 1 ? "ip" : "ns") : "ns");
}
export function enCounts(progress: MapProgress) {
  let tot = 0, pf = 0;
  MODULES.forEach((m, k) => { tot += m.lessons; pf += enLessonStates(progress, k).filter((x) => x === "pf").length; });
  return { tot, pf, stops: progress.english.done.length };
}
// NEW: sample until the API has it
export const EN_SAMPLE = {
  knownWell: 15, rightFirstTry: 78, chest: { new: 12, learning: 21, known: 15 },
  next: { title: "E1 · Lesson 2: Word class and word family", description: "Use noun, verb, adjective and adverb forms to rule out options that can't fit.", short: "E1 lesson 2, Word class and word family" },
};

/* ---------------- GAT (regmod.js PT_ACC, ptCounts) ---------------- */

/** Accuracy per GAT lesson from drills and Today's 5. */
export const PT_ACC: Record<string, number> = { look: 92, say: 88, check: 85, each: 78, turn: 64, grids: 0, overlays: 0, space: 0, speed: 0 }; // NEW: sample until the API has it
export function ptPractised(progress: MapProgress, id: string): boolean { return progress.gat.practised.includes(id) || (PT_ACC[id] ?? 0) > 0; }
export function ptCounts(progress: MapProgress) { return { done: RULES.filter((r) => ptPractised(progress, r.id)).length, tot: RULES.length }; }
// NEW: sample until the API has it
export const GAT_SAMPLE = {
  dailyDays: 14, dailyGot: 4, solved: 86, firstTry: 74, bestMock: { got: 63, max: 100, line: "100 in 60 min", date: "12 Oct" },
  last14: [5, 4, 3, 5, 0, 4, 5, 2, 4, 5, 0, 3, 5],
};

/* ---------------- All subjects ---------------- */

// NEW: sample until the API has it
export const WEEK_SAMPLE = {
  range: "Mon 19 to Sun 25 October", total: "2 h 40 min on 4 days",
  split: [{ subject: "maths" as Subject, label: "Maths", mins: 110, text: "1 h 50 min", col: "#2fb5a5" }, { subject: "english" as Subject, label: "English", mins: 40, text: "40 min", col: "#e07a5f" }, { subject: "patterns" as Subject, label: "GAT", mins: 10, text: "10 min", col: "#c87a1e" }],
  strong: [
    { subject: "maths" as Subject, acc: "#2fb5a5", strong: "Numbers, Ratio", next: "Percentage, lesson 4" },
    { subject: "english" as Subject, acc: "#e07a5f", strong: "spelling", next: "word families" },
    { subject: "patterns" as Subject, acc: "#c87a1e", strong: "Complete the picture", next: "Two rules at once" },
  ],
};

/* ---------------- readiness check (dgResultHtml), the sample report ---------------- */

export interface ReadyGroup { code: string; title: string; level: 1 | 2; got: number; max: number }
export type Band = "getting_started" | "on_track" | "ahead";
export const BAND: Record<Band, string> = { getting_started: "Getting started", on_track: "On track", ahead: "Ahead" };
// NEW: sample until the API has it (the prototype's "See a sample report")
export const SAMPLE_READINESS = {
  got: 66, max: 112, pct: 58.9, band: "on_track" as Band,
  groups: [
    { code: "N1", title: "Numbers and their operations", level: 1, got: 6, max: 6 },
    { code: "N2", title: "Ratio and proportion", level: 1, got: 3, max: 6 },
    { code: "N3", title: "Percentage", level: 1, got: 7, max: 7 },
    { code: "N4", title: "Rate and Speed", level: 1, got: 2, max: 5 },
    { code: "N5", title: "Algebraic expressions and formulae", level: 1, got: 6, max: 6 },
    { code: "N6", title: "Functions and graphs", level: 1, got: 6, max: 6 },
    { code: "N7", title: "Equations and inequalities", level: 1, got: 7, max: 7 },
    { code: "G1", title: "Angles, triangles and polygons", level: 1, got: 3, max: 6 },
    { code: "G5", title: "Mensuration", level: 1, got: 3, max: 6 },
    { code: "S1", title: "Data handling and analysis", level: 1, got: 3, max: 5 },
    { code: "N2", title: "Ratio and proportion", level: 2, got: 5, max: 5 },
    { code: "N5", title: "Algebraic expressions and formulae", level: 2, got: 2, max: 6 },
    { code: "N6", title: "Functions and graphs", level: 2, got: 2, max: 5 },
    { code: "N7", title: "Equations and inequalities", level: 2, got: 3, max: 5 },
    { code: "G2", title: "Congruence and similarity", level: 2, got: 2, max: 6 },
    { code: "G4", title: "Pythagoras' theorem and trigonometry", level: 2, got: 3, max: 6 },
    { code: "G5", title: "Mensuration", level: 2, got: 3, max: 7 },
    { code: "S1", title: "Data handling and analysis", level: 2, got: 0, max: 6 },
    { code: "S2", title: "Probability", level: 2, got: 0, max: 6 },
  ] as ReadyGroup[],
  /** Where to start: the lowest Level 1 topic and the lesson for the first outcome missed there. */
  start: { code: "N4", title: "Rate and Speed", island: 3, k: 1, got: 2, max: 5 },
};
/** Decision 2 (2 Dec 2026): one readiness picture everywhere, the one the app computes: the band plus marks.
 *  Ahead starts at 80% of the marks (the report's own cut-off), shown in marks: 90 of 112. */
export const aheadFrom = (max: number) => Math.ceil(max * 0.8);
/** "On track, 66 of 112 marks" */
export const readinessLine = (r: { band: Band; got: number; max: number } = SAMPLE_READINESS) => `${BAND[r.band]}, ${r.got} of ${r.max} marks`;
export function groupPct(g: ReadyGroup): number { return Math.round((g.got / g.max) * 100); }
/** Lowest topics first (stable, like the prototype's sort). */
export function lowestGroups(n: number): ReadyGroup[] { return SAMPLE_READINESS.groups.slice().sort((a, b) => groupPct(a) - groupPct(b)).slice(0, n); }
export function strengths(): ReadyGroup[] { return SAMPLE_READINESS.groups.filter((g) => groupPct(g) >= 80).sort((a, b) => a.code.localeCompare(b.code)); }
