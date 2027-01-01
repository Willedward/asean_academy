/* ------------------------------------------------------------------------------------------------
 * After a mock: which topics cost the most marks, a practice set made from the misses, and where it goes in the week.
 * Pure. A finished mock (or the mock day's report) becomes a MockRun, and everything here reads only that.
 *   topicsLost    marks lost per topic, most first (a blank is a lost mark too)
 *   mathsSet      up to 9 new questions from William's bank: same topic and outcome as a miss, close in difficulty,
 *                 never one from the paper itself and never a checkpoint or recheck question
 *   englishSet    up to 2 new questions for each weak type. The English bank is small, so when a type has no unseen
 *                 question left the set brings back one you missed (`again`)
 *   studyDays     the next study days from tomorrow
 * // NEW: the mock result API can send the same shape (William).
 * ---------------------------------------------------------------------------------------------- */
import { ISLANDS } from "../../course";
import type { BankQuestion } from "../../content/maths-bank";
import { QUESTION_TYPE_NAME, type EnglishPart, type EnglishQuestion } from "../../lib/english-course";
import { familyOfKind, type Question as GatQuestion } from "../../lib/gatgen";
import { pickSibling, type LadderItem } from "../review/spaced-ladder";
import { markQuestion, type EnglishAnswers } from "../english/english-marking";
import { MOCK_POOLS } from "../mocks/english-mock-rules";
import { topicWithLevel, type MathsMockMark, type MockQuestion } from "../mocks/maths-mock-rules";

export type MockSubject = "maths" | "english" | "gat";
export const SUBJECTS: MockSubject[] = ["maths", "english", "gat"];
export const isSubject = (s: string | undefined): s is MockSubject => SUBJECTS.includes(s as MockSubject);

export interface MockItem { key: string; /** number on the paper, from 1 */ n: number; topicId: string; topic: string; got: number; max: number; blank: boolean }
export interface MockRun { subject: MockSubject; title: string; /** made-up answers, not the student's */ sample: boolean; items: MockItem[] }

export interface TopicLoss { id: string; name: string; lost: number; max: number; wrong: number; blank: number; items: MockItem[] }

export const runScore = (r: MockRun) => r.items.reduce((a, x) => ({ got: a.got + x.got, max: a.max + x.max }), { got: 0, max: 0 });

/** Marks lost per topic, most marks first; ties go to the topic where a bigger share was lost. Topics with nothing lost are left out. */
export function topicsLost(items: MockItem[]): TopicLoss[] {
  const t = new Map<string, TopicLoss>();
  for (const x of items) {
    const s = t.get(x.topicId) ?? { id: x.topicId, name: x.topic, lost: 0, max: 0, wrong: 0, blank: 0, items: [] };
    s.max += x.max;
    if (x.got < x.max) { s.lost += x.max - x.got; s.items.push(x); if (x.blank) s.blank++; else s.wrong++; }
    t.set(x.topicId, s);
  }
  return [...t.values()].filter((x) => x.lost > 0).sort((a, b) => b.lost - a.lost || b.lost / b.max - a.lost / a.max || a.name.localeCompare(b.name));
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** "2 wrong, 1 blank" */
export const missLine = (t: Pick<TopicLoss, "wrong" | "blank">) => [t.wrong && `${t.wrong} wrong`, t.blank && `${t.blank} left blank`].filter(Boolean).join(", ");
export const marksLost = (n: number) => `${plural(n, "mark")} lost`;

/* ---------- a finished mock as a MockRun ---------- */

export function mathsRun(title: string, qs: MockQuestion[], m: Pick<MathsMockMark, "perQ" | "maxQ">, answers: string[][], sample: boolean): MockRun {
  return { subject: "maths", title, sample, items: qs.map((q, i) => ({ key: q.key, n: i + 1, topicId: `${q.level}:${q.topic}`, topic: topicWithLevel(q), got: m.perQ[i]!, max: m.maxQ[i]!, blank: !(answers[i] ?? []).some((v) => v.trim()) })) };
}
export function englishRun(title: string, qs: EnglishQuestion[], answersOf: (q: EnglishQuestion) => EnglishAnswers, sample: boolean): MockRun {
  return { subject: "english", title, sample, items: qs.map((q, i) => {
    const a = answersOf(q), s = markQuestion(q, a);
    return { key: q.stable_key, n: i + 1, topicId: q.question_type, topic: QUESTION_TYPE_NAME[q.question_type], got: s.right, max: s.total, blank: !Object.values(a).some((v) => v.length > 0) };
  }) };
}
/** A GAT paper: one mark a puzzle, by rule family. `picked` is the option index, -1 when left blank. */
export function gatRun(title: string, qs: GatQuestion[], picked: readonly (number | undefined)[], sample: boolean): MockRun {
  return { subject: "gat", title, sample, items: qs.map((q, i) => {
    const f = familyOfKind(q.kind), p = picked[i] ?? -1;
    return { key: `${q.kind}-${q.seed}`, n: i + 1, topicId: f.id, topic: f.name, got: p === q.answerIndex ? 1 : 0, max: 1, blank: p < 0 };
  }) };
}

/* ---------- the practice set ---------- */

/** How many questions each of the 3 topics gets, costliest first. */
export const SET_SHARE = [4, 3, 2];

const islandOf = (q: BankQuestion) => Math.max(0, ISLANDS.findIndex((x) => x.level === q.level && x.code === q.topic));

export function mathsSet(run: MockRun, bank: BankQuestion[]): LadderItem[] {
  const byKey = new Map(bank.map((q) => [q.key, q])), used = new Set(run.items.map((x) => x.key)), out: LadderItem[] = [];
  topicsLost(run.items).slice(0, 3).forEach((t, r) => {
    /* questions you tried and missed first, then the ones you left */
    const missed = [...t.items].sort((a, b) => +a.blank - +b.blank || a.n - b.n).flatMap((x) => byKey.get(x.key) ?? []);
    const topic = bank.filter((q) => `${q.level}:${q.topic}` === t.id);
    for (let j = 0; j < SET_SHARE[r]! && missed.length; j++) {
      const orig = missed[j % missed.length]!;
      const q = pickSibling(orig, topic, j, used) ?? pickSibling({ ...orig, outcome: undefined } as BankQuestion, topic, j, used);
      if (!q) continue;
      used.add(q.key);
      out.push({ i: islandOf(q as BankQuestion), k: 0, q, orig, why: { w: "rev", st: 0, iv: 1, txt: "", short: "" }, st: 0, iv: 1, sim: true, txt: "", step: 1, gap: 1 });
    }
  });
  return out;
}

export interface EnglishSetItem { q: EnglishQuestion; /** one you missed, because no unseen question of this type is left */ again: boolean }

export function englishSet(run: MockRun, all: EnglishQuestion[], each = 2): EnglishSetItem[] {
  const used = new Set(run.items.map((x) => x.key));
  return topicsLost(run.items).slice(0, 3).flatMap((t): EnglishSetItem[] => {
    const unseen = all.filter((q) => q.question_type === t.id && MOCK_POOLS.includes(q.exposure_pool) && !used.has(q.stable_key))
      .sort((a, b) => MOCK_POOLS.indexOf(a.exposure_pool) - MOCK_POOLS.indexOf(b.exposure_pool) || a.difficulty - b.difficulty || a.stable_key.localeCompare(b.stable_key)).slice(0, each);
    if (unseen.length) return unseen.map((q) => ({ q, again: false }));
    const worst = [...t.items].sort((a, b) => b.max - b.got - (a.max - a.got))[0];
    const q = worst && all.find((x) => x.stable_key === worst.key);
    return q ? [{ q, again: true }] : [];
  });
}

/** Demo only: a right answer for most parts, a wrong one for some (the English mock's sample run uses it too). */
// NEW: sample until the API has it
export function sampleEnglishAnswer(p: EnglishPart, i: number): string | string[] {
  const r = p.response, ok = (i * 37) % 100 < 72;
  if (r.type === "single_choice") return ok ? r.correct_key : r.options.find((o) => o.key !== r.correct_key)!.key;
  if (r.type === "multiple_response") return ok ? r.correct_keys : r.correct_keys.slice(0, 1);
  return ok ? r.canonical_answer : "the";
}

/* ---------- the week ---------- */

/** The next `n` study days from tomorrow. `days` is Monday first; with no study day switched on, every day counts. */
export function studyDays(days: boolean[], from: Date, n: number): Date[] {
  const on = days.some(Boolean) ? days : days.map(() => true), out: Date[] = [];
  for (let d = 1; out.length < n && d <= 28; d++) {
    const x = new Date(from.getFullYear(), from.getMonth(), from.getDate() + d);
    if (on[(x.getDay() + 6) % 7]) out.push(x);
  }
  return out;
}
/** Is `d` in the same Monday to Sunday week as `from`? */
export function sameWeek(d: Date, from: Date): boolean {
  const monday = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate() - ((x.getDay() + 6) % 7)).getTime();
  return monday(d) === monday(from);
}
