/* ------------------------------------------------------------------------------------------------
 * The spaced Try again ladder (approved by Alvaro on 3 Nov 2026), as pure functions.
 *
 * // NEW: this changes William's review rules. What his backend does today (retry_policy.py, and retryOutcome in
 * retry-rules.ts): gave up -> back in 2 days; right after a wrong try or a clue -> back in 4 days (then the same
 * gap again); right first try -> 7 days, 14 days, then cleared. Question for William in the README.
 *
 * The new ladder:
 *   - A question joins the list when you give up, or get it right only after a wrong try or a clue (step 1).
 *   - It comes back after 1, 3, 7, 16 and 35 days (steps 1 to 5).
 *   - Right first try: up one step. Right first try on step 5: cleared, it leaves the list.
 *   - Gave up, or right only with help: back to step 1 (back tomorrow).
 *   - Squeeze: if the next comeback would land on or after the test date, it comes back halfway to the test
 *     instead (at least 1 day), so there is still time for one more check before the test.
 *   - Every comeback is a sibling question when one exists: same lesson outcome, same difficulty if possible,
 *     a different question from William's bank ("new numbers"). Otherwise the same question again.
 * Days are whole day numbers (days since 1 Jan 1970, UTC), so the rules don't depend on time zones.
 * ---------------------------------------------------------------------------------------------- */
import { DEFAULT_TEST_MONTH, SAMPLE_TODAY_DATE, dayOf, daysToTest } from "../../lib/dates";
import type { Question } from "../../content/types";
import type { ListRow, MathsSpot, Outcome, ReviewItem, ReviewPool, TryAgainLog } from "./retry-rules";
import { laterSample, todaysReview } from "./retry-rules";

/* The steps and their words live in lib/ladder-steps.ts (audit F-066), re-exported here. */
import { LADDER_STEPS, backIn, duePill, gapFor, stepLabel } from "../../lib/ladder-steps";
export { LADDER_DAYS, LADDER_STEPS, backIn, duePill, gapFor, stepLabel } from "../../lib/ladder-steps";

/** A date ("2026-11-03") as a day number. */
export const dayNum = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);

/** Today in the preview, and the selection test date the student picked (plan page: "April 2027"). */
// NEW: sample until the API has it (today comes from the server, the test date from the student's profile)
export const SAMPLE_TODAY = dayOf(SAMPLE_TODAY_DATE);
/* the test day, from the same helper as the Plan page (QA T3-23) */
export const SAMPLE_TEST_DAY = SAMPLE_TODAY + daysToTest(DEFAULT_TEST_MONTH, SAMPLE_TODAY_DATE);

/** Fit a gap before the test: unchanged when it lands before the test day, otherwise halfway to the test (at least 1). */
export function squeeze(gap: number, today: number, testDay?: number): { days: number; squeezed: boolean } {
  if (testDay === undefined || testDay <= today) return { days: gap, squeezed: false };
  const left = testDay - today;
  if (gap < left) return { days: gap, squeezed: false };
  return { days: Math.max(1, Math.floor(left / 2)), squeezed: true };
}

/** Where a question goes after an answer. `cleared` means it leaves the list (then `days` is 0). */
export interface LadderNext { step: number; days: number; cleared: boolean; squeezed: boolean; due: number }

/**
 * The next place on the ladder.
 * @param step  the step it is on now (1 to 5), or 0 for a question that just joined the list
 * @param clean right first try, no wrong tries, no clues, didn't give up
 */
export function ladderNext(step: number, clean: boolean, today: number, testDay?: number): LadderNext {
  if (clean && step >= LADDER_STEPS) return { step: LADDER_STEPS, days: 0, cleared: true, squeezed: false, due: today };
  const next = clean && step >= 1 ? step + 1 : 1;
  const s = squeeze(gapFor(next), today, testDay);
  return { step: next, days: s.days, cleared: false, squeezed: s.squeezed, due: today + s.days };
}


/* ---------------- sibling questions ---------------- */

/**
 * A sibling for a question: same outcome (when the question has one), not the question itself and not in `avoid`;
 * the closest difficulty first (same difficulty when there is one). `n` (e.g. the step) rotates through equally good
 * ones, so each comeback is a different question. Null when there is none: then the same question comes back.
 */
export function pickSibling(orig: Question, candidates: Question[], n: number, avoid: ReadonlySet<string> = new Set()): Question | null {
  const pool = candidates.filter((c) => c.key !== orig.key && !avoid.has(c.key) && (!orig.outcome || c.outcome === orig.outcome));
  if (!pool.length) return null;
  const best = Math.min(...pool.map((c) => Math.abs(c.difficulty - orig.difficulty)));
  const tier = pool.filter((c) => Math.abs(c.difficulty - orig.difficulty) === best).sort((a, b) => a.key.localeCompare(b.key));
  return tier[((n % tier.length) + tier.length) % tier.length]!;
}

/* ---------------- today's review on the ladder ---------------- */

/** One question in today's review, with its ladder step (1 to 5) and the gap it came back after. */
export interface LadderItem extends ReviewItem { step: number; gap: number }

/** The sample queue's step for each reason (retry-rules TA_WHY): gave up, clue and checkpoint misses are on step 1;
 *  a question already right on comebacks is further up. */
// NEW: sample until the API has it (the review queue gives each question's step)
export const sampleStep = (it: ReviewItem) => (it.why.w === "rev" ? it.why.st + 2 : 1);

/** "Why it's back" on the new ladder. */
export function ladderWhy(it: ReviewItem, step: number, codeOf: (i: number) => string): string {
  if (step <= 1) {
    if (it.why.w === "cp") return `From the ${codeOf(it.i)} checkpoint yesterday`;
    if (it.why.w === "clue") return "Right after a hint, yesterday";
    return "You saw the working yesterday";
  }
  return `Right first try ${step - 1} time${step === 2 ? "" : "s"}. This is the ${gapFor(step)}-day check`;
}

/** Today's review (todaysReview) on the new ladder: each item gets its step, and a sibling question when there is one. */
export function ladderToday(m: MathsSpot, pool: ReviewPool, codeOf: (i: number) => string, sibling: (i: number, k: number, q: Question, n: number) => Question | null): LadderItem[] {
  const used = new Set<string>();
  return todaysReview(m, pool, codeOf).map((it) => {
    const step = sampleStep(it), orig = it.orig;
    const sib = sibling(it.i, it.k, orig, step + it.i * 7 + it.k);
    const q = sib && !used.has(sib.key) ? sib : orig;
    used.add(q.key);
    return { ...it, q, sim: q.key !== orig.key, step, gap: gapFor(step), txt: ladderWhy(it, step, codeOf) };
  });
}

/** The result of one answer in a review, in the review screen's Outcome shape (`st` = the new step). */
export function ladderOutcome(item: { step: number }, gaveUp: boolean, clean: boolean, today: number, testDay?: number): Outcome {
  const x = ladderNext(item.step, clean && !gaveUp, today, testDay);
  const fit = x.squeezed ? ". Moved closer so it fits before your test" : "";
  if (x.cleared) return { days: 0, st: LADDER_STEPS, kind: "clear", txt: "Cleared!", sub: "Right first try on all 5 steps. It leaves your list" };
  if (gaveUp) return { days: x.days, st: 1, kind: "gave", txt: `Back ${backIn(x.days)}`, sub: `You saw the working. It starts fresh at step 1${fit}` };
  if (!clean) return { days: x.days, st: 1, kind: "help", txt: `Back ${backIn(x.days)}`, sub: `Right with help, so back to step 1${fit}` };
  return { days: x.days, st: x.step, kind: "up", txt: stepLabel(x.step, x.days), sub: `Right first try. Up a step, with new numbers next time${fit}` };
}

/** The summary line on the review result, e.g. "1 cleared, 3 moved up, 1 back to step 1". */
export function ladderSummary(res: Outcome[]): string {
  const c = (k: Outcome["kind"]) => res.filter((x) => x.kind === k).length;
  const parts: string[] = [];
  if (c("clear")) parts.push(`${c("clear")} cleared`);
  if (c("up")) parts.push(`${c("up")} moved up`);
  const back = c("help") + c("gave");
  if (back) parts.push(`${back} back to step 1`);
  return parts.join(", ");
}

/** A row on the Coming back later list, with its ladder place. */
export interface LadderRow extends ListRow { step: number; days: number; squeezed: boolean; sib: boolean }

/** After a review: like logReview, with each row's step and days. */
export function logLadder(log: TryAgainLog, items: LadderItem[], res: Outcome[], finished = true): TryAgainLog {
  const cleared: ListRow[] = [], later: LadderRow[] = [];
  items.forEach((it, k) => {
    const x = res[k];
    if (!x) return;
    const row = { i: it.i, k: it.k, q: it.orig };
    if (x.kind === "clear") cleared.push({ ...row, right: "Cleared today", why: "Off your list for good", st: LADDER_STEPS });
    else later.push({ ...row, right: duePill(x.days), why: x.sub, st: x.st, step: x.st, days: x.days, squeezed: /fits before your test/.test(x.sub), sib: true });
  });
  return { done: finished, ran: [...log.ran, ...items.map((item, k) => ({ item, out: res[k]! })).filter((x) => x.out)], cleared: [...log.cleared, ...cleared], later: [...log.later, ...later] };
}

/** Today's questions still to answer: a review left with "Save and leave" keeps its answers in `log.ran`, so it
 *  resumes at the first question not answered yet. */
export const ladderLeft = <T extends ReviewItem>(items: T[], log?: TryAgainLog): T[] =>
  log?.done ? [] : items.filter((it) => !log?.ran.some((r) => r.item.q.key === it.q.key));

/** Sample Coming back later list on the ladder: one question on each step, just answered, so each is back after its
 *  step's gap (squeezed when the test is near). */
// NEW: sample until the API has it (scheduled review questions with their step)
export function ladderLaterSample(m: MathsSpot, pool: ReviewPool, today: number, testDay?: number): LadderRow[] {
  const why = ["Saw the working yesterday", "Right first try once", "Right first try twice", "Right first try 3 times", "Right first try 4 times, last step"];
  return laterSample(m, pool).map((r, k) => {
    const step = k + 1, s = squeeze(gapFor(step), today, testDay);
    return { ...r, st: step, step, days: s.days, squeezed: s.squeezed, sib: true, right: duePill(s.days), why: why[k]! };
  });
}

/** True for rows that carry a ladder place. */
export const isLadderRow = (r: ListRow): r is LadderRow => typeof (r as LadderRow).step === "number";

/* ---------------- misses from practice papers and checkpoints (T2-03) ---------------- */

/** One question to add to Try again: where it is from, and how it went. */
export interface MissIn { i: number; k: number; q: Question; gaveUp: boolean; clean: boolean }

/**
 * Practice papers, mixed reviews and checkpoints add their misses to the Try again log: a question given up, right
 * only after a wrong try or a clue, or missed in a checkpoint joins on step 1 and comes back tomorrow (squeezed
 * before the test like any other step). Right first try doesn't join. A question already waiting in the log is moved
 * back to step 1 instead of being listed twice. Newest first.
 * @param from  where it was missed: "practice" (papers and mixed review) or a checkpoint's code ("N3")
 */
export function logMisses(log: TryAgainLog, items: MissIn[], from: "practice" | { checkpoint: string }, today: number, testDay?: number): TryAgainLog {
  const rows: LadderRow[] = [];
  for (const it of items) {
    if (it.clean && !it.gaveUp) continue;
    const x = ladderNext(0, false, today, testDay);
    const why = typeof from === "object" ? `From the ${from.checkpoint} checkpoint today`
      : it.gaveUp ? "You saw the working today" : "Right after a wrong try or a hint, today";
    rows.push({ i: it.i, k: it.k, q: it.q, right: duePill(x.days), why, st: x.step, step: x.step, days: x.days, squeezed: x.squeezed, sib: true });
  }
  if (!rows.length) return log;
  const keys = new Set(rows.map((r) => r.q.key));
  return { ...log, later: [...rows.reverse(), ...log.later.filter((r) => !keys.has(r.q.key))] };
}
