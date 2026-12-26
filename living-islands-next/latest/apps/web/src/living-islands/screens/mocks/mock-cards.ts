/* ------------------------------------------------------------------------------------------------
 * The mock list shown on Practise > Mocks and the "mock:..." targets, without the mocks themselves (perf P-03), so
 * the Practise page and the shell don't import the maths bank. MocksLayer (mocks-layer.tsx) opens each mock.
 * ---------------------------------------------------------------------------------------------- */
import { courseSummary } from "../../content/course-summary";

/** T2-15: what a full mock's result does and doesn't feed (Alvaro to decide whether mock misses should join Try again
 *  and steer the plan). Shown on every mock result. */
/* Reviewer note (Demo menu): formats are from past candidates' reports, to be confirmed with recent candidates (QA T4-05). */
export const MOCK_FORMAT_NOTE = "Mock tests follow the format past students describe.";
/** 8 Nov 2026 (Impeccable critique): shown on a phone on the long mocks (`long` below), as a small calm note. */
export const MOCK_DEVICE_NOTE = "Best on a laptop or tablet.";
export const MOCK_RESULTS_NOTE = "Mock results are just for you. They don't go into Review and don't change your skill meters or your plan.";

export interface MockCard {
  key: string;
  subject: "maths" | "english" | "patterns";
  title: string;
  /** "2 hours · 34 questions · about 96 marks" */
  length: string;
  bring: string;
  note?: string;
  target: string;
  /** a second way in, e.g. the Sec 1 length of the essay */
  alt?: { label: string; target: string };
  /** a 2-hour paper: on a phone the card adds MOCK_DEVICE_NOTE ("Best on a laptop or tablet.") */
  long?: boolean;
}

/** The maths mock's length, read from the small summary (pickMathsMock needs the whole bank; the summary has its
 *  question and mark counts for seed 1, and mock-cards.test.ts checks them). */
function mathsLength(v: "sec1" | "sec3"): string {
  const m = courseSummary.mocks[v];
  return `2 hours · ${m.questions} questions · ${m.marks} marks`;
}

export const MOCK_CARDS: MockCard[] = [
  { key: "maths-sec1", subject: "maths", title: "Maths mock: Sec 1 entry", length: mathsLength("sec1"), bring: "Paper and a pencil for your working. No calculator.", target: "mock:maths:sec1", long: true },
  { key: "maths-sec3", subject: "maths", title: "Maths mock: Sec 3 entry", length: mathsLength("sec3"), bring: "Paper and a pencil for your working. No calculator.", target: "mock:maths:sec3", long: true },
  { key: "english", subject: "english", title: "English Paper 1", length: "90 minutes · 50 marks · 5 sections", bring: "Nothing. Scrap paper if you like notes.", target: "mock:english" },
  { key: "essay", subject: "english", title: "Essay mock (with AI feedback)", length: "30 minutes · 1 of 2 prompts · about 300 words (Sec 1 entry: about 200)", bring: "Scrap paper to plan. Write on paper and add a photo, or type.", note: "AI feedback in about a minute.", target: "mock:essay:sec3", alt: { label: "Sec 1 length", target: "mock:essay:sec1" } },
  { key: "gat", subject: "patterns", title: "GAT: 100 in 60", length: "60 minutes · 100 questions · 4 choices each", bring: "Nothing. A watch helps you pace: about 36 s each.", note: "Mostly 3 by 3 picture grids, as recent candidates describe the test. MOE does not publish the format.", target: "gat-mock:2024" },
];

export type MockOpen = { kind: "maths"; version: "sec1" | "sec3"; sample: boolean } | { kind: "english"; sample: boolean } | { kind: "essay"; level: "sec1" | "sec3" };

/** Reads a "mock:..." target; null when it isn't one. */
export function parseMock(target: string): MockOpen | null {
  const [what, a, b] = target.split(":");
  if (what !== "mock") return null;
  if (a === "maths") return { kind: "maths", version: b === "sec3" ? "sec3" : "sec1", sample: target.endsWith(":results") };
  if (a === "english") return { kind: "english", sample: b === "results" };
  if (a === "essay") return { kind: "essay", level: b === "sec1" ? "sec1" : "sec3" };
  return null;
}
