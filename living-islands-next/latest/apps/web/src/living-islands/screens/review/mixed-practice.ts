/* ------------------------------------------------------------------------------------------------
 * Mixed practice (approved by Alvaro on 3 Nov 2026), as pure functions. // NEW
 *
 * The first paper on a lesson stays on that one lesson. Later papers ("Practise again", and the daily mixed review)
 * mix about 3 questions from the lesson with 6 from earlier finished lessons:
 *   - earlier lessons are picked by weight (weaker, slipped or due lessons weigh more; see mastery.ts mixWeight),
 *   - spread across islands: each pick costs its island and lesson a little, so the next pick goes elsewhere,
 *   - `seed` (the round) breaks ties and rotates the questions, so each new paper is different,
 *   - the lesson's own questions are spread through the paper (1st, 4th, 7th), not bunched at the start.
 * With no earlier finished lessons the paper is the lesson's own questions only.
 * ---------------------------------------------------------------------------------------------- */
import type { Question } from "../../content/types";

export const MIX_CURRENT = 3;
export const MIX_EARLIER = 6;
/** T3-08: one line for every screen that describes the mixed review (Plan, Practise). */
export const MIX_LINE = `${MIX_CURRENT + MIX_EARLIER} questions: ${MIX_CURRENT} from your latest lesson, ${MIX_EARLIER} from earlier islands`;

export interface MixLesson { i: number; k: number; weight: number; questions: Question[] }
export interface MixedQ { q: Question; i: number; k: number; current: boolean }

/** Small stable number from a lesson and seed, for tie breaks. */
const jitter = (i: number, k: number, seed: number) => (((i * 31 + k * 17 + seed * 13) % 23) + 23) % 23 / 1000;

/** Which earlier lessons fill the `n` slots (a lesson can come twice when there are fewer than `n`). */
export function pickLessons(earlier: MixLesson[], n: number, seed = 0): MixLesson[] {
  const pool = earlier.filter((l) => l.questions.length);
  if (!pool.length) return [];
  const usedIsland = new Map<number, number>(), usedLesson = new Map<string, number>(), out: MixLesson[] = [];
  for (let s = 0; s < n; s++) {
    let best: MixLesson | null = null, bestScore = -Infinity;
    for (const l of pool) {
      const key = `${l.i}:${l.k}`, timesL = usedLesson.get(key) ?? 0;
      if (timesL >= l.questions.length) continue;
      const score = l.weight - 4 * (usedIsland.get(l.i) ?? 0) - 3 * timesL + jitter(l.i, l.k, seed);
      if (score > bestScore) { bestScore = score; best = l; }
    }
    if (!best) break;
    out.push(best);
    usedIsland.set(best.i, (usedIsland.get(best.i) ?? 0) + 1);
    usedLesson.set(`${best.i}:${best.k}`, (usedLesson.get(`${best.i}:${best.k}`) ?? 0) + 1);
  }
  return out;
}

/**
 * A mixed paper: `nCurrent` questions from the lesson (rotated by `seed`) and `nEarlier` from earlier lessons.
 * No question appears twice.
 */
export function mixPaper(current: { i: number; k: number; questions: Question[] }, earlier: MixLesson[], seed = 0, nCurrent = MIX_CURRENT, nEarlier = MIX_EARLIER): MixedQ[] {
  const used = new Set<string>();
  const take = (qs: Question[], from: number): Question | null => {
    for (let j = 0; j < qs.length; j++) {
      const q = qs[(from + j) % qs.length]!;
      if (!used.has(q.key)) { used.add(q.key); return q; }
    }
    return null;
  };
  const picks = pickLessons(earlier, nEarlier, seed);
  const mine = picks.length ? nCurrent : nCurrent + nEarlier;
  const cur: MixedQ[] = [];
  for (let j = 0; j < mine; j++) {
    const q = take(current.questions, seed * mine + j);
    if (q) cur.push({ q, i: current.i, k: current.k, current: true });
  }
  const seen = new Map<string, number>();
  const old: MixedQ[] = [];
  for (const l of picks) {
    const key = `${l.i}:${l.k}`, t = seen.get(key) ?? 0;
    seen.set(key, t + 1);
    const q = take(l.questions, seed * 2 + t);
    if (q) old.push({ q, i: l.i, k: l.k, current: false });
  }
  if (!old.length) return cur;
  /* spread the lesson's own questions: one, then two earlier ones, and so on */
  const out: MixedQ[] = [];
  const gap = Math.max(1, Math.round(old.length / Math.max(1, cur.length)));
  let c = 0, o = 0;
  while (c < cur.length || o < old.length) {
    if (c < cur.length) out.push(cur[c++]!);
    for (let g = 0; g < gap && o < old.length; g++) out.push(old[o++]!);
  }
  return out;
}
