/* ------------------------------------------------------------------------------------------------
 * The GAT course (study plan of 2 Nov 2026): 3 toolkit lessons, then 5 rule groups, in Klauer's order
 * (spot what is the same, follow a change, build whole grids). Replaces the 14 one-per-family rule lessons.
 * Each lesson runs the same 6 steps: try first, worked example, spot the difference, finish it, two alone
 * (each followed by "which rule was it?"). The puzzles come from gatgen; this file only says which.
 * Study plan: https://claude.ai/artifact/EkcxhaFXujdA8kBs4HPjiy
 * ---------------------------------------------------------------------------------------------- */
import { GAT_FAMILIES, familyOfKind, type Kind, type Question } from "./gatgen";

export type LessonId = "look" | "say" | "check" | "odd" | "seq" | "grids" | "overlays" | "space";
/** How "which rule was it?" and "spot the difference" are labelled: the puzzle family, or the feature that changes. */
export type LabelBy = "family" | "feature";

export interface GatLesson {
  id: LessonId;
  /** Toolkit lessons teach the method; groups teach rules. */
  part: "toolkit" | "group";
  name: string;
  tag: "" | "Start" | "Hard";
  short: string;
  /** What the lesson is about, 2 or 3 sentences shown on its first card. */
  intro: string;
  /** The rule families it teaches (drills mix them). */
  families: string[];
  /** Puzzle kinds for each step: try first, the worked example, finish it, two alone. Contrast picks two different ones. */
  kinds: Kind[];
  labelBy: LabelBy;
}

export const GAT_LESSONS: GatLesson[] = [
  { id: "look", part: "toolkit", name: "The checklist", tag: "Start", short: "Six things can change. Check them one at a time.",
    intro: "Every picture puzzle changes one or more of six things: shape, size, shading, number, direction and position. Strong solvers don't stare at the whole picture. They go down the list, one thing at a time, like a doctor's checklist.",
    families: ["one"], kinds: ["1rule"], labelBy: "feature" },
  { id: "say", part: "toolkit", name: "Say it first", tag: "Start", short: "Describe the answer before you read the choices.",
    intro: "The wrong choices are traps: each one looks almost right. So work out the missing picture first and say it in words, like \"two black triangles pointing left\". Then look down and find it.",
    families: ["one", "ab"], kinds: ["1rule", "2x2"], labelBy: "feature" },
  { id: "check", part: "toolkit", name: "Check it", tag: "Start", short: "Test your rule on one more row before you choose.",
    intro: "Most traps copy a picture already in the grid, or get one thing wrong. Before you choose, test your rule on another row or column. If it works there too, you have it.",
    families: ["ab", "one"], kinds: ["2x2", "2x2two", "1rule"], labelBy: "feature" },
  { id: "odd", part: "group", name: "Odd one out", tag: "", short: "All but one share something. Find the one that doesn't.",
    intro: "Use the checklist across all the pictures: which feature do all of them but one share? This is the checklist working on its own, and it is the first step in every other rule.",
    families: ["odd"], kinds: ["odd"], labelBy: "feature" },
  { id: "seq", part: "group", name: "Sequences", tag: "", short: "Next in the row, fill the middle, number series.",
    intro: "Here something changes step by step along one line: the number goes up, the arrow turns, the shading takes turns. Find the step, then take one more. If the gap is in the middle, check from both sides.",
    families: ["series", "middle", "number", "one"], kinds: ["series", "seriesmid", "number", "1rule"], labelBy: "family" },
  { id: "grids", part: "group", name: "Pairs and grids", tag: "Hard", short: "A is to B, moving square, two and three rules.",
    intro: "Now the rules run in two directions at once, and often two or three features change together. Find one feature's rule at a time, then put them together. This group takes the most practice, and it lifts every other type too.",
    families: ["ab", "motion", "two", "three", "instruct"], kinds: ["2x2two", "motion", "2rule", "3rule", "instruct"], labelBy: "family" },
  { id: "overlays", part: "group", name: "Overlays", tag: "Hard", short: "Lines added, kept or cancelled when pictures stack.",
    intro: "Imagine putting the first two pictures on top of each other. Which lines stay? All of them (join), only shared ones (keep), only the ones not shared (cancel), or something in between. These are the rules students know least, so they are worth the most.",
    families: ["join", "keep", "cancel", "addsub", "halfjoin", "hatch", "mixop"], kinds: ["join", "keep", "cancel", "addsub", "halfjoin", "hatch", "mixop"], labelBy: "family" },
  { id: "space", part: "group", name: "Shape space", tag: "", short: "Complete the pattern, the picture, the mirror.",
    intro: "Here the picture itself is the pattern: a texture that repeats, lines that bend, a grid seen in a mirror. Follow the pattern into the gap from every side.",
    families: ["picture", "mirror"], kinds: ["texture", "picture", "mirror"], labelBy: "family" },
];

export function lessonById(id: string): GatLesson {
  return GAT_LESSONS.find((l) => l.id === id) ?? GAT_LESSONS[0]!;
}
/** The lesson that teaches a puzzle family (for "Learn it" from mock results). */
export function lessonOfFamily(famId: string): GatLesson {
  return GAT_LESSONS.find((l) => l.part === "group" && l.families.includes(famId)) ?? GAT_LESSONS[0]!;
}

const FEATURE_LABEL: Record<string, string> = { shape: "Shape", size: "Size", fill: "Shading", count: "Number", rot: "Direction", position: "Position" };
/** The answer to "which rule was it?" for a puzzle, in this lesson's terms. */
export function labelOf(q: Question, by: LabelBy): string {
  if (by === "family") return GAT_FAMILIES.find((f) => f.kinds.includes(q.kind))?.name ?? "";
  if (q.type === "motion") return "Position";
  const r = q.rules[0];
  if (q.type === "2x2" && r?.detail) return FEATURE_LABEL[r.detail[0]] ?? "Shading";
  if (q.type === "odd" && r?.kind === "even") return "Number";
  return FEATURE_LABEL[r?.attr ?? ""] ?? familyOfKind(q.kind).name;
}
/** Three labels to choose from for "which rule was it?": the right one and two others from the same lesson (or the checklist). */
export function labelChoices(q: Question, lesson: GatLesson, seed: number): string[] {
  const right = labelOf(q, lesson.labelBy);
  const pool = lesson.labelBy === "family"
    ? lesson.families.map((f) => GAT_FAMILIES.find((x) => x.id === f)?.name ?? f)
    : ["Shape", "Size", "Shading", "Number", "Direction", "Position"];
  const others = pool.filter((x) => x !== right);
  const a = others[seed % others.length]!, b = others[(seed + 1 + Math.floor(others.length / 2)) % others.length]!;
  const three = [...new Set([right, a, b])];
  while (three.length < 3) { const x = others.find((o) => !three.includes(o)); if (!x) break; three.push(x); }
  return three.sort((x, y) => ((x.length * 7 + seed) % 5) - ((y.length * 7 + seed) % 5));
}

/** The 4-step routine (Look, Say, Match, Check), shown on the GAT home and in every lesson. */
export const ROUTINE: [string, string][] = [["Look", "Go down the checklist, one thing at a time"], ["Say", "Describe the missing picture in words"], ["Match", "Then find it in the choices"], ["Check", "Test the rule on one more row"]];

/* ---------------- shared GAT names and notes (QA 3 Nov 2026: T3-01, T3-21, T4-15) ---------------- */

/** G31 (3 Nov 2026): Alvaro marked the generated GAT puzzles as wrong for now (many are in the wrong format). Until
 * the details come and the bank is fixed, every place that shows GAT puzzles says so, calmly: Today's 5, lessons,
 * drills, mocks and results, Practise > GAT and Full mocks, Me > Progress. Turn it off here when G31 is closed. */
export const GAT_UNDER_REVIEW = true;
/** The short tag (top bars, cards). */
export const GAT_REVIEW_TAG = "Practice puzzles: being checked";
/** The full note, one calm line on GAT home only (Impeccable critique, 8 Nov 2026). */
export const GAT_REVIEW_NOTE = "Our GAT puzzles are still being reviewed. The real test may look a little different.";

/** One name for the daily set everywhere. */
export const GAT_DAILY_NAME = "Today's 5";
export const GAT_DAILY_COUNT = 5;
/** 5 puzzles at the GAT pace of 36 s a question (lib/pacing.ts GAT_SECONDS_PER_QUESTION, W81): about 3 minutes. */
export const GAT_DAILY_MINUTES = 3;
/** One name for each mock format (the top bar, the intro, GAT home, Full mocks). */
export const GAT_MOCK_NAME = { "2024": "100 in 60", classic: "Classic 48 in 20 (parked)" } as const;
