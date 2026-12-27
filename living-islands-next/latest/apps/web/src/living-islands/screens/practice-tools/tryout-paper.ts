/* The tryout paper: three 10-minute parts cut from the mock papers we already have, so there is no new content.
 *   maths    from the maths mock for the track (pickMathsMock, a seed per month), short-answer questions without a
 *            calculator, spread across topics
 *   english  the cloze section of the English Paper 1 mock (pickEnglishMock); each month starts on a different passage
 *   gat      the 3 by 3 grids of a GAT mock paper (lib/gatgen mock, a seed per month)
 * The same seed for everyone on a track, so everyone gets the same paper. Picking uses the short test's rules. */
import { pickEnglishMock } from "../mocks/english-mock-rules";
import { pickMathsMock } from "../mocks/maths-mock-rules";
import type { Track } from "../../student-store";
import type { MockSubject } from "../after-mock/after-mock-rules";
import { ENGLISH_ALL } from "../after-mock/after-mock-store";
import { isOpenCloze, poolFor, type AnyQ } from "./short-test-pools";
import { buildShortTest, rankTopics, type Item, type PartKind } from "./short-test-rules";
import { asTest, emptyAnswer, type TestAnswer, type TestItem } from "./test-marking";
import { TRYOUTS } from "./tryout-rules";
import { answerFor } from "./sample-answers";

export interface TryoutPart { kind: PartKind & MockSubject; title: string; minutes: number; items: TestItem[] }

const monthSeed = (id: string) => Math.max(0, TRYOUTS.findIndex((t) => t.id === id)) + 1;

export function tryoutPaper(id: string, track: Track): TryoutPart[] {
  const seed = monthSeed(id);
  const part = (kind: PartKind & MockSubject, title: string, pool: Item<AnyQ>[]): TryoutPart => {
    const b = buildShortTest({ kind, minutes: 10, pool, wrong: [], includeWrong: false, topics: [], ranked: rankTopics(pool, new Map()), seed });
    return { kind, title, minutes: 10, items: asTest(kind, b.items) };
  };
  /* maths: the month's mock paper, kept to the short-answer pool (no calculator; Sec 1 entry Level 1 only) */
  const short = new Set(poolFor("maths", track).map((x) => x.key));
  const mathsKeys = new Set(pickMathsMock(track, seed).map((q) => q.key).filter((k) => short.has(k)));
  const maths = poolFor("maths", track).filter((x) => mathsKeys.has(x.key));
  /* English: the mock's cloze questions, starting on a different one each month */
  const clozeKeys = pickEnglishMock(ENGLISH_ALL).flatMap((s) => s.questions).filter(isOpenCloze).map((q) => q.stable_key);
  const eng = poolFor("english", track).filter((x) => clozeKeys.includes(x.key));
  const rot = eng.length ? (seed - 1) % eng.length : 0;
  const english = [...eng.slice(rot), ...eng.slice(0, rot)].map((x, i) => ({ ...x, difficulty: i }));
  const gat = poolFor("gat", track, 3000 + seed);
  return [part("maths", "Part 1: Maths short answer", maths), part("english", "Part 2: English cloze", english), part("gat", "Part 3: GAT grids", gat)];
}

/** Demo only: made-up answers for the results page (most right, some wrong, the last one blank). */
// NEW: sample until the API has it
export function sampleTryoutAnswers(parts: TryoutPart[]): Record<string, TestAnswer> {
  const out: Record<string, TestAnswer> = {};
  let i = 0;
  for (const p of parts) p.items.forEach((t, j) => { out[t.key] = j === p.items.length - 1 ? emptyAnswer() : answerFor(t, i++ % 4 !== 3); });
  return out;
}
