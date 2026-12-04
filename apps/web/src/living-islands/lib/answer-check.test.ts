import { describe, expect, it } from "vitest";

import { sampleCourse } from "../content/sample-course";
import { checkAnswer, sampleAnswer } from "./answer-check";

describe("answer checking", () => {
  it("accepts every real answer in the course (questions and check-yourself)", () => {
    const bad: string[] = [];
    Object.values(sampleCourse.questions).forEach((q) => q.parts.forEach((p) => { if (!checkAnswer(p.response, sampleAnswer(p.response))) bad.push(`${q.key} ${p.response.comparison_mode}`); }));
    Object.values(sampleCourse.lessons).forEach((l) => l.sections.forEach((s) => { /* the preview snapshot always has the answer; a recall without one would be an API lesson */ if (s.type === "active_recall" && (!s.response || !checkAnswer(s.response, sampleAnswer(s.response)))) bad.push(`${l.key} recall`); }));
    expect(bad).toEqual([]);
  });
  it("rejects wrong answers and accepts other ways of writing the right one", () => {
    const pf = { type: "algebraic_expression", comparison_mode: "prime_factorisation", canonical_expression: "360" };
    expect(checkAnswer(pf, "2^3 × 3^2 × 5")).toBe(true);
    expect(checkAnswer(pf, "5 × 3^2 × 2^3")).toBe(true);
    expect(checkAnswer(pf, "8 × 45")).toBe(false);
    expect(checkAnswer({ type: "numeric", comparison_mode: "exact_numeric", canonical_answer: "0.5" }, "1/2")).toBe(true);
    expect(checkAnswer({ type: "algebraic_expression", comparison_mode: "symbolic_equivalence", canonical_expression: "2x+6" }, "2(x+3)")).toBe(true);
  });
  it("accepts the letter x for times in prime factorisation (T3-20), but keeps x a letter in algebra", () => {
    const pf = { type: "algebraic_expression", comparison_mode: "prime_factorisation", canonical_expression: "360" };
    for (const v of ["2^3 x 3^2 x 5", "2^3 X 3^2 X 5", "2^3x3^2x5", "2 x 2 x 2 x 3 x 3 x 5", "2³ × 3² × 5", "2³ x 3² x 5", "(2^3) x (3^2) x 5"]) expect(checkAnswer(pf, v), v).toBe(true);
    for (const v of ["2^3 x 3^2", "2^3 x 9 x 5", "x", "2^3 x"]) expect(checkAnswer(pf, v), v).toBe(false);
    expect(checkAnswer({ type: "algebraic_expression", comparison_mode: "symbolic_equivalence", canonical_expression: "3x" }, "3x")).toBe(true);
  });
});
