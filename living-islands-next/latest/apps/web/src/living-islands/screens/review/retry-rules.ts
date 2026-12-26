/* ------------------------------------------------------------------------------------------------
 * Try again and recheck rules, as pure functions (prototype tamod.js and rcmod.js).
 *
 * Try again follows William's retry_policy.py:
 *   gave up                          -> back in 2 days, and it starts the ladder again
 *   right after wrong tries or clues -> the same gap again, same step
 *   right first try                  -> 7 days, then 14 days, then cleared (three steps on the ladder)
 * At most 5 a day, most overdue first. From the second comeback a similar question can be served.
 * Review XP is double (20 per mark instead of 10).
 *
 * Recheck (beta kit HANDOFF item 10): 5 questions from lessons that reached proficient about 2 weeks ago,
 * no clues, right or wrong after each one, pass with 4 of 5 to make the lessons mastered, +50 XP.
 *
 * Nothing here touches React or the course snapshot: questions come in through a `ReviewPool`, so the
 * same rules work with the API's data later.
 * ---------------------------------------------------------------------------------------------- */
import type { Question } from "../../content/types";

/* ================= Try again ================= */

/** Most review questions served in one day. */
export const MAX_PER_DAY = 5;
/** XP per mark in a review (practice is 10). */
export const REVIEW_XP_PER_MARK = 20;
export const PRACTICE_XP_PER_MARK = 10;
/** Clearing this many questions earns the Review master badge. */
export const BADGE_TARGET = 10;

export type WhyKind = "gave" | "clue" | "rev" | "cp";
/** Why a question is back today. `st` = steps climbed so far (0 to 2), `iv` = the gap it came back after, in days. */
export interface Why { w: WhyKind; st: number; iv: number; txt: string; short: string }

/** The reasons in the sample queue, in order (prototype TA_WHY). */
// NEW: sample until the API has it (the API's review queue says why each question is back)
/* T3-04: the words follow the spaced ladder (spaced-ladder.ts sampleStep: gave up, clue and checkpoint misses are on
 * step 1, back after 1 day; the "rev" ones are on steps 3 and 4, after 7 and 16 days). William's old 2 / 4 / 7 / 14 day
 * reasons are gone; his rules stay in retryOutcome below for the backend question. */
export const TA_WHY: Why[] = [
  { w: "gave", st: 0, iv: 1, txt: "You saw the working yesterday", short: "saw the working yesterday" },
  { w: "clue", st: 0, iv: 1, txt: "Right after a hint, yesterday", short: "used a hint yesterday" },
  { w: "rev", st: 1, iv: 7, txt: "Right first try 2 times. This is the 7-day check", short: "step 3, the 7-day check" },
  { w: "cp", st: 0, iv: 1, txt: "From the checkpoint yesterday", short: "from a checkpoint" },
  { w: "rev", st: 2, iv: 16, txt: "Right first try 3 times. This is the 16-day check", short: "step 4, the 16-day check" },
];

export type OutcomeKind = "gave" | "help" | "up" | "clear";
/** What happens to a question after you answer it in a review. `days` = 0 when cleared. */
export interface Outcome { days: number; st: number; kind: OutcomeKind; txt: string; sub: string }

/**
 * The ladder (prototype taOutcome).
 * @param item  the question's step (`st`, 0 to 2) and the gap it came back after (`iv`, days)
 * @param gaveUp  you pressed Give up and saw the working
 * @param clean  right first try, with no wrong tries and no clues
 */
export function retryOutcome(item: { st: number; iv: number }, gaveUp: boolean, clean: boolean): Outcome {
  if (gaveUp) return { days: 2, st: 0, kind: "gave", txt: "Back in 2 days", sub: "You saw the working. It starts again at step 1" };
  if (!clean) return { days: item.iv, st: item.st, kind: "help", txt: `Back in ${item.iv} days`, sub: "Right with help, so the same gap again" };
  const ns = item.st + 1;
  if (ns === 1) return { days: 7, st: 1, kind: "up", txt: "Back in 7 days", sub: "Right first try. Next check in a week" };
  if (ns === 2) return { days: 14, st: 2, kind: "up", txt: "Back in 14 days", sub: "Right again. One more and it's cleared" };
  return { days: 0, st: 3, kind: "clear", txt: "Cleared!", sub: "Right three times. It leaves your list" };
}

/** "In 2 days" style label for the Coming back later list. */
export const dueLabel = (o: Outcome) => (o.days === 2 ? "In 2 days" : `In ${o.days} days`);

/** The summary line on the review result, e.g. "1 cleared, 3 moved up, 1 back in 2 days". */
export function outcomeSummary(res: Outcome[]): string {
  const c = (k: OutcomeKind) => res.filter((x) => x.kind === k).length;
  const parts: string[] = [];
  if (c("clear")) parts.push(`${c("clear")} cleared`);
  if (c("up")) parts.push(`${c("up")} moved up`);
  if (c("help")) parts.push(`${c("help")} right with help`);
  if (c("gave")) parts.push(`${c("gave")} back in 2 days`);
  return parts.join(", ");
}

/** Where the course content comes from (the snapshot in the preview, the API in the app). */
export interface ReviewPool {
  /** Lessons per island, in order (all 19 islands). */
  lessonCounts: number[];
  /** Practice questions of island `i`, lesson `k` (empty while not written). */
  questionsFor: (i: number, k: number) => Question[];
  /** A similar question for the same lesson (different key), the n-th one, or null. Prototype taSimilar. */
  similar: (i: number, k: number, q: Question, n: number) => Question | null;
}

/** The maths part of MapProgress: island you are on (19 = all done) and lessons finished there. Lives in
 *  api-types.ts since audit F-066/F-069 (2 Dec 2026), re-exported here. */
export type { MathsSpot } from "../../api-types";
import type { MathsSpot } from "../../api-types";

/** Every finished lesson as [island, lesson] (prototype finishedLessons). */
export function finishedLessons(m: MathsSpot, lessonCounts: number[]): [number, number][] {
  const out: [number, number][] = [];
  const finale = m.island >= lessonCounts.length;
  const last = finale ? lessonCounts.length - 1 : m.island;
  for (let i = 0; i <= last; i++) {
    const n = lessonCounts[i] ?? 0, upto = finale || i < m.island ? n : Math.min(n, m.lessonsDone);
    for (let k = 0; k < upto; k++) out.push([i, k]);
  }
  return out;
}

/** Islands with at least one finished lesson, in order. */
export function finishedIslands(m: MathsSpot, lessonCounts: number[]): number[] {
  return [...new Set(finishedLessons(m, lessonCounts).map((p) => p[0]))];
}

/** One question in today's review. `orig` is the question that was missed; `q` is what you get (maybe a similar one). */
export interface ReviewItem { i: number; k: number; q: Question; orig: Question; why: Why; st: number; iv: number; sim: boolean; txt: string }

const base = (m: MathsSpot, pool: ReviewPool) => finishedLessons(m, pool.lessonCounts).filter(([i, k]) => pool.questionsFor(i, k).length > 0);

/**
 * Today's review (prototype taItems): up to 5 questions from finished lessons, spread over the islands.
 * A "missed in the checkpoint" reason only fits an island whose checkpoint is behind you; on the current island it
 * becomes "gave up". From the second comeback (step 1 or more) a similar question is served when there is one.
 * `codeOf(i)` gives the island's syllabus code for "Missed in the N1 checkpoint".
 */
export function todaysReview(m: MathsSpot, pool: ReviewPool, codeOf: (i: number) => string): ReviewItem[] {
  const b = base(m, pool), out: ReviewItem[] = [], used = new Set<string>();
  if (!b.length) return out;
  const finale = m.island >= pool.lessonCounts.length;
  for (let k = 0; k < MAX_PER_DAY; k++) {
    const [i, l] = b[(k * 5 + 1) % b.length]!, qq = pool.questionsFor(i, l);
    let q0 = qq[k % qq.length]!, j = 0;
    while (used.has(q0.key) && j < qq.length) q0 = qq[(k + ++j) % qq.length]!;
    if (used.has(q0.key)) continue;
    used.add(q0.key);
    let w = TA_WHY[k % TA_WHY.length]!;
    if (w.w === "cp" && i >= m.island && !finale) w = TA_WHY[0]!;
    const it: ReviewItem = { i, k: l, q: q0, orig: q0, why: w, st: w.st, iv: w.iv, sim: false, txt: w.w === "cp" ? `Missed in the ${codeOf(i)} checkpoint yesterday` : w.txt };
    if (it.st >= 1) {
      const s2 = pool.similar(i, l, q0, k);
      if (s2) { it.q = s2; it.sim = true; }
    }
    out.push(it);
  }
  return out;
}

/** The short reason on the Practise card ("saw the working yesterday", "from the N1 checkpoint"). */
export const shortWhy = (it: ReviewItem, codeOf: (i: number) => string) => (it.why.w === "cp" ? `from the ${codeOf(it.i)} checkpoint` : it.why.short);

/** A row on the Coming back later or Cleared list. `right` is the due or cleared label. */
export interface ListRow { i: number; k: number; q: Question; right: string; why: string; st: number }

/** The sample Coming back later list (prototype taLaterBase). */
// NEW: sample until the API has it (scheduled review questions)
export function laterSample(m: MathsSpot, pool: ReviewPool): ListRow[] {
  const b = base(m, pool);
  if (!b.length) return [];
  const due = ["Tomorrow", "Sunday", "Tuesday", "In 5 days", "In 9 days"];
  const why = ["Used Show me how 1 day ago", "Right after a hint", "Right on its first comeback", "Right with a wrong try first", "Right twice, last check"];
  const st = [0, 0, 1, 0, 2];
  return due.map((d, k) => {
    const [i, l] = b[(k * 3 + 2) % b.length]!, qq = pool.questionsFor(i, l);
    return { i, k: l, q: qq[(k + 1) % qq.length]!, right: d, why: why[k]!, st: st[k]! };
  });
}

/** The sample Cleared list (prototype taClearedBase). */
// NEW: sample until the API has it (cleared review questions)
export function clearedSample(m: MathsSpot, pool: ReviewPool): ListRow[] {
  const b = base(m, pool);
  if (!b.length) return [];
  return ["Cleared 2 days ago", "Cleared 5 days ago", "Cleared last week", "Cleared 2 weeks ago"].map((when, k) => {
    const [i, l] = b[(k * 2) % b.length]!, qq = pool.questionsFor(i, l);
    return { i, k: l, q: qq[(k + 2) % qq.length]!, right: when, why: "Off your list for good", st: 3 };
  });
}

/**
 * What changed in this session (prototype TA.done, TA.newCleared, TA.newLater). The parent keeps it and passes it
 * back to TryAgainPage and the next ReviewSession. In the app the review queue API holds this instead.
 */
export interface TryAgainLog {
  /** Today's review is finished. */
  done: boolean;
  /** Today's items and what happened to each (shown on the Practise card once done). */
  ran: { item: ReviewItem; out: Outcome }[];
  /** Newest first. */
  cleared: ListRow[];
  later: ListRow[];
}
export const emptyLog = (): TryAgainLog => ({ done: false, ran: [], cleared: [], later: [] });

/** After a review (prototype taFinish). */
export function logReview(log: TryAgainLog, items: ReviewItem[], res: Outcome[]): TryAgainLog {
  const cleared: ListRow[] = [], later: ListRow[] = [];
  items.forEach((it, k) => {
    const x = res[k];
    if (!x) return;
    const row = { i: it.i, k: it.k, q: it.q };
    if (x.kind === "clear") cleared.push({ ...row, right: "Cleared today", why: "Off your list for good", st: 3 });
    else later.push({ ...row, right: dueLabel(x), why: x.sub, st: x.st });
  });
  return { done: true, ran: items.map((item, k) => ({ item, out: res[k]! })).filter((x) => x.out), cleared: [...log.cleared, ...cleared], later: [...log.later, ...later] };
}

/** A missed recheck question joins the list, back in 2 days (prototype taFromRecheck; William: like a missed checkpoint question). */
export function logRecheck(log: TryAgainLog, island: number, missed: { k: number; q: Question }[]): TryAgainLog {
  const rows = missed.map((x) => ({ i: island, k: x.k, q: x.q, right: "In 2 days", why: "From a recheck", st: 0 }));
  return { ...log, later: [...rows.reverse(), ...log.later] };
}

/* ================= Recheck ================= */

export const RC_N = 5;
export const RC_PASS = 4;
export const RC_XP = 50;
/** XP for each right recheck answer. */
export const RC_XP_RIGHT = 10;
/** Days before a new recheck opens after one that wasn't passed. */
export const RC_WAIT = 7;
/** A recheck opens this many days after a lesson reached proficient. */
export const RC_AFTER = 14;

/** Per lesson: recheck tries so far, days until the next one (after a miss), passed (mastered). */
export interface RecheckRecord { tries: number; wait: number; passed?: boolean; last?: { got: number; max: number } }
export type RecheckRecords = Record<string, RecheckRecord>;
export const rcKey = (i: number, k: number) => `${i}:${k}`;

/** How long ago lesson k on the current island reached proficient. In the prototype: the earlier it was finished, the longer ago. */
// NEW: sample until the API has it (proficient_at per lesson)
export const daysAgoSample = (lessonsDone: number, k: number) => 6 + (lessonsDone - k) * 4;

export interface RecheckOffer {
  /** A recheck you can take now: island, up to 2 lessons, and days since the first reached proficient. */
  ready: { i: number; ks: number[]; ago: number } | null;
  /** Otherwise, the next one: which lesson, in how many days, and whether it is a retry. */
  soon: { ks: number[]; days: number; retry?: boolean } | null;
  i: number;
}

/**
 * The recheck on offer (prototype rcOffers). Only the current island; none once its checkpoint is passed
 * (you sailed on) or when the island has no questions yet.
 * @param daysAgo  days since lesson k reached proficient
 */
export function recheckOffer(m: MathsSpot, lessonCount: number, hasQuestions: boolean, records: RecheckRecords, daysAgo: (k: number) => number = (k) => daysAgoSample(m.lessonsDone, k)): RecheckOffer {
  const out: RecheckOffer = { ready: null, soon: null, i: -1 };
  if (m.island >= 19 || (m.lessonsDone <= 0 && m.island === 0)) return out;
  const i = m.island;
  out.i = i;
  if (!hasQuestions) return out;
  const upto = Math.min(lessonCount, m.lessonsDone), ready: number[] = [];
  let soon: RecheckOffer["soon"] = null;
  for (let k = 0; k < upto; k++) {
    const r = records[rcKey(i, k)], ago = daysAgo(k);
    if (r?.passed) continue;
    if (r?.wait) { if (!soon || r.wait < soon.days) soon = { ks: [k], days: r.wait, retry: true }; continue; }
    if (ago >= RC_AFTER) ready.push(k);
    else if (!soon || RC_AFTER - ago < soon.days) soon = { ks: [k], days: RC_AFTER - ago };
  }
  if (ready.length) out.ready = { i, ks: ready.slice(0, 2), ago: daysAgo(ready[0]!) };
  out.soon = soon;
  return out;
}

/**
 * The recheck questions (prototype rcPick): 5 from one lesson, or 3 + 2 from two. Reserve questions for the lesson's
 * syllabus outcomes come first, easiest first; if there are not enough, the lesson's own practice questions fill in.
 * A retry (`tries` > 0) starts further along the list, so the questions are different.
 */
export function pickRecheck(ks: number[], tries: number, reserveFor: (k: number) => Question[], practiceFor: (k: number) => Question[]): { q: Question; k: number }[] {
  const per = ks.length === 1 ? [RC_N] : [3, 2], out: { q: Question; k: number }[] = [];
  ks.forEach((k, j) => {
    const want = per[j] ?? 0;
    let c = [...reserveFor(k)].sort((a, b) => a.parts.length - b.parts.length || a.difficulty - b.difficulty);
    if (c.length < want) c = c.concat(practiceFor(k).filter((q) => !c.some((x) => x.key === q.key)));
    const off = (tries * want) % Math.max(1, c.length);
    for (let n = 0; n < want && n < c.length; n++) {
      const q = c[(off + n) % c.length]!;
      if (!out.some((x) => x.q.key === q.key)) out.push({ q, k });
    }
  });
  return out;
}

export const recheckPassed = (got: number) => got >= RC_PASS;

/** XP shown on the recheck result: 10 per right answer, +50 when passed. */
export const recheckXp = (got: number) => got * RC_XP_RIGHT + (recheckPassed(got) ? RC_XP : 0);

/** After a recheck (prototype rcFinish): count the try; passed = mastered, otherwise a new one opens in 7 days. */
export function recordRecheck(records: RecheckRecords, i: number, ks: number[], got: number, max: number): RecheckRecords {
  const next = { ...records }, pass = recheckPassed(got);
  ks.forEach((k) => {
    const key = rcKey(i, k), r = { ...(next[key] ?? { tries: 0, wait: 0 }) };
    r.tries++;
    r.last = { got, max };
    if (pass) { r.passed = true; r.wait = 0; } else r.wait = RC_WAIT;
    next[key] = r;
  });
  return next;
}

/** "Lesson 3" or "Lessons 1 and 2" (prototype rcLessonsLabel). */
export function lessonsLabel(ks: number[]): string {
  const p = ks.map((k) => k + 1);
  if (p.length === 1) return `Lesson ${p[0]}`;
  return `Lessons ${p.slice(0, -1).join(", ")} and ${p[p.length - 1]}`;
}
