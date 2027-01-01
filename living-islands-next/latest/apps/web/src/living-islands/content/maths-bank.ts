/* William's full maths question bank (2,052 questions: Sec 1 and Sec 2, 19 topics, plus the diagnostic banks),
 * a read-only copy made by tools/maths-bank/build-bank.py. Decided 3 Nov 2026 (Alvaro): load all of it, so practice
 * stops repeating the same 3 questions per lesson. Draft content, not yet checked by a former scholar.
 * In the app the practice session endpoints pick the questions; this is the preview's stand-in for that. */
import data from "./maths-bank.json";
import type { Question } from "./types";
import { PROTECTED_KEYS } from "./protected";

export interface BankQuestion extends Question {
  level: 1 | 2;
  topic: string;
  bank: "practice" | "diagnostic";
}

interface BankFile {
  source: string;
  count: number;
  topics: { level: number; code: string; practice: number; diagnostic: number }[];
  questions: Record<string, BankQuestion>;
  assets: Record<string, string>;
}

export const mathsBank = data as unknown as BankFile;
const ALL = Object.values(mathsBank.questions);

/** Practice-bank questions for a topic and its outcomes (e.g. level 1, "N1", ["1.1"]), easiest first.
 *  Checkpoint and recheck questions (content/protected.ts) are left out (T3-02). */
export function bankFor(level: number, topic: string, outcomes: string[]): BankQuestion[] {
  const t = topic.toUpperCase();
  return ALL.filter((q) => q.bank === "practice" && !PROTECTED_KEYS.has(q.key) && q.level === level && q.topic === t && !!q.outcome && outcomes.includes(q.outcome))
    .sort((a, b) => a.difficulty - b.difficulty || a.key.localeCompare(b.key));
}

/** Target difficulties for `m` slots, spread evenly from `lo` to 5: a gentle climb to exam level. */
export function ladder(m: number, lo: number): number[] {
  if (m <= 0) return [];
  if (m === 1) return [Math.min(5, lo)];
  return Array.from({ length: m }, (_, i) => Math.round(lo + ((5 - lo) * i) / (m - 1)));
}

/** A practice paper of `n` questions. Round 0: the hand-picked starters, then the bank climbing from just above
 *  them to the hardest. Round 1, 2, ... ("Practise again"): fresh questions not used in earlier rounds, easiest first,
 *  so a student rarely sees a repeat. When too few fresh ones are left, earlier ones top the paper up. */
export function bankPaper(pool: Question[], starters: Question[], n: number, round = 0): Question[] {
  const used = new Set<string>();
  let paper: Question[] = [];
  for (let r = 0; r <= round; r++) {
    if (pool.every((q) => used.has(q.key))) used.clear();
    paper = r === 0 ? starters.slice(0, n) : [];
    paper.forEach((q) => used.add(q.key));
    const lo = paper.length ? Math.min(5, Math.max(...paper.map((q) => q.difficulty)) + 1) : 1;
    for (const d of ladder(n - paper.length, lo)) {
      const left = pool.filter((q) => !used.has(q.key));
      const q = left.find((x) => x.difficulty === d) ?? left.find((x) => x.difficulty > d) ?? left.at(-1);
      if (!q) break;
      paper.push(q); used.add(q.key);
    }
    /* not enough fresh ones left: top up with ones seen in earlier rounds, so the paper keeps its length */
    for (const q of pool) { if (paper.length >= n) break; if (!paper.some((x) => x.key === q.key)) paper.push(q); }
    paper.sort((a, b) => a.difficulty - b.difficulty);
  }
  return paper;
}

export function bankAsset(key: string): string | undefined {
  return mathsBank.assets[key];
}

/** Practice-bank questions that may go into practice and mocks: not diagnostic, not protected (T3-02). */
export const openBank = (): BankQuestion[] => ALL.filter((q) => q.bank === "practice" && !PROTECTED_KEYS.has(q.key));

/** How many questions each topic has, for the Demo and the README. */
export const bankCount = mathsBank.count;
