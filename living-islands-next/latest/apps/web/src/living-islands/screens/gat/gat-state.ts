/* ------------------------------------------------------------------------------------------------
 * State of the GAT screens (prototype patmod.js: the PT object, ptOpen, ptStart, ptFinishMock, ptDemoResults).
 * Plain functions that take a state and return the next one, so GatScreen only stores it.
 * ---------------------------------------------------------------------------------------------- */

import { GAT_LESSONS, drillCount, lessonById } from "../../lib/gat-curriculum";
import { isGuess } from "../../lib/pacing";
import { GAT_CHOICES, GAT_FAMILIES, MODES, familyById, familyOfKind, make, mock, mockPaceOf, type Kind, type MockMode, type Question } from "../../lib/gatgen";

export type GatView = "home" | "guide" | "spot" | "daily" | "lesson" | "drill" | "mintro" | "mock" | "results";
/** What is on screen ("q" = a question: daily, drill, mock or review). */
export type Screen = "home" | "guide" | "spot" | "lesson" | "mintro" | "q" | "results" | "ddone" | "drilldone";
export type Mode = "" | "daily" | "drill" | "mock" | "review" | "mockdone";

/** `blank`: questions left unanswered (not counted against a rule, T3-24). */
export interface MockResult { got: number; tot: number; wrongFam: Record<string, number>; used: number; xp: number; blank?: number }

export interface GatState {
  view: Screen;
  mode: Mode;
  /** Lesson id (look, say, check, each, turn, grids, overlays, space, speed) or rule family id, for the lesson and the drill. */
  fam: string;
  /** Lessons done so far (props + this visit): Today's 5 mixes their puzzle kinds. */
  learned: string[];
  mock: MockMode;
  /** The lesson's worked example. */
  lq: Question | null;
  /** "Show me": the answer and the rule are shown. */
  show: boolean;
  /* the set being answered */
  qs: Question[];
  n: number;
  picked: number[];
  checked: boolean[];
  hints: number[];
  times: number[];
  flags: boolean[];
  /** Choice tapped after answering, to see why it is wrong (-1 = none). */
  why: number;
  /** Mock: question map open; the "anything not answered?" check before finishing. */
  map: boolean;
  endAsk: boolean;
  /** XP earned in this set, and on the last question. */
  xp: number;
  lastXp: number;
  /** Today's 5 played again after it was done today: a practice round with no XP or league points. */
  practice?: boolean;
  /** Mock: seconds left. */
  left: number;
  res: MockResult | null;
  /** Next seed for new puzzles (every puzzle is new, and reproducible from its seed). */
  seed: number;
  daily: { done: boolean; got: number };
  /** Rules drilled in this visit (added to the practised list from props). */
  famDone: string[];
  /** All XP earned here, for the XP chip when the parent does not pass a total. */
  gained: number;
  /** The hornbill in the top bar nods after a right answer. */
  nod: boolean;
}

/** Prototype starting seed (PT.seed). */
const FIRST_SEED = 9100;

export function initialState(dailyDone: boolean, dailyScore?: number, learned: string[] = []): GatState {
  return {
    view: "home", mode: "", fam: "look", learned, mock: "2024", lq: null, show: false,
    qs: [], n: 0, picked: [], checked: [], hints: [], times: [], flags: [], why: -1, map: false, endAsk: false,
    xp: 0, lastXp: 0, left: 0, res: null, seed: FIRST_SEED, daily: { done: dailyDone, got: dailyScore ?? -1 }, famDone: [], gained: 0, nod: false,
  };
}

/** One new puzzle of a kind (prototype ptMake). Returns it with the next seed. */
export function makeOne(seed: number, kind: Kind, settings?: { colour?: boolean }): [Question, number] {
  let q: Question | null = null, t = 0, s = seed;
  while (!q && t++ < 20) q = make(kind, s++ * 7919 + 13, { options: GAT_CHOICES, ...settings });
  if (!q) throw new Error(`no ${kind} puzzle`);
  return [q, s];
}

/** Open a lesson (a family id from mock results opens the lesson that teaches it). The lesson screen builds its own puzzles. */
export function openLesson(st: GatState, id: string): GatState {
  const lesson = GAT_LESSONS.some((l) => l.id === id) ? lessonById(id) : GAT_LESSONS.find((l) => l.part === "group" && l.families.includes(id)) ?? lessonById("look");
  return { ...st, view: "lesson", mode: "", fam: lesson.id, lq: null, seed: st.seed + 97, show: false, map: false, endAsk: false };
}
/** Puzzle kinds a drill uses: the speed set, a lesson's mix, or one family. */
export function drillKinds(id: string): Kind[] {
  const lesson = GAT_LESSONS.find((l) => l.id === id);
  if (lesson) return lesson.kinds;
  return (GAT_FAMILIES.find((f) => f.id === id) ?? familyById("two")).kinds;
}
/** The name shown for a drill: the lesson's or the family's. */
export function drillName(id: string): string {
  return GAT_LESSONS.find((l) => l.id === id)?.name ?? familyById(id).name;
}

/** Start Today's 5, a drill (drillCount), or a timed mock (prototype ptStart). */
export function startSet(st: GatState, mode: "daily" | "drill" | "mock", fam?: string): GatState {
  let seed = st.seed, list: Question[] = [];
  const one = (k: Kind, settings?: { colour?: boolean }) => { const [q, s] = makeOne(seed, k, settings); seed = s; return q; };
  if (mode === "daily") {
    // Today's 5: mixed from the lessons done (interleaving), the newest lesson's kinds first; the toolkit kinds before any lesson
    const done = GAT_LESSONS.filter((l) => st.learned.includes(l.id));
    const pool: Kind[] = done.length ? [...new Set(done.slice().reverse().flatMap((l) => l.kinds))] : ["1rule", "pics1", "turn", "swap", "2rule"];
    for (let i = 0; i < 5; i++) list.push(one(pool[(i * 3 + seed) % pool.length]!));
  } else if (mode === "drill") {
    const id = fam ?? st.fam, kinds = drillKinds(id);
    for (let i = 0; i < drillCount(id); i++) { const k = kinds[i % kinds.length]!; list.push(one(k, { colour: /rule$/.test(k) && i === 5 })); }
    if (id !== "speed") list.sort((a, b) => a.difficulty - b.difficulty); // the speed set stays mixed, so you must spot the rule each time
  } else { list = mock(seed++ * 31 + 7, st.mock); }
  const fill = <T,>(v: T) => list.map(() => v);
  return {
    ...st, mode, view: "q", fam: mode === "drill" ? fam ?? st.fam : st.fam, qs: list, n: 0, seed,
    picked: fill(-1), checked: fill(false), hints: fill(0), times: fill(0), flags: fill(false),
    xp: 0, lastXp: 0, why: -1, show: false, map: false, endAsk: false, res: null, practice: mode === "daily" && st.daily.done,
    left: mode === "mock" ? MODES[st.mock].minutes * 60 : 0,
  };
}

/** Mark a finished mock (prototype ptFinishMock). XP: 10 a right answer. */
export function finishMock(st: GatState): GatState {
  let got = 0, blank = 0;
  const wrongFam: Record<string, number> = {};
  /* a quick wrong pick (under 10 s) is a likely guess, not a misconception, so it isn't counted against a rule (W81);
   * a blank (never picked) isn't a rule mistake either: it is counted as left blank */
  st.qs.forEach((q, i) => {
    const p = st.picked[i] ?? -1;
    if (p === q.answerIndex) got++;
    else if (p < 0) blank++;
    else if (!isGuess(st.times[i] ?? 0, mockPaceOf(st.mock), false)) { const f = familyOfKind(q.kind).id; wrongFam[f] = (wrongFam[f] || 0) + 1; }
  });
  const xp = got * 10;
  return { ...st, view: "results", mode: "mockdone", map: false, endAsk: false, gained: st.gained + xp, res: { got, tot: st.qs.length, wrongFam, used: MODES[st.mock].minutes * 60 - st.left, xp, blank } };
}

/** Demo menu: a finished mock with sample answers, so reviewers can see the results without sitting 60 minutes (prototype ptDemoResults). */
export function demoResults(st: GatState, m: MockMode): GatState {
  const s = startSet({ ...st, mock: m }, "mock");
  const len = s.qs.length;
  // NEW: sample until the API has it (a sample run: mostly right early on, fewer later, last 3 blank)
  const picked = s.qs.map((q, i) => { const r = ((i * 37) % 100) / 100, pRight = 0.95 - (i / len) * 0.55; return i > len - 4 ? -1 : r < pRight ? q.answerIndex : (q.answerIndex + 1 + (i % (q.options.length - 1))) % q.options.length; });
  const k = mockPaceOf(m) / 60;
  const times = s.qs.map((_, i) => k * (25 + (i / len) * 70 + ((i * 13) % 17)));
  return finishMock({ ...s, picked, times, left: Math.round(160 * k) });
}

/** Open one of the entry views (prototype ptOpen). arg: lesson or rule id for lesson/drill; mock mode for mintro/mock/results. */
export function openView(st0: GatState, view: GatView, arg?: string): GatState {
  const st: GatState = { ...st0, map: false, endAsk: false, nod: false };
  /* 1 Dec 2026: every mock is the current 100 in 60 (the classic 48 in 20 is parked, so "classic" opens it too) */
  void arg; const mm: MockMode = "2024";
  if (view === "guide") return { ...st, view: "guide", mode: "" };
  if (view === "spot") return { ...st, view: "spot", mode: "", seed: st.seed + 61 };
  if (view === "daily") return startSet(st, "daily");
  if (view === "lesson") return openLesson(st, arg || "look");
  if (view === "drill") return startSet(st, "drill", arg || "two");
  if (view === "mintro") return { ...st, view: "mintro", mode: "", mock: mm };
  if (view === "mock") return startSet({ ...st, mock: mm }, "mock");
  if (view === "results") return demoResults(st, mm);
  return { ...st, view: "home", mode: "" };
}

/** Add the seconds since t0 to the current question (prototype ptStamp). */
export function stamp(st: GatState, since: number): number[] {
  const times = st.times.slice();
  times[st.n] = (times[st.n] ?? 0) + since;
  return times;
}

/**
 * Audit F-009 (2 Dec 2026): one time source for a mock's results. The seconds per question are added up and capped at
 * the mock's limit (a 60 minute mock cannot take 67 minutes: time on a question that was opened again is counted
 * twice). When the sum is over the limit, every question's seconds shrink in proportion, so the "Time used" tile,
 * the pacing note and the chart all agree.
 */
export function mockTimes(times: readonly (number | undefined)[], n: number, limitSecs: number): { usedSecs: number; perQ: number[] } {
  const raw = Array.from({ length: n }, (_, i) => Math.max(0, times[i] ?? 0));
  const sum = raw.reduce((a, t) => a + t, 0);
  const k = sum > limitSecs && sum > 0 ? limitSecs / sum : 1;
  return { usedSecs: Math.min(sum, limitSecs), perQ: raw.map((t) => t * k) };
}

export const clock = (s: number) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); };
