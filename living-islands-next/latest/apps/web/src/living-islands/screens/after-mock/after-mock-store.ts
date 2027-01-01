/* The last finished mock of each subject, so "After your mock" opens on the student's own result, and the practice days
 * they added from it. Kept in memory for the preview. // NEW (mock result API, and the plan API for the added days). */
import { useSyncExternalStore } from "react";

import { openBank } from "../../content/maths-bank";
import raw from "../../content/english-course.json";
import type { EnglishQuestion } from "../../lib/english-course";
import { checkAnswer, sampleAnswer } from "../../lib/answer-check";
import { demoResults, initialState } from "../gat/gat-state";
import { pickEnglishMock } from "../mocks/english-mock-rules";
import { MATHS_MOCKS, markMathsMock, pickMathsMock, sampleMathsRun, topicWithLevel } from "../mocks/maths-mock-rules";
import { englishRun, gatRun, mathsRun, sampleEnglishAnswer, type MockRun, type MockSubject } from "./after-mock-rules";

export const MATHS_BANK = openBank();
export const ENGLISH_ALL = Object.values((raw as unknown as { questions: Record<string, EnglishQuestion> }).questions);

/** A made-up run on the real papers (the same sample the mocks' own Demo results use). */
// NEW: sample until the API has it
export function sampleRun(subject: MockSubject): MockRun {
  if (subject === "maths") {
    const qs = pickMathsMock("sec1"), run = sampleMathsRun(qs, (q, j) => sampleAnswer(q.parts[j]!.response));
    return mathsRun(MATHS_MOCKS.sec1.title, qs, markMathsMock(qs, run.answers, (q, j, v) => checkAnswer(q.parts[j]!.response, v), topicWithLevel), run.answers, true);
  }
  if (subject === "english") {
    const qs = pickEnglishMock(ENGLISH_ALL).flatMap((s) => s.questions);
    let c = 0;
    const ans = new Map(qs.map((q) => [q.stable_key, Object.fromEntries(q.parts.map((p) => [p.position, sampleEnglishAnswer(p, c++)]))]));
    return englishRun("English Paper 1", qs, (q) => ans.get(q.stable_key)!, true);
  }
  const st = demoResults(initialState(false), "2024");
  return gatRun("GAT: 100 in 60", st.qs, st.picked, true);
}

interface State { runs: Partial<Record<MockSubject, MockRun>>; planned: Partial<Record<MockSubject, boolean>> }
let state: State = { runs: {}, planned: {} };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

export const afterMockStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** A mock was just finished: its days are not in the week yet. */
  finished(run: MockRun) { set({ runs: { ...state.runs, [run.subject]: run }, planned: { ...state.planned, [run.subject]: false } }); },
  plan(s: MockSubject, on: boolean) { set({ planned: { ...state.planned, [s]: on } }); },
};
export const useAfterMock = () => useSyncExternalStore(afterMockStore.subscribe, afterMockStore.get, afterMockStore.get);
