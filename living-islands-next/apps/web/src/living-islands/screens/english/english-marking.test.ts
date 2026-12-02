import { describe, expect, it } from "vitest";

import { ENGLISH_MODULES, englishForm, englishLesson, englishQuestion, passageOf, type EnglishQuestion } from "../../lib/english-course";
import {
  allAnswered, applyCheck, applyRetryCheck, emptyQState, giveUp, givenText, isDone, learnScore, markPart, markQuestion, needToPass, paragraphRef,
  rightAnswerText, scoreByType, setBanked, splitGaps, usedWords, wordBank, type EnglishQState,
} from "./english-marking";
import { boxLessonText, setLessonText } from "./lesson-text";

const Q = (k: string): EnglishQuestion => { const q = englishQuestion(k); if (!q) throw new Error(k); return q; };
const rightAnswers = (q: EnglishQuestion) => Object.fromEntries(q.parts.map((p) => {
  const r = p.response;
  return [p.position, r.type === "single_choice" ? r.correct_key : r.type === "multiple_response" ? [...r.correct_keys] : r.canonical_answer];
}));

describe("splitGaps", () => {
  it("splits text and numbered gaps", () => {
    expect(splitGaps("A {{1}} b {{12}}.")).toEqual([{ text: "A " }, { gap: 1 }, { text: " b " }, { gap: 12 }, { text: "." }]);
    expect(splitGaps("{{3}} starts")).toEqual([{ gap: 3 }, { text: " starts" }]);
    expect(splitGaps("no gaps")).toEqual([{ text: "no gaps" }]);
  });
  it("finds one gap per part in every cloze passage", () => {
    for (const k of ["eb-l1-001", "eo-l1-001", "eo-l5-006"]) {
      const q = Q(k), p = passageOf(q)!;
      const gaps = p.paragraphs.flatMap(splitGaps).flatMap((b) => ("gap" in b ? [b.gap] : []));
      expect(gaps.sort((a, b) => a - b)).toEqual(q.parts.map((x) => x.position));
    }
  });
});

describe("marking", () => {
  it("marks a whole question right with the right answers and wrong with blanks", () => {
    for (const k of ["eb-l1-001", "eo-l1-001", "er-l1-001", "ev-l1-001", "eg-l1-005", "ex-l1-001"]) {
      const q = Q(k);
      const all = markQuestion(q, rightAnswers(q));
      expect(all.right).toBe(q.parts.length);
      expect(markQuestion(q, {}).right).toBe(0);
    }
  });
  it("multiple response needs exactly the right set", () => {
    const p = Q("eg-l1-005").parts[0]!;
    expect(markPart(p, ["A", "B"])).toBe(true);
    expect(markPart(p, ["B", "A"])).toBe(true);
    expect(markPart(p, ["A"])).toBe(false);
    expect(markPart(p, ["A", "B", "C"])).toBe(false);
  });
  it("open cloze uses the normalisation (case, spaces)", () => {
    const p = Q("eo-l1-001").parts[0]!;
    expect(markPart(p, "  AN ")).toBe(true);
    expect(markPart(p, "a")).toBe(false);
  });
  it("after_item checks one part, after_group all at once, first result kept", () => {
    const item = Q("ev-l1-001");
    expect(item.feedback_timing).toBe("after_item");
    let s: EnglishQState = { ...emptyQState(), answers: { 1: "A" } };
    s = applyCheck(item, s, 1);
    expect(s.marked[1]).toBe(false);
    s = applyCheck(item, { ...s, answers: { 1: "B" } }, 1);
    expect(s.marked[1]).toBe(false);
    expect(isDone(item, s)).toBe(true);

    const grp = Q("er-l1-001");
    const g = applyCheck(grp, { ...emptyQState(), answers: rightAnswers(grp) }, 1);
    expect(Object.keys(g.marked)).toHaveLength(grp.parts.length);
    expect(learnScore(grp, g).right).toBe(grp.parts.length);
  });
  it("allAnswered ignores empty text and empty selections", () => {
    const q = Q("eg-l1-005");
    expect(allAnswered(q, { 1: [] })).toBe(false);
    expect(allAnswered(q, { 1: ["A"] })).toBe(true);
    expect(allAnswered(Q("eo-l5-006"), { 1: " ", 2: "x" })).toBe(false);
  });
});

describe("word bank", () => {
  it("uses each word once: putting a used word in a new gap takes it out of the old one", () => {
    let a = setBanked({}, 1, "C");
    a = setBanked(a, 2, "E");
    a = setBanked(a, 3, "C");
    expect(a).toEqual({ 2: "E", 3: "C" });
    expect(usedWords(a).get("C")).toBe(3);
    expect(setBanked(a, 2, "")).toEqual({ 3: "C" });
  });
  it("is the shared option list of a banked cloze", () => {
    expect(wordBank(Q("eb-l1-001")).length).toBe(12);
  });
});

describe("reading and text", () => {
  it("finds the paragraph a prompt names", () => {
    expect(paragraphRef("Which single word in paragraph 2 means x?")).toBe(2);
    expect(paragraphRef("In Paragraph 3, what does it refer to?")).toBe(3);
    expect(paragraphRef("What is the main idea?")).toBeNull();
  });
  it("writes answers as text for the review", () => {
    const p = Q("ev-l1-001").parts[0]!;
    expect(rightAnswerText(p)).toBe("B. hazardous");
    expect(givenText(p, undefined)).toBe("No answer");
    expect(givenText(p, "A")).toBe("A. safe");
  });
  it("sets lesson text: terms, examples, paragraphs", () => {
    const bits = setLessonText(["Locate: find the expression.", "Example: “Maya showed Idris.”", "In “The slope was steep,” a clue.", "Plain words here."]);
    expect(bits.map((b) => b.kind)).toEqual(["term", "example", "example", "p"]);
  });
});

describe("papers", () => {
  it("adds scores up per type and sets the 80% pass mark", () => {
    const by = scoreByType([
      { key: "a", type: "banked_cloze", right: 3, total: 5, parts: [] },
      { key: "b", type: "reading_comprehension", right: 2, total: 6, parts: [] },
      { key: "c", type: "banked_cloze", right: 5, total: 5, parts: [] },
    ]);
    expect(by).toEqual([{ type: "banked_cloze", right: 8, total: 10 }, { type: "reading_comprehension", right: 2, total: 6 }]);
    expect(needToPass(5)).toBe(4);
    expect(needToPass(10)).toBe(8);
    expect(needToPass(12)).toBe(10);
  });
  it("the content the screens are tested with exists", () => {
    expect(englishLesson("e1-lesson-01")?.sections).toHaveLength(7);
    expect(englishForm("english-checkpoint-e3-banked-cloze-a-v1")?.question_keys.length).toBeGreaterThan(0);
  });
});

describe("practice second go (3 Nov 2026)", () => {
  it("a wrong first check opens one more go; the score keeps the first check", () => {
    const item = Q("ev-l1-001");
    const right = rightAnswers(item)[1] as string;
    const wrong = item.parts[0]!.response.type === "single_choice" ? item.parts[0]!.response.options.find((o) => o.key !== right)!.key : "zzz";
    let s: EnglishQState = { ...emptyQState(), answers: { 1: wrong } };
    s = applyRetryCheck(item, s, 1);
    expect(s.marked[1]).toBe(false);
    expect(s.second?.[1]).toBe("trying");
    expect(isDone(item, s)).toBe(false);
    s = applyRetryCheck(item, { ...s, answers: { 1: right } }, 1);
    expect(s.second?.[1]).toBe(true);
    expect(isDone(item, s)).toBe(true);
    expect(learnScore(item, s).right).toBe(0);
  });
  it("right first time needs no second go; giving up shows the answer", () => {
    const item = Q("ev-l1-001");
    const ok = applyRetryCheck(item, { ...emptyQState(), answers: rightAnswers(item) }, 1);
    expect(ok.second?.[1]).toBeUndefined();
    expect(isDone(item, ok)).toBe(true);
    const tried = applyRetryCheck(item, { ...emptyQState(), answers: { 1: "zz" } }, 1);
    expect(isDone(item, giveUp(tried, 1))).toBe(true);
  });
});

describe("labelled boxes (3 Nov 2026)", () => {
  it("guesses a box from the part and the words, plain otherwise", () => {
    const tones = boxLessonText(["Use a pronoun only when one clear antecedent matches.", "Do not choose the nearest noun.", "Example: “Maya showed Idris.”"], "explicit_model").map((b) => b.tone);
    expect(tones).toEqual(["key", "warn", "example"]);
    expect(boxLessonText(["Option trap: an option matched the topic."], "error_classification")[0]).toMatchObject({ tone: "mistake", term: "Option trap" });
    expect(boxLessonText(["Locate: find the expression."], "guided_practice")[0]).toMatchObject({ tone: "step", term: "Locate" });
    expect(boxLessonText(["‘The collection of maps is locked’ agrees with collection."], "worked_analysis")[0]!.tone).toBe("example");
    expect(boxLessonText(["Strip interrupting phrases first."], "guided_practice")[0]!.tone).toBe("plain");
  });
  it("never drops text: every paragraph of every lesson gives one box with the same words", () => {
    const keys = ENGLISH_MODULES.flatMap((m) => m.lessons.map((l) => l.stable_key));
    let n = 0;
    for (const k of keys) {
      const l = englishLesson(k);
      if (!l) continue;
      n++;
      for (const s of l.sections) expect(boxLessonText(s.content, s.section_type)).toHaveLength(s.content.length);
    }
    expect(n).toBeGreaterThan(30);
  });
});
