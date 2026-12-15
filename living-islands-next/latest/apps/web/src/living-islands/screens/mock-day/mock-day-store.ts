/* The mock day's papers, clock and answers. In memory for the preview, so a reload starts it again. // NEW (mock day API: the
 * chosen date, when each paper started, and the answers). The clock keeps going when the student leaves the page. */
import { useSyncExternalStore } from "react";

import { checkAnswer, sampleAnswer } from "../../lib/answer-check";
import { mock, type Question as GatQuestion } from "../../lib/gatgen";
import type { Track } from "../../student-store";
import { englishRun, gatRun, mathsRun, sampleEnglishAnswer, type MockRun, type MockSubject } from "../after-mock/after-mock-rules";
import { ENGLISH_ALL } from "../after-mock/after-mock-store";
import { pickEnglishMock, type PickedSection } from "../mocks/english-mock-rules";
import { markMathsMock, pickMathsMock, sampleMathsRun, topicWithLevel, type MockQuestion } from "../mocks/maths-mock-rules";
import { BLOCKS, DAYS, emptySheet, sampleEnglishSheet, sampleGat, type MockDate, type Sheet } from "./mock-day-rules";

/** A maths paper the on-screen mock doesn't start with (it counts up from 1), and a GAT paper of its own. */
const MATHS_SEED = 2027, GAT_SEED = 20270320;
export interface Papers { maths: MockQuestion[]; english: PickedSection[]; gat: GatQuestion[] }
const made = new Map<Track, Papers>();
/** The same three papers every time, for printing, answering and marking. */
export function papersFor(track: Track): Papers {
  let p = made.get(track);
  if (!p) { p = { maths: pickMathsMock(track, MATHS_SEED), english: pickEnglishMock(ENGLISH_ALL), gat: mock(GAT_SEED, "2024") }; made.set(track, p); }
  return p;
}
export const englishQs = (p: Papers) => p.english.flatMap((s) => s.questions);

export function reportRun(s: MockSubject, p: Papers, sheet: Sheet, sample: boolean): MockRun {
  if (s === "maths") {
    const a = p.maths.map((q, i) => q.parts.map((_, j) => sheet.maths[i]?.[j] ?? ""));
    return mathsRun("Mock day, maths", p.maths, markMathsMock(p.maths, a, (q, j, v) => checkAnswer(q.parts[j]!.response, v), topicWithLevel), a, sample);
  }
  if (s === "english") return englishRun("Mock day, English", englishQs(p), (q) => sheet.english[q.stable_key] ?? {}, sample);
  return gatRun("Mock day, GAT", p.gat, sheet.gat, sample);
}

interface State { date: MockDate; /** index into BLOCKS; -1 before the start, BLOCKS.length when the day is over */ at: number; /** ms */ endsAt: number; sheet: Sheet; sample: boolean }
let state: State = { date: DAYS[0], at: -1, endsAt: 0, sheet: emptySheet(), sample: false };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

export const mockDayStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  setDate(date: MockDate) { set({ date }); },
  /** Start the next paper or break now. */
  next(now = Date.now()) { const at = state.at + 1; set({ at, endsAt: at < BLOCKS.length ? now + BLOCKS[at]!.minutes * 60000 : 0 }); },
  /** Finished early: the clock for this one stops. */
  stop(now = Date.now()) { set({ endsAt: now }); },
  restart() { set({ at: -1, endsAt: 0 }); },
  /** Typing over the Demo's made-up sheet keeps the rest of it, so it stays marked as a sample. */
  write(p: Partial<Sheet>) { set({ sheet: { ...state.sheet, ...p } }); },
  clear() { set({ sheet: emptySheet(), sample: false }); },
  fillSample(track: Track) {
    const p = papersFor(track), m = sampleMathsRun(p.maths, (q, j) => sampleAnswer(q.parts[j]!.response));
    set({ sample: true, sheet: { maths: m.answers, english: sampleEnglishSheet(englishQs(p), sampleEnglishAnswer), gat: sampleGat(p.gat) } });
  },
};
export const useMockDay = () => useSyncExternalStore(mockDayStore.subscribe, mockDayStore.get, mockDayStore.get);
