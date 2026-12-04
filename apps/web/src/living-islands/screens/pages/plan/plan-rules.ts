/* ------------------------------------------------------------------------------------------------
 * The study planner's rules (prototype v13 plmod.js, plus v25.16 regmod.js for English and GAT).
 * Rule based, no AI: from the test date, the study days, where you are on the map and the readiness check.
 *   - count the weeks to the test, minus the last 2 (kept for review)
 *   - share every lesson and checkpoint left across the study days, in map order
 *   - Try again every study day, mixed review on the last study day of the week
 *   - English lessons on some study days (by the mix), Today's 5 on every study day
 * Everything here is pure, so the page and the tests read the same numbers.
 * ---------------------------------------------------------------------------------------------- */
import { ISLANDS, MODULES } from "../../../course";
import { MONTHS, SAMPLE_TODAY_DATE, TEST_MONTHS, daysToTest } from "../../../lib/dates";
import { checkpointSize } from "../../../content/course-summary";
import { MIX_LINE } from "../../review/mixed-practice";
import { GAT_DAILY_MINUTES, GAT_DAILY_NAME } from "../../../lib/gat-curriculum-data";
import { englishModule } from "../../../lib/english-index";

/** "Today" in the preview: Tuesday 3 November 2026, the same day as the rest of the app (QA T2-20, T3-23).
 *  Dates on the page are counted from it. */
export const PLAN_TODAY = SAMPLE_TODAY_DATE;
/** Today's place in the week, Monday = 0. */
export const PLAN_TODAY_INDEX = (PLAN_TODAY.getDay() + 6) % 7;

export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
/* one source for dates (audit F-21): lib/dates.ts */
export { MONTHS };

/** Day of the month for Mon to Sun of this week. */
export const WEEK_DATES: Date[] = weekDates(PLAN_TODAY);

/** Monday = 0. */
export function dayIndex(today: Date): number { return (today.getDay() + 6) % 7; }
/** Mon to Sun of the week `today` is in. */
export function weekDates(today: Date): Date[] {
  return Array.from({ length: 7 }, (_, d) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - dayIndex(today) + d));
}

export const TEST_OPTIONS = TEST_MONTHS;
export type TestOption = (typeof TEST_OPTIONS)[number];

export type DayCount = 3 | 4 | 5 | 6 | 7;
export const DAY_COUNTS: DayCount[] = [3, 4, 5, 6, 7];
/** The days you get when you pick "how many days". */
export const DEFAULT_DAYS: Record<DayCount, boolean[]> = {
  3: [true, false, true, false, false, true, false],
  4: [true, true, false, true, false, true, false],
  5: [true, true, true, true, true, false, false],
  6: [true, true, true, true, true, true, false],
  7: [true, true, true, true, true, true, true],
};

export type Mix = "balanced" | "maths" | "english";
export const MIX_ORDER: Mix[] = ["balanced", "maths", "english"];
/** How to share your time: English lessons a week and the maths, English, GAT split in percent. */
export const MIXES: Record<Mix, { name: string; sub: string; en: number; split: [number, number, number] }> = {
  balanced: { name: "Balanced", sub: "Good for most students", en: 2, split: [60, 25, 15] },
  maths: { name: "Maths first", sub: "If maths is your weakest", en: 1, split: [75, 15, 10] },
  english: { name: "More English", sub: "If English is your weakest", en: 3, split: [45, 40, 15] },
};
export const SUBJECT_COLOURS = { maths: "#2fb5a5", english: "#e07a5f", gat: "#c87a1e" } as const;

/** E1 lesson titles, for the English chips. // NEW: sample until the API has it (William's English course) */
export const EN_LESSON_TITLES: Record<string, string[]> = {
  E1: ["Using clues in the sentence", "Word class and word family", "Prefixes and suffixes", "Words that go together", "Shades of meaning", "Vocabulary check"],
};

/** "first" = brand new, "back" = was away 4 days (lighter week), "done" = today's list finished. */
export type HomeState = "normal" | "first" | "back" | "done";
export type LessonState = "not_started" | "in_progress" | "practice_completed";

export interface ReadinessRec {
  code: string;
  title: string;
  got: number;
  max: number;
  pct: number;
  /** Island index, or -1 when the topic is not on the map yet. */
  island: number;
  /** Lesson index on that island. */
  lesson: number;
}
export interface Readiness {
  /** "short": only the rough band from the short public check (phase 21); `band` is its label. */
  state: "none" | "progress" | "short" | "done";
  band?: string;
  pct?: number;
  recs?: ReadinessRec[];
}

/** Everything the plan is made from. */
export interface PlanInput {
  /** Island you are on (index); equal to the island count = every island done. */
  island: number;
  lessonsDone: number;
  englishModule: number;
  /** The English lesson you are on (1-based). */
  englishLesson: number;
  gatDailyDone: boolean;
  /** Right answers in today's 5, once done. */
  gatDailyGot: number;
  days: boolean[];
  mix: Mix;
  test: string;
  home: HomeState;
  /** The lesson you are on: started, practice done, or not yet. */
  currentLessonState: LessonState;
  /** Try again cleared today. */
  reviewed: boolean;
  /** Mixed review done today. */
  mixedDone: boolean;
  /** Lessons on this island ready for a recheck (2 weeks old), or null. */
  recheckLessons: number[] | null;
  /** The final readiness check is open (last weeks before the test). */
  finalCheckOpen: boolean;
  readiness: Readiness;
  /** The real learner's facts. Without it (the preview) the rules fill in a sample week. */
  live?: PlanLive;
}

/** What the plan may say about a real learner: only things the server knows, and only steps the app has. */
export interface PlanLive {
  /** The server's calendar day. */
  today: Date;
  /** The learner's islands: done ones first, then the one they are on, then the rest in the order the course opens them. */
  order: number[];
  /** Review questions due today (the server caps them at 5 a day). */
  reviewDue: number;
  /** Mon to Sun of this week: practised that day. */
  practised: boolean[];
}
const todayOf = (x: PlanInput) => x.live?.today ?? PLAN_TODAY;
/** Today's place in the week, Monday = 0. */
export const todayIndex = (x: PlanInput) => dayIndex(todayOf(x));

export type SeqItem = { t: "lesson"; i: number; k: number } | { t: "cp"; i: number };

const buildSeq = (order: number[]): SeqItem[] => order.flatMap((i) => [...ISLANDS[i]!.lessons.map((_, k): SeqItem => ({ t: "lesson", i, k })), { t: "cp", i }]);
let SEQ: SeqItem[] | null = null;
let LIVE_SEQ: { order: number[]; seq: SeqItem[] } | null = null;
/** Every lesson and checkpoint: in map order, or in the order the learner's course opens them. */
export function planSeq(order?: number[]): SeqItem[] {
  if (!order) return (SEQ ??= buildSeq(ISLANDS.map((_, i) => i)));
  if (LIVE_SEQ?.order !== order) LIVE_SEQ = { order, seq: buildSeq(order) };
  return LIVE_SEQ.seq;
}
const seqOf = (x: PlanInput) => planSeq(x.live?.order);
const isl = (i: number) => ISLANDS[i]!;

export const isFirst = (x: PlanInput) => x.home === "first" && x.island === 0 && x.lessonsDone === 0;
export const isFinale = (x: PlanInput) => x.island >= ISLANDS.length || (!!x.live && !x.live.order.includes(x.island));
/** How many study days are switched on. */
export const studyCount = (days: boolean[]) => days.filter(Boolean).length;

/** Where you are in the sequence. */
export function planPos(x: PlanInput): number {
  if (isFirst(x)) return 0;
  if (isFinale(x)) return seqOf(x).length;
  const before = x.live ? x.live.order.slice(0, x.live.order.indexOf(x.island)) : ISLANDS.map((_, i) => i).slice(0, x.island);
  const base = before.reduce((n, i) => n + isl(i).lessons.length + 1, 0);
  return base + Math.min(x.lessonsDone, isl(x.island).lessons.length);
}

/** Lessons finished so far, as [island, lesson]. */
export function finishedLessons(x: PlanInput): [number, number][] {
  const out: [number, number][] = [];
  if (x.home === "first") return out;
  const last = isFinale(x) ? ISLANDS.length : x.island;
  for (let i = 0; i <= Math.min(last, ISLANDS.length - 1); i++) {
    const n = isl(i).lessons.length, upto = isFinale(x) || i < x.island ? n : x.lessonsDone;
    for (let k = 0; k < upto; k++) out.push([i, k]);
  }
  return out;
}
/** Try again questions due today: at most 5, most overdue first (William's rule). */
export function dueCount(x: PlanInput): number {
  if (x.live) return Math.min(5, x.live.reviewDue);
  if (x.reviewed) return 0;
  const have = finishedLessons(x).length;
  if (!have) return 0;
  return Math.min(x.home === "done" ? 0 : 5, have);
}

export function planTest(test: string, today: Date = PLAN_TODAY) {
  /* days to the 10th of the test month, from the one helper Try again uses too (lib/dates testDayFor) */
  const guess = !(TEST_OPTIONS as readonly string[]).includes(test) || test === "Not sure yet";
  const label = guess ? "April 2027" : test, d = Math.max(0, daysToTest(label, today));
  return { days: d, weeks: Math.round(d / 7), label, guess };
}

/** Days from today, as "early January", "mid March" ... */
export function planWhen(days: number, today: Date = PLAN_TODAY): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days), dd = d.getDate();
  return (dd <= 10 ? "early " : dd <= 20 ? "mid " : "late ") + MONTHS[d.getMonth()];
}

export interface Pace {
  pos: number; rem: number; test: ReturnType<typeof planTest>; planWeeks: number; perWeek: number; perDay: number; dc: number;
  light: boolean; planned: number; tight: boolean; l1Done: string; l2Done: string; reviewFrom: string;
}
export function planPace(x: PlanInput): Pace {
  const today = todayOf(x), seq = seqOf(x), pos = planPos(x), t = planTest(x.test, today), rem = seq.length - pos, wk = Math.max(1, t.weeks - 2), dc = Math.max(1, studyCount(x.days));
  const perWeek = Math.ceil(rem / wk), perDay = Math.max(1, Math.ceil(perWeek / dc));
  const light = x.home === "back", left = x.days.slice(todayIndex(x)).filter(Boolean).length, planned = light ? left : perDay * dc;
  let l1 = 0;
  for (let i = pos; i < seq.length; i++) if (seq[i]!.i < 10) l1++;
  return {
    pos, rem, test: t, planWeeks: wk, perWeek, perDay, dc, light, planned, tight: perDay > 2,
    l1Done: rem ? planWhen(Math.ceil(l1 / (perDay * dc)) * 7, today) : "",
    l2Done: planWhen(Math.ceil(rem / (perDay * dc)) * 7, today),
    reviewFrom: planWhen(Math.max(0, t.weeks - 2) * 7, today),
  };
}

export type DayKind = "rest" | "before" | "missed" | "past" | "today" | "next";
export interface PlanDay { d: number; kind: DayKind; items: number[] }
export interface PlanWeek { days: PlanDay[]; next: [number, number]; lastStudy: number }

/** This week: which lessons go on which day. Past days end just before where you are; today and later start from it. */
export function planWeek(x: PlanInput, p: Pace): PlanWeek {
  const seq = seqOf(x), ti = todayIndex(x), anchor = p.pos, per = p.light ? 1 : p.perDay;
  const pastStudy = x.days.slice(0, ti).filter(Boolean).length;
  let cur = anchor, past = anchor - pastStudy * per;
  const out: PlanDay[] = [];
  for (let d = 0; d < 7; d++) {
    const day: PlanDay = { d, kind: "next", items: [] };
    if (!x.days[d]) day.kind = "rest";
    else if (d < ti) {
      if (isFirst(x)) day.kind = "before";
      /* a real learner's past days: practised or not, as the server recorded; never a guess at which lessons */
      else if (x.live) day.kind = x.live.practised[d] ? "past" : "missed";
      else if (p.light) day.kind = "missed";
      else { day.kind = "past"; for (let j = 0; j < per; j++) { if (past >= 0 && past < seq.length) day.items.push(past); past++; } }
    } else {
      day.kind = d === ti ? "today" : "next";
      for (let j = 0; j < per; j++) { if (cur < seq.length) day.items.push(cur); cur++; }
    }
    out.push(day);
  }
  return { days: out, next: [cur, Math.min(seq.length, cur + p.perDay * p.dc)], lastStudy: x.days.lastIndexOf(true) };
}

/** Chip label for one step of the sequence. */
export function planLabel(idx: number, seq: SeqItem[] = planSeq()) {
  const it = seq[idx]!, I = isl(it.i);
  if (it.t === "cp") return { code: "⚑ " + I.code, t: "Checkpoint", long: I.code + " checkpoint · " + I.title };
  return { code: I.code + " · L" + (it.k + 1), t: I.lessons[it.k] ?? "", long: "Lesson " + (it.k + 1) + " on " + I.title + ": " + (I.lessons[it.k] ?? "") };
}

/** "N3 lessons 5 and 6, the N3 checkpoint, N4 lesson 1" */
export function planRange(a: number, b: number, seq: SeqItem[] = planSeq()): string {
  const parts: ({ cp: number } | { i: number; ks: number[] })[] = [];
  let cur: { i: number; ks: number[] } | null = null;
  for (let x = a; x < b; x++) {
    const it = seq[x]!;
    if (it.t === "cp") { if (cur) parts.push(cur); cur = null; parts.push({ cp: it.i }); continue; }
    if (cur && cur.i === it.i) cur.ks.push(it.k + 1);
    else { if (cur) parts.push(cur); cur = { i: it.i, ks: [it.k + 1] }; }
  }
  if (cur) parts.push(cur);
  return parts.map((q) => {
    if ("cp" in q) return "the " + isl(q.cp).code + " checkpoint";
    const k = q.ks;
    return isl(q.i).code + " lesson" + (k.length > 1 ? "s " + (k.length > 2 ? k[0] + " to " + k[k.length - 1] : k[0] + " and " + k[1]) : " " + k[0]);
  }).join(", ");
}

/** A button on today's list. `target` is what the page passes on (see plan-page.tsx). */
export type PlanAct =
  | { kind: "done" }
  | { kind: "off"; label: string }
  | { kind: "go"; label: string; style: "" | "g" | "s"; target: string };

export function lessonAct(x: PlanInput, idx: number): PlanAct {
  const it = seqOf(x)[idx]!, pos = planPos(x), I = isl(it.i);
  if (idx < pos) return { kind: "done" };
  if (it.i !== x.island && !isFinale(x)) return { kind: "off", label: "After the " + isl(x.island).code + " checkpoint" };
  if (it.t === "cp") return { kind: "go", label: idx === pos ? "Start" : "Later", style: "", target: "checkpoint:" + I.key };
  if (idx > pos) return { kind: "off", label: "After lesson " + it.k };
  if (x.currentLessonState === "practice_completed") return { kind: "go", label: "Practise again", style: "s", target: "retry:" + I.key + ":" + it.k };
  return { kind: "go", label: x.currentLessonState === "in_progress" ? "Continue" : "Start", style: "", target: "lesson:" + I.key + ":" + it.k };
}

/** Which study days get an English lesson, spread out across the week. */
export function englishDays(days: boolean[], mix: Mix): number[] {
  const study: number[] = [];
  days.forEach((v, d) => { if (v) study.push(d); });
  const n = Math.min(study.length, MIXES[mix].en), out: number[] = [];
  for (let i = 0; i < n; i++) out.push(study[Math.min(study.length - 1, Math.floor(((i + 0.5) * study.length) / n))]!);
  return out;
}
/** The English lesson on day d: past English days end just before the lesson you are on; today and later start from it. */
export function englishLabel(x: PlanInput, d: number) {
  const days = englishDays(x.days, x.mix), j = days.indexOf(d), before = days.filter((v) => v < todayIndex(x)).length;
  const L = j < before ? x.englishLesson - (before - j) : x.englishLesson + (j - before);
  const m = MODULES[x.englishModule], prev = MODULES[x.englishModule - 1], next = MODULES[x.englishModule + 1];
  const count = m?.lessons ?? 0, code = m?.code ?? "E1";
  if (L < 1) return { code: (prev?.code ?? code) + " · Recap", t: prev?.title ?? m?.title ?? "", module: prev?.code ?? code, lesson: prev?.lessons ?? 1 };
  if (L > count) return { code: (next?.code ?? code) + " · L" + (L - count), t: next?.title ?? "", module: next?.code ?? code, lesson: L - count };
  return { code: code + " · L" + L, t: (x.live ? englishModule(code)?.lessons.find((l) => l.position === L)?.title : EN_LESSON_TITLES[code]?.[L - 1]) ?? m?.title ?? "", module: code, lesson: L };
}

export interface PlanTask { ic: string; title: string; sub: string; done: boolean; act: PlanAct | null; subj?: "english" | "patterns" }

/** Today's list, or null on a rest day. */
export function planToday(x: PlanInput, p: Pace, w: PlanWeek): PlanTask[] | null {
  const ti = todayIndex(x), seq = seqOf(x);
  if (!x.days[ti]) return null;
  const t: PlanTask[] = [], all = x.home === "done", pos = p.pos;
  if (x.live ? dueCount(x) > 0 : finishedLessons(x).length) {
    const due = dueCount(x);
    t.push({ ic: "↻", title: "Review", sub: x.reviewed || all ? "Cleared for today" : due ? due + " questions · about " + Math.max(4, due * 2) + " min" : "Nothing to review today", done: x.reviewed || all || !due, act: { kind: "go", label: "Start", style: "", target: "review" } });
  }
  if (x.recheckLessons && x.recheckLessons.length && !isFirst(x) && !isFinale(x)) {
    t.push({ ic: "★", title: "Recheck " + recheckLabel(x.recheckLessons).toLowerCase(), sub: RC_N + " questions · +" + RC_XP + " XP", done: false, act: { kind: "go", label: "Start", style: "", target: "recheck" } });
  }
  if (x.finalCheckOpen) t.push({ ic: "◎", title: "Final readiness check", sub: "38 questions · about an hour", done: false, act: { kind: "go", label: "Start", style: "", target: "final-check" } });
  (w.days[ti]?.items ?? []).forEach((idx) => {
    const it = seq[idx]!, l = planLabel(idx, seq), done = idx < pos || all;
    t.push({ ic: it.t === "cp" ? "⚑" : "▶", title: it.t === "cp" ? isl(it.i).code + " checkpoint" : l.t, sub: it.t === "cp" ? isl(it.i).title + " · " + (checkpointSize(it.i) ?? 8) + " questions" : l.code + " · about 10 min", done, act: done ? null : lessonAct(x, idx) });
  });
  if (!x.live && ti === w.lastStudy && finishedLessons(x).length) t.push({ ic: "⇄", title: "Mixed review", sub: MIX_LINE, done: x.mixedDone || all, act: { kind: "go", label: "Open", style: "g", target: "page:practise" } });
  /* v25.16: the English lesson goes before mixed review, Today's 5 at the end */
  const ins = Math.max(0, t.length - (t.length && t[t.length - 1]!.ic === "⇄" ? 1 : 0));
  if (englishDays(x.days, x.mix).includes(ti)) {
    const l = englishLabel(x, ti);
    t.splice(ins, 0, { ic: "Aa", subj: "english", title: l.t, sub: l.code + " · English · about 20 min", done: all, act: { kind: "go", label: "Start", style: "", target: "english-lesson:" + l.module + ":" + l.lesson } });
  }
  if (!x.live) t.push({ ic: "▦", subj: "patterns", title: GAT_DAILY_NAME, sub: x.gatDailyDone ? "Done · " + x.gatDailyGot + " of 5" : `5 puzzles · about ${GAT_DAILY_MINUTES} min`, done: x.gatDailyDone || all, act: { kind: "go", label: "Start", style: "", target: "gat-daily" } });
  return t;
}

/* rechecks (prototype rcmod): 5 questions, +50 XP */
export const RC_N = 5, RC_XP = 50;
export function recheckLabel(ks: number[]): string {
  const p = ks.map((k) => k + 1);
  return (p.length === 1 ? "Lesson " : "Lessons ") + (p.length === 1 ? p[0] : p.slice(0, -1).join(", ") + " and " + p[p.length - 1]);
}

/** One chip in a day of the week view. */
export interface PlanChip { kind: "rv" | "lesson" | "cp" | "rc" | "en" | "pt5"; ok: boolean; code?: string; text: string; title?: string }

/** The chips for each study day, and minutes per subject this week. */
export function weekChips(x: PlanInput, p: Pace, w: PlanWeek): { chips: PlanChip[][]; mins: [number, number, number] } {
  const ti = todayIndex(x), seq = seqOf(x), all = x.home === "done", enD = englishDays(x.days, x.mix), finished = finishedLessons(x).length > 0;
  const mins: [number, number, number] = [0, 0, 0];
  const chips = w.days.map((d) => {
    const c: PlanChip[] = [];
    if (d.kind === "rest" || d.kind === "before" || d.kind === "missed") return c;
    if (x.live && d.kind === "past") { c.push({ kind: "rv", ok: true, text: "✓ Practised" }); return c; }
    if (x.live ? d.kind === "today" && dueCount(x) > 0 : finished || d.kind === "past") {
      const ok = d.kind === "past" || (d.kind === "today" && (x.reviewed || all));
      c.push({ kind: "rv", ok, text: (ok ? "✓" : "↻") + " Review" });
    }
    d.items.forEach((idx) => {
      const l = planLabel(idx, seq), ok = idx < p.pos || (d.kind === "today" && all);
      c.push({ kind: seq[idx]!.t === "cp" ? "cp" : "lesson", ok, code: (ok ? "✓ " : "") + l.code, text: l.t, title: l.long });
    });
    if (d.d === ti && x.recheckLessons && x.recheckLessons.length && !isFirst(x) && !isFinale(x)) c.push({ kind: "rc", ok: false, text: "★ Recheck" });
    if (!x.live && d.d === w.lastStudy && finished) {
      const ok = d.kind === "past" || (d.kind === "today" && (x.mixedDone || all));
      c.push({ kind: "rv", ok, text: (ok ? "✓" : "⇄") + " Mixed review" });
    }
    /* v25.16: English and Today's 5 */
    const past = d.kind === "past" || (d.kind === "today" && all);
    mins[0] += 10 + d.items.length * 10;
    if (enD.includes(d.d)) {
      const l = englishLabel(x, d.d);
      c.push({ kind: "en", ok: past, code: (past ? "✓ " : "") + l.code, text: l.t, title: l.code + " · " + l.t });
      mins[1] += 20;
    }
    if (x.live) return c; /* no daily GAT puzzles yet */
    const pdone = past || (d.kind === "today" && x.gatDailyDone);
    c.push({ kind: "pt5", ok: pdone, text: (pdone ? "✓" : "▦") + " Today's 5" });
    mins[2] += 2;
    return c;
  });
  return { chips, mins };
}

export const fmtMins = (m: number) => (m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min");

/** William's diagnostic_recommendations._reason(), word for word. */
export function planReason(pct: number): string {
  if (pct < 50) return "Start here to rebuild the foundation shown by this readiness check.";
  if (pct < 80) return "Practise this next to turn partial understanding into reliable marks.";
  return "This was your lowest topic score, so use this lesson as a stretch review.";
}

/** Where each focus topic shows up in the plan. */
export function focusWhere(x: PlanInput, p: Pace, w: PlanWeek, r: ReadinessRec): string {
  if (r.island < 0) return "Not on the map yet";
  if (r.island < x.island || isFinale(x)) return "Island done. Comes back in mixed review";
  if (r.island === x.island) {
    const inWk = w.days.some((d) => d.items.some((idx) => { const it = seqOf(x)[idx]!; return it.i === r.island && it.t === "lesson" && it.k === r.lesson; }));
    return inWk ? "Lesson " + (r.lesson + 1) + " is in this week's plan" : "On your island now. Extra practice in mixed review";
  }
  let s0 = 0;
  for (let i = 0; i < r.island; i++) s0 += isl(i).lessons.length + 1;
  return "Island " + (r.island + 1) + ", about week " + Math.max(1, Math.ceil((s0 - p.pos + 1) / Math.max(1, p.perDay * p.dc))) + ". Gets an extra day";
}

/** "Where you are" line in the setup. */
export function whereYouAre(x: PlanInput): string {
  if (isFirst(x)) return "Island 1, lesson 1";
  if (isFinale(x)) return "Every island done";
  const allDone = x.lessonsDone >= isl(x.island).lessons.length;
  return "Island " + (x.island + 1) + ", " + (allDone ? "checkpoint" : "lesson " + (x.lessonsDone + 1));
}
