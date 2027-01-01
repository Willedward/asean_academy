/* ------------------------------------------------------------------------------------------------
 * The GAT course, rebuilt 4 Dec 2026 from a recent winner's report (nearly all 3x3 picture grids, 4 choices) and the
 * research of the same day (vault: design/gat-research-2026-12): 3 toolkit lessons, then 5 pattern groups with the two
 * the report points at first (one of each, turning parts), then speed and test day.
 * A lesson: the idea, how it works (with a small thing to touch), worked example, spot the difference,
 * finish it, two alone (each followed by "which rule was it?"), 3 quick questions. The puzzles come from gatgen and
 * the words from gat-notes; this file only says which.
 * ---------------------------------------------------------------------------------------------- */
import { GAT_NOTES, type GatNote } from "./gat-notes";
import { GAT_CHOICES, GAT_FAMILIES, familyOfKind, make, type Kind, type Question } from "./gatgen";

export type LessonId = keyof typeof GAT_NOTES;
/** How "which rule was it?" and "spot the difference" are labelled: the puzzle family, the feature that changes, how the
 *  parts change (one of each, or moving step by step), or how many rules there are. */
export type LabelBy = "family" | "feature" | "how" | "count";

export interface GatLesson {
  id: LessonId;
  /** Toolkit lessons teach the method; groups teach patterns; "test" is speed and test day. */
  part: "toolkit" | "group" | "test";
  name: string;
  tag: "" | "Start" | "Hard";
  short: string;
  note: GatNote;
  /** The pattern families it teaches (drills mix them). */
  families: string[];
  /** Puzzle kinds for each step: the worked example, finish it, two alone. */
  kinds: Kind[];
  /** The two kinds shown side by side in "spot the difference". */
  contrast?: [Kind, Kind];
  labelBy: LabelBy;
}

/** The speed set: 20 mixed 3x3 grids, the kinds the test is reported to use most, so you must spot the rule each time. */
const SPEED_KINDS: Kind[] = ["1rule", "turn", "nested", "swap", "slices", "2rule", "turnswap", "pics2", "corners", "swap", "bothways", "turn", "3rule", "turnswap", "slices", "dotsum", "nested", "2rule", "turnswap", "series"];

export const GAT_LESSONS: GatLesson[] = [
  { id: "look", part: "toolkit", name: "The checklist", tag: "Start", short: "Six things can change. Check them one at a time.", note: GAT_NOTES.look,
    families: ["one"], kinds: ["1rule"], labelBy: "feature" },
  { id: "say", part: "toolkit", name: "Say it first", tag: "Start", short: "Describe the answer before you read the choices.", note: GAT_NOTES.say,
    families: ["one", "pics"], kinds: ["1rule", "pics1"], labelBy: "feature" },
  { id: "check", part: "toolkit", name: "Check it", tag: "Start", short: "Test your rule on one more row before you choose.", note: GAT_NOTES.check,
    families: ["one", "two"], kinds: ["1rule", "pics1", "1rule", "2rule", "1rule"], labelBy: "feature" },
  { id: "each", part: "group", name: "One of each", tag: "", short: "Every row has the same three, in a new order.", note: GAT_NOTES.each,
    families: ["swap", "pics"], kinds: ["pics1", "swap", "pics2", "swap", "swap", "pics2"], contrast: ["swap", "turn"], labelBy: "how" },
  { id: "turn", part: "group", name: "Turning parts", tag: "Hard", short: "Parts move round the shape, the same stops each time.", note: GAT_NOTES.turn,
    families: ["turn", "turnswap", "slices", "corners"], kinds: ["turn", "turn", "slices", "turnswap", "turn", "slices", "corners", "turnswap"], contrast: ["turn", "turnswap"], labelBy: "how" },
  { id: "grids", part: "group", name: "Two and three rules", tag: "Hard", short: "Found one? Look for one more.", note: GAT_NOTES.grids,
    families: ["two", "three", "nested", "bothways"], kinds: ["nested", "2rule", "nested", "2rule", "3rule", "bothways", "nested", "3rule"], contrast: ["2rule", "3rule"], labelBy: "count" },
  { id: "overlays", part: "group", name: "Put them together", tag: "Hard", short: "Pictures 1 and 2 make picture 3.", note: GAT_NOTES.overlays,
    families: ["dotsum", "join", "keep", "cancel", "twoblank", "inout", "addsub", "halfjoin", "hatch", "mixop"], kinds: ["dotsum", "cancel", "keep", "join", "twoblank", "inout", "cancel", "halfjoin", "addsub", "hatch", "mixop"], contrast: ["keep", "cancel"], labelBy: "family" },
  { id: "space", part: "group", name: "Special grids", tag: "", short: "Mirror, instruction picture, moving square, rows and textures.", note: GAT_NOTES.space,
    families: ["mirror", "instruct", "motion", "series", "middle", "picture", "ab"], kinds: ["mirror", "instruct", "motion", "mirror", "instruct", "series", "seriesmid", "texture"], contrast: ["mirror", "instruct"], labelBy: "family" },
  { id: "speed", part: "test", name: "Speed and test day", tag: "", short: "36 seconds a question, and the last 10 minutes.", note: GAT_NOTES.speed,
    families: [], kinds: SPEED_KINDS, labelBy: "count" },
];
/** Puzzles in a drill: 12 for a lesson, 20 for the speed set, 8 for one puzzle type. 10 of 12 right counts as learned (4 in 5). It was
 * 6 of 8 until 4 Dec 2026: a student who is right only 60% of the time passes that 32% of the time by luck, and 10 of 12 only 8%
 * (research of 4 Dec 2026, file 01). */
export const drillCount = (id: string) => (id === "speed" ? 20 : GAT_LESSONS.some((l) => l.id === id) ? 12 : 8);
export const drillPass = (count: number) => Math.ceil(count * 0.8);

/* ---------------- Spot the pattern: see the rule, don't solve ---------------- */

/** Recognition practice (Kellman, Massey and Son 2010: short "which structure is it?" sets made students faster at algebra with no loss
 * of accuracy; not yet tested on picture grids). Five patterns, each with a puzzle kind that shows it clearly. */
export const SPOT_LABELS = ["One of each", "Parts turn", "Turn and one of each", "Step by step", "Pictures 1 and 2 make 3"] as const;
export type SpotLabel = (typeof SPOT_LABELS)[number];
export const SPOT_COUNT = 15;
/** What to look for, shown after each answer. */
export const SPOT_WHY: Record<SpotLabel, string> = {
  "One of each": "Every row has the same three things in a new order.",
  "Parts turn": "The small parts move round the shape, the same number of stops each time.",
  "Turn and one of each": "One part moves round by the same stops. Another is one of each in every row.",
  "Step by step": "Something goes up or down by the same amount each time.",
  "Pictures 1 and 2 make 3": "Add, join or cancel the first two pictures and you get the third.",
};
const SPOT_KINDS: [Kind, SpotLabel][] = [["swap", "One of each"], ["turn", "Parts turn"], ["dotsum", "Pictures 1 and 2 make 3"], ["turnswap", "Turn and one of each"], ["1rule", "Step by step"],
  ["pics1", "One of each"], ["slices", "Parts turn"], ["cancel", "Pictures 1 and 2 make 3"], ["turnswap", "Turn and one of each"], ["bothways", "Step by step"], ["pics2", "One of each"], ["turn", "Parts turn"], ["join", "Pictures 1 and 2 make 3"]];
/** True when the puzzle shows only this pattern (some kinds sometimes add a second rule). */
function showsOnly(q: Question, label: SpotLabel): boolean {
  const ks = changing(q).map((r) => r.kind), each = (k: string) => k === "dist3" || k === "swap";
  if (label === "One of each") return ks.every(each);
  if (label === "Parts turn") return ks.every((k) => k === "turn");
  if (label === "Turn and one of each") return ks.includes("turn") && ks.some(each);
  if (label === "Step by step") return ks.every((k) => k === "prog" || k === "bothways");
  return true;
}
/** The next pattern to spot: `n` counts up, `seed` keeps it new. Never the same pattern twice in a row. */
export function spotPuzzle(n: number, seed: number): { q: Question; label: SpotLabel } {
  const order = SPOT_KINDS.map((_, i) => i).sort((a, b) => ((a * 7 + seed * 3) % 13) - ((b * 7 + seed * 3) % 13)), list = order.map((i) => SPOT_KINDS[i]!);
  let [kind, label] = list[n % list.length]!;
  if (n > 0 && list[(n - 1) % list.length]![1] === label) [kind, label] = SPOT_KINDS.find((x) => x[1] !== label && x[1] !== list[(n + 1) % list.length]![1])!;
  for (let t = 0; t < 400; t++) { const q = make(kind, (seed * 131 + n * 17 + t) * 7919 + 13, { options: GAT_CHOICES }); if (q && showsOnly(q, label)) return { q, label }; }
  throw new Error(`no ${kind} puzzle that shows ${label}`);
}

export function lessonById(id: string): GatLesson {
  return GAT_LESSONS.find((l) => l.id === id) ?? GAT_LESSONS[0]!;
}
/** The lesson that teaches a puzzle family (for "Learn it" from mock results). */
export function lessonOfFamily(famId: string): GatLesson {
  return GAT_LESSONS.find((l) => l.part === "group" && l.families.includes(famId)) ?? GAT_LESSONS[0]!;
}

const FEATURE_LABEL: Record<string, string> = { shape: "Shape", size: "Size", fill: "Shading", count: "Number", rot: "Direction", position: "Position" };
const HOW_LABEL = ["One of each", "Step by step", "Both, in different parts"], COUNT_LABEL = ["One rule", "Two rules", "Three rules"];
/** Rule kinds where a value moves on by the same step each time (the others are "one of each"). */
const STEP_KINDS = ["turn", "prog"];
/** The rules a student has to find: "row" means a thing that only stays the same along each row, so it is not counted. */
const changing = (q: Question) => q.rules.filter((r) => r.kind !== "row");
/** The answer to "which rule was it?" for a puzzle, in this lesson's terms. */
export function labelOf(q: Question, by: LabelBy): string {
  if (by === "count") return COUNT_LABEL[Math.min(3, Math.max(1, changing(q).length)) - 1]!;
  if (by === "how") {
    if (q.rules.some((r) => r.kind === "places")) return HOW_LABEL[0]!; // corners that change places: one of each, not a step
    const step = q.rules.some((r) => STEP_KINDS.includes(r.kind)), each = changing(q).some((r) => !STEP_KINDS.includes(r.kind)); return step && each ? HOW_LABEL[2]! : HOW_LABEL[step ? 1 : 0]!; }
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
  if (lesson.labelBy === "how") return HOW_LABEL;
  if (lesson.labelBy === "count") return COUNT_LABEL;
  const pool = lesson.labelBy === "family"
    ? lesson.families.map((f) => GAT_FAMILIES.find((x) => x.id === f)?.name ?? f)
    : ["Shape", "Size", "Shading", "Number", "Direction", "Position"];
  /* a puzzle with two rules: its second rule is right too, so it can't be one of the wrong labels */
  const also = q.rules.map((r) => FEATURE_LABEL[r.attr]);
  const others = pool.filter((x) => x !== right && !also.includes(x));
  const a = others[seed % others.length]!, b = others[(seed + 1 + Math.floor(others.length / 2)) % others.length]!;
  const three = [...new Set([right, a, b])];
  while (three.length < 3) { const x = others.find((o) => !three.includes(o)); if (!x) break; three.push(x); }
  return three.sort((x, y) => ((x.length * 7 + seed) % 5) - ((y.length * 7 + seed) % 5));
}

/** The 4-step routine (Look, Say, Match, Check), shown on the GAT home and in every lesson. */
export const ROUTINE: [string, string][] = [["Look", "Go down the checklist, one thing at a time"], ["Say", "Describe the missing picture in words"], ["Match", "Find it. Cross out choices that break a rule"], ["Check", "Test the rule on one more row"]];

/* ---------------- shared GAT names and notes (QA 3 Nov 2026: T3-01, T3-21, T4-15) ---------------- */

/** G31 (3 Nov 2026): Alvaro marked the generated GAT puzzles as wrong for now (many are in the wrong format). Until
 * the details come and the bank is fixed, every place that shows GAT puzzles says so, calmly: Today's 5, lessons,
 * drills, mocks and results, Practise > GAT and Full mocks, Me > Progress. Turn it off here when G31 is closed. */
export const GAT_UNDER_REVIEW = true;
/** The short tag (top bars, cards). */
export const GAT_REVIEW_TAG = "Practice puzzles: being checked";
/** The full note, one calm line on GAT home only (Impeccable critique, 8 Nov 2026). */
export const GAT_REVIEW_NOTE = "Our GAT puzzles are still being reviewed. The real test may look a little different.";

/** Wrong answers and marks (G29, 4 Dec 2026): one recent winner's word, not confirmed, so students always see it said that way. */
export const GAT_PENALTY_NOTE = "One recent scholarship winner told us wrong answers don't lose marks. That is one person's report, not confirmed by MOE, so follow the instructions on test day.";

/** Where to be on the clock in a 100 in 60 mock: [questions done, minute]. Ours (research of 4 Dec 2026, file 03): quicker on the
 * easy early parts, then 10 minutes at the end for blanks and flags. Not an official plan and not tested on students yet. */
export const GAT_CHECKPOINTS: readonly (readonly [number, number])[] = [[20, 8], [40, 17], [60, 27], [80, 38], [100, 50]];

/** One name for the daily set everywhere. */
export const GAT_DAILY_NAME = "Today's 5";
export const GAT_DAILY_COUNT = 5;
/** 5 puzzles at the GAT pace of 36 s a question (lib/pacing.ts GAT_SECONDS_PER_QUESTION, W81): about 3 minutes. */
export const GAT_DAILY_MINUTES = 3;
/** One name for each mock format (the top bar, the intro, GAT home, Full mocks). */
export const GAT_MOCK_NAME = { "2024": "100 in 60", classic: "Classic 48 in 20 (parked)" } as const;
