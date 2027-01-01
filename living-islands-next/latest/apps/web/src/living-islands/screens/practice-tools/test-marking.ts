/* Marking for the short test and the tryout, with the checks the mocks already use: maths answer-check (whole marks for
 * each right part, like markMathsMock), English markQuestion (one mark a gap), GAT one mark a puzzle. */
import type { BankQuestion } from "../../content/maths-bank";
import { checkAnswer } from "../../lib/answer-check";
import type { EnglishQuestion } from "../../lib/english-course";
import type { Question as GatQuestion } from "../../lib/gatgen";
import type { MockRun, MockSubject } from "../after-mock/after-mock-rules";
import { emptyQState, hasAnswer, markQuestion, type EnglishQState } from "../english/english-marking";
import { partMarks, questionMarks } from "../mocks/maths-mock-rules";
import type { AnyQ } from "./short-test-pools";
import type { PartKind, Picked } from "./short-test-rules";

interface Base { key: string; topic: string; topicName: string; again: boolean }
export type TestItem = (Base & { kind: "maths"; q: BankQuestion }) | (Base & { kind: "english"; q: EnglishQuestion }) | (Base & { kind: "gat"; q: GatQuestion });

export const asTest = (kind: PartKind, picked: Picked<AnyQ>[]): TestItem[] =>
  picked.map((p) => ({ kind, key: p.key, topic: p.topic, topicName: p.topicName, again: p.again, q: p.q }) as TestItem);

/** One answer slot per question: maths parts typed, English gaps, the GAT choice (-1 = none). */
export interface TestAnswer { text: string[]; eng: EnglishQState; pick: number }
export const emptyAnswer = (): TestAnswer => ({ text: [], eng: emptyQState(), pick: -1 });

export interface ItemMark { got: number; max: number; blank: boolean; /** right per part (maths and English) */ parts: boolean[] }

export function markItem(t: TestItem, a: TestAnswer): ItemMark {
  if (t.kind === "maths") {
    const parts = t.q.parts.map((p, j) => checkAnswer(p.response, a.text[j] ?? ""));
    return { got: parts.reduce((s, ok, j) => s + (ok ? partMarks(t.q, j) : 0), 0), max: questionMarks(t.q), blank: !a.text.some((v) => v?.trim()), parts };
  }
  if (t.kind === "english") {
    const s = markQuestion(t.q, a.eng.answers);
    return { got: s.right, max: s.total, blank: !t.q.parts.some((p) => hasAnswer(a.eng.answers[p.position])), parts: s.parts };
  }
  const ok = a.pick === t.q.answerIndex;
  return { got: ok ? 1 : 0, max: 1, blank: a.pick < 0, parts: [ok] };
}

export const isAnswered = (t: TestItem, a: TestAnswer | undefined) => !!a && !markItem(t, a).blank;

export interface TestMark { got: number; max: number; marks: ItemMark[]; wrongKeys: string[] }
export function markTest(items: TestItem[], answers: Record<string, TestAnswer>): TestMark {
  const marks = items.map((t) => markItem(t, answers[t.key] ?? emptyAnswer()));
  return { got: marks.reduce((s, m) => s + m.got, 0), max: marks.reduce((s, m) => s + m.max, 0), marks, wrongKeys: items.filter((_, i) => marks[i]!.got < marks[i]!.max).map((t) => t.key) };
}

/** The test as a mock run, so "After your mock" can open on it (tryout). */
export function asRun(subject: MockSubject, title: string, items: TestItem[], m: TestMark, sample: boolean): MockRun {
  return { subject, title, sample, items: items.map((t, i) => ({ key: t.key, n: i + 1, topicId: t.topic, topic: t.topicName, got: m.marks[i]!.got, max: m.marks[i]!.max, blank: m.marks[i]!.blank })) };
}
