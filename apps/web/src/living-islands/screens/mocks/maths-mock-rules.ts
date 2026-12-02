/* ------------------------------------------------------------------------------------------------
 * The maths mock paper (phase 18, approved by Alvaro on 3 Nov 2026): picked from William's bank
 * (content/maths-bank.ts) to look like the real test as past candidates describe it
 * (research-r3/01-asean-test-firsthand.md): about 2 hours, roughly 30 open-ended questions worth about 100 marks,
 * easy to hard with a hard tail, no calculator for the Sec 1 and Sec 3 entry tests, working shown on paper.
 *
 * Pure and deterministic: the same version and seed always give the same paper.
 *   sec1  Sec 1 entry (Primary 6 candidates): Level 1 topics, plus about 1 in 5 from Level 2
 *   sec3  Sec 3 entry (Sec 2 candidates): Level 2 heavy, about 1 in 4 from Level 1
 * Rules:
 *   - practice-bank questions only (the diagnostic ones belong to the readiness check), and never a checkpoint or
 *     recheck question (content/protected.ts)
 *   - calc:false only; a calculator question is used only if a slot has no other choice (never with today's bank)
 *   - a difficulty plan per version: a few warm-ups, a long middle, about 20% at difficulty 4 to 5 at the end
 *   - each slot takes the topic used least so far (ties broken by the seed), then the most marks at that level;
 *     no topic over a quarter of the paper (Level 2 has few hard no-calculator topics, so sec3 borrows Level 1 there)
 *   - the paper is sorted easy to hard (difficulty, then marks)
 * The bank is mostly one-part questions worth 1 to 5 marks, so the paper has more, shorter questions than the
 * real one (which has multi-part questions). Formats are from past candidates' reports, to be confirmed.
 * ---------------------------------------------------------------------------------------------- */

import { openBank, type BankQuestion } from "../../content/maths-bank";
import type { Question } from "../../content/types";
import { tidyPlain } from "../../lib/maths-text";
import { ISLANDS } from "../../course";

export type MathsMockVersion = "sec1" | "sec3";

/** T2-15 notes, kept in mock-cards.ts (no bank import) and re-exported for the mock screens. */
export { MOCK_DEVICE_NOTE, MOCK_FORMAT_NOTE, MOCK_RESULTS_NOTE } from "./mock-cards";

/** T4-22: a topic's name with its level, so Level 1 and Level 2 topics with the same name are told apart. */
export const topicWithLevel = (q: { topicName: string; level: number }) => `${q.topicName} · Level ${q.level}`;

/** T4-22: a short, readable line for a question in a results list: the start of its first text (no bank title). */
export function shortStem(q: Question, max = 60): string {
  const text = [...q.stem, ...(q.parts[0]?.prompt ?? [])].flatMap((b) => (b.type === "text" ? [b.text] : b.type === "inline_math" ? [b.latex] : []))
    .map(tidyPlain).join(" ").replace(/\\[a-z]+/gi, " ").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max), sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

export interface MathsMockSpec {
  version: MathsMockVersion;
  title: string;
  minutes: number;
  /** how many questions at each difficulty, 1 to 5 */
  plan: [number, number, number, number, number];
  /** share of questions from the other level (Level 2 for sec1, Level 1 for sec3) */
  otherShare: number;
  main: 1 | 2;
}

export const MATHS_MOCKS: Record<MathsMockVersion, MathsMockSpec> = {
  sec1: { version: "sec1", title: "Maths mock: Sec 1 entry", minutes: 120, plan: [1, 5, 21, 5, 2], otherShare: 0.2, main: 1 },
  sec3: { version: "sec3", title: "Maths mock: Sec 3 entry", minutes: 120, plan: [1, 3, 21, 6, 2], otherShare: 0.25, main: 2 },
};

export interface MockQuestion extends BankQuestion {
  /** e.g. "Percentage" (from the island with the same level and topic code) */
  topicName: string;
}

/** Small seeded random numbers (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function topicName(level: number, code: string): string {
  return ISLANDS.find((i) => i.level === level && i.code === code)?.title ?? code;
}

/* T3-02: never checkpoint or recheck questions */
const BANK = openBank();

/** Which level each slot uses: every k-th slot (from the 3rd on) goes to the other level. */
function slotLevels(spec: MathsMockSpec, difficulties: number[]): (1 | 2)[] {
  const n = difficulties.length, other = (spec.main === 1 ? 2 : 1) as 1 | 2;
  const want = Math.round(n * spec.otherShare);
  const out = difficulties.map(() => spec.main);
  /* sec1: Level 2 only from difficulty 3 up (harder new content); sec3: Level 1 spread across the paper */
  const eligible = difficulties.flatMap((d, i) => (spec.main === 1 ? (d >= 3 ? [i] : []) : [i]));
  for (let k = 0; k < want && eligible.length; k++) out[eligible[Math.floor(((k + 0.5) * eligible.length) / want)]!] = other;
  return out;
}

/** Marks of one part: the question's marks if it has one part, else the part's own marks. */
export function partMarks(q: Question, j: number): number {
  if (q.parts.length === 1) return q.marks;
  const p = q.parts[j]!;
  return p.marks ?? ((p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0) || 1);
}
export const questionMarks = (q: Question) => q.parts.reduce((a, _, j) => a + partMarks(q, j), 0);

/** Picks a mock paper. Deterministic for (version, seed). */
export function pickMathsMock(version: MathsMockVersion, seed = 1): MockQuestion[] {
  const spec = MATHS_MOCKS[version], r = rng(seed * 7919 + (version === "sec1" ? 11 : 23));
  const difficulties = spec.plan.flatMap((c, i) => Array.from({ length: c }, () => i + 1));
  const levels = slotLevels(spec, difficulties);
  const used = new Set<string>(), perTopic = new Map<string, number>();
  const out: MockQuestion[] = [];
  /* no topic takes more than a quarter of the paper; when the planned level has nothing left under that cap
   * (Level 2 has few hard no-calculator topics), the slot takes the other level instead */
  const cap = Math.ceil(difficulties.length / 4);
  const tk = (q: BankQuestion) => `${q.level}:${q.topic}`;
  const count = (q: BankQuestion) => perTopic.get(tk(q)) ?? 0;
  difficulties.forEach((d, i) => {
    const free = (lv: number, calc: boolean, dd: number) => BANK.filter((q) => q.level === lv && q.difficulty === dd && q.calc === calc && !used.has(q.key));
    /* no calculator first; then a near difficulty without one; a calculator question only as the very last resort */
    const poolFor = (lv: number, capped: boolean) => {
      const ok = (q: BankQuestion) => !capped || count(q) < cap;
      let pool = free(lv, false, d).filter(ok);
      for (const dd of [d - 1, d + 1, d - 2]) if (!pool.length && dd >= 1 && dd <= 5) pool = free(lv, false, dd).filter(ok);
      return pool;
    };
    const lv = levels[i]!, other = lv === 1 ? 2 : 1;
    let pool = poolFor(lv, true);
    if (!pool.length) pool = poolFor(other, true);
    if (!pool.length) pool = poolFor(lv, false);
    if (!pool.length) pool = free(lv, true, d);
    if (!pool.length) return;
    const least = Math.min(...pool.map(count));
    let cands = pool.filter((q) => count(q) === least);
    /* topics in a random (seeded) order, then the most marks in the chosen topic */
    const topics = [...new Set(cands.map(tk))].sort();
    const topic = topics[Math.floor(r() * topics.length)]!;
    cands = cands.filter((q) => tk(q) === topic);
    const top = Math.max(...cands.map((q) => q.marks));
    cands = cands.filter((q) => q.marks === top).sort((a, b) => a.key.localeCompare(b.key));
    const q = cands[Math.floor(r() * cands.length)]!;
    used.add(q.key); perTopic.set(topic, (perTopic.get(topic) ?? 0) + 1);
    out.push({ ...q, topicName: topicName(q.level, q.topic) });
  });
  return out.sort((a, b) => a.difficulty - b.difficulty || a.marks - b.marks);
}

/* ---------- marking and results ---------- */

export interface TopicScore { topic: string; got: number; max: number; questions: number }

export interface MathsMockMark {
  got: number;
  max: number;
  /** marks per question */
  perQ: number[];
  maxQ: number[];
  /** right per part */
  parts: boolean[][];
  answered: number;
  byTopic: TopicScore[];
}

/** Marks a finished mock: whole marks for each right part (the app's marker gives method marks from the working). */
export function markMathsMock<Q extends Question>(qs: Q[], answers: string[][], check: (q: Q, j: number, v: string) => boolean, topicOf: (q: Q) => string): MathsMockMark {
  const parts = qs.map((q, i) => q.parts.map((_, j) => check(q, j, answers[i]?.[j] ?? "")));
  const perQ = qs.map((q, i) => q.parts.reduce((a, _, j) => a + (parts[i]![j] ? partMarks(q, j) : 0), 0));
  const maxQ = qs.map(questionMarks);
  const t = new Map<string, TopicScore>();
  qs.forEach((q, i) => {
    const k = topicOf(q), s = t.get(k) ?? { topic: k, got: 0, max: 0, questions: 0 };
    s.got += perQ[i]!; s.max += maxQ[i]!; s.questions++; t.set(k, s);
  });
  const answered = answers.filter((a) => a.some((v) => v.trim())).length;
  /* weakest topics (lowest share) first, so the list reads as "what to work on" */
  const byTopic = [...t.values()].sort((a, b) => a.got / a.max - b.got / b.max || b.max - a.max);
  return { got: perQ.reduce((a, x) => a + x, 0), max: maxQ.reduce((a, x) => a + x, 0), perQ, maxQ, parts, answered, byTopic };
}

/** Exam pace in a mock: the paper's minutes shared by marks (2 hours for about 100 marks is about 70 s a mark). */
export const mockPace = (marks: number, totalMarks: number, minutes: number) => (marks / Math.max(1, totalMarks)) * minutes * 60;

/** Demo only: sample answers for a finished mock (mostly right early on, more misses later, the last few blank:
 *  most candidates don't finish). `right` returns a right answer for the part. */
// NEW: sample until the API has it
export function sampleMathsRun(qs: Question[], right: (q: Question, j: number) => string): { answers: string[][]; times: number[] } {
  const n = qs.length;
  const answers = qs.map((q, i) => q.parts.map((_, j) => {
    if (i >= n - 4) return "";
    const pRight = 0.95 - (i / n) * 0.55, roll = ((i * 37 + j * 11) % 100) / 100;
    return roll < pRight ? right(q, j) : "7";
  }));
  const times = qs.map((q, i) => (i >= n - 4 ? (i === n - 4 ? 40 : 0) : Math.round(q.marks * (55 + ((i * 29) % 50)))));
  return { answers, times };
}
