import { describe, expect, it } from "vitest";

import { checkpointFor } from "../content/sample-course";
import type { Question } from "../content/types";
import { sampleAnswer } from "../lib/answer-check";
import { demoAnswers, demoRun, markCheckpoint, needToPass, newRun, questionRight } from "./checkpoint-rules";

/* Island 1 (N1) has an 8-question checkpoint in the sample course */
const qs: Question[] = checkpointFor(0, 0)!.questions;
const right = (q: Question) => q.parts.map((p) => sampleAnswer(p.response));
const wrong = (q: Question) => q.parts.map(() => "0");
/** The first `bad` questions wrong, the rest right. */
const answers = (bad: number) => qs.map((q, k) => (k < bad ? wrong(q) : right(q)));

describe("needToPass: 70%, rounded up (F-08, F-19)", () => {
  it("is 6 of 8, 5 of 7, 7 of 10 and 1 of 1", () => {
    expect(needToPass(8)).toBe(6);
    expect(needToPass(7)).toBe(5);
    expect(needToPass(10)).toBe(7); /* exactly 70% passes */
    expect(needToPass(1)).toBe(1);
  });
});

describe("markCheckpoint (F-08)", () => {
  it("the sample checkpoint has 8 questions", () => expect(qs).toHaveLength(8));

  it("all right: 8 of 8, pass", () => {
    expect(markCheckpoint(qs, answers(0))).toEqual({ right: qs.map(() => true), got: 8, pass: true });
  });
  it("on the 70% line: 6 of 8 passes, 5 of 8 does not", () => {
    const six = markCheckpoint(qs, answers(2)), five = markCheckpoint(qs, answers(3));
    expect(six).toMatchObject({ got: 6, pass: true });
    expect(six.right.slice(0, 3)).toEqual([false, false, true]);
    expect(five).toMatchObject({ got: 5, pass: false });
  });
  it("a question is right only when every part is right", () => {
    const multi = qs.find((q) => q.parts.length > 1);
    if (!multi) return; /* every question in this form has one part */
    const vals = right(multi);
    vals[vals.length - 1] = "0";
    expect(questionRight(multi, vals)).toBe(false);
    expect(questionRight(multi, right(multi))).toBe(true);
  });
  it("blank or missing answers are wrong, not an error", () => {
    expect(markCheckpoint(qs, [])).toMatchObject({ got: 0, pass: false });
    expect(markCheckpoint(qs, newRun(qs, 0).ans)).toMatchObject({ got: 0, pass: false });
  });
  it("no questions: nothing right, and 0 of 0 counts as a pass (Level 2 has its own 'Pass it for the demo')", () => {
    expect(markCheckpoint([], [])).toEqual({ right: [], got: 0, pass: true });
  });
});

describe("the Demo checkpoint uses the same marking (F-08)", () => {
  it("pass: every answer right, locked, on Marking", () => {
    const r = demoRun(qs, 0, true);
    expect(r.stage).toBe("marking");
    expect(r.locked.every(Boolean)).toBe(true);
    expect(r.result).toEqual(markCheckpoint(qs, r.ans));
    expect(r.result).toMatchObject({ got: 8, pass: true });
  });
  it("fail: the first half wrong, so 4 of 8 and not passed", () => {
    const r = demoRun(qs, 1, false);
    expect(r.attempt).toBe(1);
    expect(r.result).toMatchObject({ got: 4, pass: false });
    expect(r.result!.right).toEqual([false, false, false, false, true, true, true, true]);
    expect(demoAnswers(qs, false)[0]).toEqual(wrong(qs[0]!));
  });
  it("with no questions it is a plain new run", () => {
    expect(demoRun([], 2, true)).toEqual(newRun([], 2));
  });
});
