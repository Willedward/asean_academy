import { describe, expect, it } from "vitest";

import { lessonAt, practiceFor } from "../content/sample-course";
import { mathsBank } from "../content/maths-bank";
import type { LessonSection, Question } from "../content/types";
import { englishQuestion, type EnglishQuestion } from "../lib/english-course";
import { applyCheck, applyRetryCheck, emptyQState, giveUp, type EnglishQState } from "./english/english-marking";
import { celebrationsOn } from "./misc/celebrate-store";
import {
  answerTexts, englishTutorSource, hideAnswer, mathsTutorSource, recallTutorSource, revealsAnswer, tutorAllowed, type TutorLine,
} from "./tutor-source";
import raw from "../content/english-course.json";

const ALL = Object.keys((raw as unknown as { questions: Record<string, unknown> }).questions).map((k) => englishQuestion(k)!);
const teachText = (ls: TutorLine[]) => ls.map((l) => (typeof l.text === "string" ? l.text : "")).join(" ");
const Q = (k: string): EnglishQuestion => { const q = englishQuestion(k); if (!q) throw new Error(k); return q; };

describe("where the tutor may appear", () => {
  it("only practice and lesson places", () => {
    for (const p of ["maths-practice", "maths-try-again", "maths-lesson", "english-practice", "english-lesson"] as const) expect(tutorAllowed(p)).toBe(true);
    for (const p of ["maths-checkpoint", "english-checkpoint", "english-check", "gat-mock", "readiness-check"] as const) expect(tutorAllowed(p)).toBe(false);
  });
});

describe("hideAnswer", () => {
  it("drops sentences that name the right word, keeps the rest", () => {
    expect(hideAnswer("‘Wandered’ suggests aimless movement. It is less precise than ‘clouds drifted’.", ["drifted"])).toBe("‘Wandered’ suggests aimless movement.");
    expect(revealsAnswer("This is ungrammatical.", ["is"])).toBe(false);
    expect(revealsAnswer("Use “is” here.", ["is"])).toBe(true);
  });
});

describe("English adapter", () => {
  it("before a try: no Explain, not tried, and no right answer in the hints", () => {
    for (const q of ALL) {
      const src = englishTutorSource(q, emptyQState());
      expect(src.tried).toBe(false);
      expect(src.explain).toEqual([]);
      expect(src.whyNot).toEqual([]);
      for (const p of q.parts) expect(revealsAnswer(teachText(src.hints), answerTexts(p).filter((a) => a.length >= 4))).toBe(false);
    }
  });

  it("after each wrong pick: Teach lines never hold the right option, Explain has the correct explanation", () => {
    let checked = 0;
    for (const q of ALL) {
      for (const p of q.parts) {
        const r = p.response;
        if (r.type !== "single_choice") continue;
        for (const o of r.options.filter((x) => x.key !== r.correct_key)) {
          let s: EnglishQState = { ...emptyQState(), answers: { [p.position]: o.key } };
          s = q.feedback_timing === "after_group" ? applyCheck(q, s, null) : applyRetryCheck(q, s, p.position);
          const src = englishTutorSource(q, s);
          /* the student's own pick is quoted back; a long option can contain the right one, so leave it out here */
          const teach = teachText([...src.hints, ...src.whyNot]).replace(`“${o.text}”`, "");
          expect(revealsAnswer(teach, answerTexts(p))).toBe(false);
          expect(teach).toContain(`You picked ${o.key}`);
          if (q.feedback_timing === "after_group") {
            expect(src.tried).toBe(true);
            expect(src.explain.map((l) => l.text)).toContain(p.correct_explanation);
          } else {
            /* T3-25: during the second go Explain stays closed; it opens after "Show the answer" */
            expect(src.explain.map((l) => l.text)).not.toContain(p.correct_explanation);
            expect(englishTutorSource(q, giveUp(s, p.position)).explain.map((l) => l.text)).toContain(p.correct_explanation);
          }
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it("cuts a rationale that names the right word", () => {
    const q = ALL.find((x) => x.parts.some((p) => p.response.type === "single_choice" && Object.values(p.response.choice_rationales).some((v) => v.includes("clouds drifted"))))!;
    const p = q.parts.find((x) => x.response.type === "single_choice" && Object.values(x.response.choice_rationales).some((v) => v.includes("clouds drifted")))!;
    const r = p.response as Extract<typeof p.response, { type: "single_choice" }>;
    const bad = Object.keys(r.choice_rationales).find((k) => r.choice_rationales[k]!.includes("clouds drifted"))!;
    const s = applyCheck(q, { ...emptyQState(), answers: { [p.position]: bad } }, q.feedback_timing === "after_group" ? null : p.position);
    const why = teachText(englishTutorSource(q, s).whyNot);
    expect(why).toContain(`You picked ${bad}`);
    expect(why).not.toContain("drifted");
  });

  it("uses the picked option's rationale, and keeps the pick after a second go clears it", () => {
    const q = ALL.find((x) => x.feedback_timing === "after_item" && x.parts[0]!.response.type === "single_choice")!;
    const p = q.parts[0]!, r = p.response as Extract<typeof p.response, { type: "single_choice" }>;
    const bad = r.options.find((o) => o.key !== r.correct_key && !revealsAnswer(r.choice_rationales[o.key] ?? "", answerTexts(p)))!.key;
    const s = applyRetryCheck(q, { ...emptyQState(), answers: { [p.position]: bad } }, p.position);
    expect(s.answers[p.position]).toBeUndefined();
    const why = teachText(englishTutorSource(q, s).whyNot);
    expect(why).toContain(`You picked ${bad}`);
    expect(why).toContain(r.choice_rationales[bad]!.split(".")[0]!);
  });

  it("labels gaps and says why a typed word doesn't fit", () => {
    const q = Q("eo-l1-001");
    const src = englishTutorSource(q, applyCheck(q, { ...emptyQState(), answers: { 1: "the" } }, null));
    expect(teachText(src.whyNot)).toContain("“the”");
    expect(src.partWord).toBe("gap");
    expect(src.hints[0]!.label).toBe("Gap 1");
  });
});

describe("maths adapters", () => {
  const q: Question = practiceFor(lessonAt(1, 0)!).find((x) => x.parts.some((p) => (p.solution ?? []).some((s) => s.mark_type)))!;
  it("keeps the marks and the mark scheme", () => {
    const src = mathsTutorSource(q, { wrong: 0, clues: 0, done: false, quick: false, pace: 90 });
    expect(src.marks).toBe(q.marks);
    expect(src.markScheme.length).toBeGreaterThan(0);
    expect(src.explain).toEqual([]);
    expect(src.tried).toBe(false);
    const done = mathsTutorSource(q, { wrong: 0, clues: 0, done: true, quick: false, pace: 90 });
    expect(done.tried).toBe(true);
    expect(done.explain.some((l) => l.mark)).toBe(true);
    expect(mathsTutorSource(q, { wrong: 2, clues: 0, done: false, quick: true, pace: 90 })).toMatchObject({ tried: true, quick: true, pace: 90 });
  });
  it("a clue alone does not open Explain (T3-07)", () => {
    const src = mathsTutorSource(q, { wrong: 0, clues: 2, done: false, quick: false, pace: 90 });
    expect(src.tried).toBe(false);
    expect(src.explain).toEqual([]);
  });
  it("a quick guess alone does not open Explain; a real wrong answer does", () => {
    expect(mathsTutorSource(q, { wrong: 1, clues: 0, done: false, quick: true, pace: 90, parts: q.parts.map(() => ({ wrong: 1, guess: true, done: false })) }).tried).toBe(false);
    expect(mathsTutorSource(q, { wrong: 1, clues: 0, done: false, quick: true, pace: 90 }).tried).toBe(false);
    expect(mathsTutorSource(q, { wrong: 1, clues: 0, done: false, quick: false, pace: 90 }).tried).toBe(true);
  });
  it("Explain shows only the parts already tried", () => {
    const multi = Object.values(mathsBank.questions).find((x) => x.parts.length >= 2 && x.parts.every((p) => (p.solution ?? []).length > 0))!;
    const parts = multi.parts.map((_, k) => ({ wrong: k === 0 ? 1 : 0, done: false }));
    const src = mathsTutorSource(multi, { wrong: 1, clues: 0, done: false, quick: false, pace: 90, parts });
    expect(src.tried).toBe(true);
    expect(src.explain.length).toBe(multi.parts[0]!.solution!.length);
    expect(src.explain.map((l) => l.text)).toEqual(multi.parts[0]!.solution!.map((x) => x.content));
  });
  it("a lesson check has no Explain until a try", () => {
    const s: Extract<LessonSection, { type: "active_recall" }> = { stable_key: "x", type: "active_recall", title: "Check", prompt: [], response: { type: "numeric", comparison_mode: "exact" }, feedback: [{ type: "text", text: "Because." }] };
    expect(recallTutorSource(s, { tries: 0, ok: false }).explain).toEqual([]);
    expect(recallTutorSource(s, { tries: 1, ok: false })).toMatchObject({ tried: true, wrong: 1, marks: null });
  });
});

describe("celebrations switch (G30)", () => {
  it("is off when switched off or when motion is reduced", () => {
    expect(celebrationsOn(true, false)).toBe(true);
    expect(celebrationsOn(false, false)).toBe(false);
    expect(celebrationsOn(true, true)).toBe(false);
  });
});
