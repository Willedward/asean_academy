/* ------------------------------------------------------------------------------------------------
 * "Build a short test" (missing screens 22 Dec 2026, row 7): pick a paper part, 10, 20 or 30 minutes, and tick
 * "include ones I got wrong". These rules only CHOOSE from questions that already exist (short-test-pools.ts reads
 * them); they never write or change a question.
 *
 * How a test is filled:
 *   1. The time budget is the minutes picked. Each question costs its exam pace: maths 70 s a mark (the 2-hour
 *      mock is about 100 marks), English cloze 75 s a gap (one 8-gap passage is about 10 minutes), GAT 36 s a
 *      puzzle (the 2024 paper: 100 in 60 minutes).
 *   2. With the box ticked, questions you got wrong come first, but they fill at most half the time, so the test is
 *      never only old questions.
 *   3. Then the topics go in turn, weakest first (or the ones you picked, in your order): one question from each
 *      topic, then round again, while it still fits. Inside a topic the order is shuffled from a seed.
 *   4. A test always has at least one question and never goes over the time, except a single long one.
 *   5. The paper is shown easy to hard.
 * ---------------------------------------------------------------------------------------------- */
import { rng } from "../mocks/maths-mock-rules";

export type PartKind = "maths" | "english" | "gat";
export const PART_KINDS: PartKind[] = ["maths", "english", "gat"];
export const isPartKind = (s: string | undefined): s is PartKind => PART_KINDS.includes(s as PartKind);

export interface PartInfo { name: string; sub: string; /** seconds per unit of cost */ pace: number; unit: [string, string] }
export const PARTS: Record<PartKind, PartInfo> = {
  maths: { name: "Maths short answer", sub: "Type the answer. No calculator.", pace: 70, unit: ["mark", "marks"] },
  english: { name: "English cloze", sub: "Fill the gaps in a short passage.", pace: 75, unit: ["gap", "gaps"] },
  gat: { name: "GAT grids", sub: "Find the picture that fills the gap in a 3 by 3 grid.", pace: 36, unit: ["puzzle", "puzzles"] },
};

export const MINUTE_CHOICES = [10, 20, 30] as const;
export type Minutes = (typeof MINUTE_CHOICES)[number];

/** One question that can go in a test. `cost` is in the part's unit (marks, gaps or puzzles). */
export interface Item<T> { key: string; topic: string; topicName: string; difficulty: number; cost: number; q: T }
export interface Picked<T> extends Item<T> { /** you got this one wrong before */ again: boolean }

export interface TopicRank { id: string; name: string; /** misses lately (taps and mock marks lost) */ misses: number }

/** Every topic in the pool, weakest first (most misses), then the rest in the pool's order. */
export function rankTopics<T>(pool: Item<T>[], misses: ReadonlyMap<string, number>): TopicRank[] {
  const seen = new Map<string, TopicRank>();
  pool.forEach((it) => { if (!seen.has(it.topic)) seen.set(it.topic, { id: it.topic, name: it.topicName, misses: misses.get(it.topic) ?? 0 }); });
  const order = [...seen.keys()];
  return [...seen.values()].sort((a, b) => b.misses - a.misses || order.indexOf(a.id) - order.indexOf(b.id));
}

/** The weak topics to tick for the student at the start: up to `n` with at least one miss. */
export const suggestedTopics = (ranked: TopicRank[], n = 2) => ranked.filter((t) => t.misses > 0).slice(0, n).map((t) => t.id);

export interface BuildInput<T> {
  kind: PartKind;
  minutes: number;
  pool: Item<T>[];
  /** questions you got wrong before (only used when includeWrong) */
  wrong: Item<T>[];
  includeWrong: boolean;
  /** topics picked, in order; empty means every topic, weakest first */
  topics: string[];
  ranked: TopicRank[];
  seed?: number;
}
export interface Built<T> { items: Picked<T>[]; seconds: number; budget: number; cost: number }

export const secondsOf = (kind: PartKind, cost: number) => cost * PARTS[kind].pace;

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

export function buildShortTest<T>(inp: BuildInput<T>): Built<T> {
  const budget = inp.minutes * 60, r = rng((inp.seed ?? 1) * 104729 + inp.minutes);
  const sec = (it: Item<T>) => secondsOf(inp.kind, it.cost);
  const picked: Picked<T>[] = [], used = new Set<string>();
  let spent = 0;
  const add = (it: Item<T>, again: boolean) => { picked.push({ ...it, again }); used.add(it.key); spent += sec(it); };
  const order = inp.topics.length ? inp.topics : inp.ranked.map((t) => t.id);
  const inTopics = (it: Item<T>) => order.includes(it.topic);

  if (inp.includeWrong) {
    for (const w of inp.wrong) {
      if (used.has(w.key) || !inTopics(w)) continue;
      if (spent + sec(w) <= budget / 2 || !picked.length) add(w, true);
    }
  }
  const buckets = order.map((t) => shuffle(inp.pool.filter((it) => it.topic === t), r));
  for (let moved = true; moved;) {
    moved = false;
    for (const b of buckets) {
      const i = b.findIndex((it) => !used.has(it.key) && (spent + sec(it) <= budget || !picked.length));
      if (i < 0) continue;
      add(b[i]!, false); b.splice(i, 1); moved = true;
    }
  }
  const items = picked.sort((a, b) => a.difficulty - b.difficulty || a.key.localeCompare(b.key));
  return { items, seconds: spent, budget, cost: items.reduce((a, x) => a + x.cost, 0) };
}

/** "8 questions · 19 marks · about 22 minutes" style line. */
export function testLine(kind: PartKind, b: Pick<Built<unknown>, "items" | "seconds" | "cost">): string {
  const n = b.items.length, [one, many] = PARTS[kind].unit, mins = Math.max(1, Math.round(b.seconds / 60));
  const qs = `${n} ${n === 1 ? "question" : "questions"}`;
  return kind === "gat" ? `${b.cost} ${b.cost === 1 ? one : many} · about ${mins} minutes` : `${qs} · ${b.cost} ${b.cost === 1 ? one : many} · about ${mins} minutes`;
}
