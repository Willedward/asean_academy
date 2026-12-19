// NEW (4 Dec 2026): tests for the essay review rules.
import { describe, expect, it } from "vitest";

import { SAMPLE_STUDENT } from "./essay-content";
import { PAST_CODES, REWRITE_TASK, SAMPLE_REVIEW, WEEKLY_RUNS } from "./essay-review-content";
import { checkRewrite, decide, errorLog, nextDrills, overallRange, rangeLabel, rangeOf, releaseState, reviewProblems, runsAgree, sameness, type ReviewDraft } from "./essay-review-rules";

const good = (): ReviewDraft => ({ levels: { ...SAMPLE_REVIEW.levels }, comments: SAMPLE_REVIEW.comments.map((c) => ({ ...c })), strengths: [...SAMPLE_REVIEW.strengths], priorities: [...SAMPLE_REVIEW.priorities], revision: SAMPLE_REVIEW.revision });

describe("level ranges", () => {
  it("takes the lowest and highest run", () => {
    expect(rangeOf([3, 4, 3])).toEqual({ low: 3, high: 4 });
    expect(rangeOf([9, 0])).toEqual({ low: 1, high: 5 });
    expect(() => rangeOf([])).toThrow();
  });
  it("names a range in words", () => {
    expect(rangeLabel({ low: 3, high: 3 })).toBe("Developing");
    expect(rangeLabel({ low: 3, high: 4 })).toBe("Developing to Secure");
  });
  it("gives the sample essay Developing to Secure overall", () => {
    expect(rangeLabel(overallRange(SAMPLE_REVIEW.levels))).toBe("Developing to Secure");
  });
});

describe("error log", () => {
  it("counts codes, most frequent first, and skips unknown ones", () => {
    const log = errorLog(["SVA", "APOS", "SVA", "NOPE"]);
    expect(log.map((r) => [r.code, r.count])).toEqual([["SVA", 2], ["APOS", 1]]);
  });
  it("picks up to three drills without repeating one", () => {
    const codes = [...PAST_CODES, ...SAMPLE_REVIEW.comments.map((c) => c.code ?? "")];
    const drills = nextDrills(errorLog(codes));
    expect(drills.length).toBe(3);
    expect(new Set(drills.map((d) => d.drill.target)).size).toBe(3);
    expect(drills[0]!.code).toBe("SVA");
  });
});

describe("rewrite check", () => {
  const original = SAMPLE_STUDENT.paragraphs[SAMPLE_REVIEW.rewritePara]!;
  it("passes the model paragraph", () => {
    expect(checkRewrite(REWRITE_TASK, original, REWRITE_TASK.models[0]!).result).toBe("met");
  });
  it("says not yet when it is too short or misses an idea", () => {
    expect(checkRewrite(REWRITE_TASK, original, "A list is good.").result).toBe("notyet");
  });
  it("says partly for a near copy of the first version", () => {
    expect(sameness(original, original)).toBe(1);
    const r = checkRewrite(REWRITE_TASK, original, `That morning at the stall showed me something. ${original}`);
    expect(r.result).toBe("partly");
  });
  it("never gives more than three notes", () => {
    expect(checkRewrite(REWRITE_TASK, original, "in conclusion it was very good").notes.length).toBeLessThanOrEqual(3);
  });
});

describe("checks before feedback is shown", () => {
  it("passes the sample review", () => {
    expect(reviewProblems(SAMPLE_STUDENT.paragraphs, good())).toEqual([]);
  });
  it("every sample comment quotes the essay exactly", () => {
    const text = SAMPLE_STUDENT.paragraphs.join("\n");
    for (const c of SAMPLE_REVIEW.comments) expect(text.includes(c.quote)).toBe(true);
  });
  it("stops a quote that is not in the essay", () => {
    const d = good(); d.comments[0] = { ...d.comments[0]!, quote: "words the student never wrote" };
    expect(reviewProblems(SAMPLE_STUDENT.paragraphs, d).join(" ")).toMatch(/not in the essay/);
  });
  it("stops predictions, percentages and official scores", () => {
    for (const bad of ["You will pass the test.", "About 80% of the way.", "Your official ASEAN score is high."]) {
      const d = good(); d.revision = bad;
      expect(reviewProblems(SAMPLE_STUDENT.paragraphs, d).some((p) => p.startsWith("Contains"))).toBe(true);
    }
  });
  it("needs levels, exactly two priorities and a rewrite task", () => {
    const p = reviewProblems(SAMPLE_STUDENT.paragraphs, { levels: {}, comments: [], strengths: [""], priorities: ["one"], revision: "" });
    expect(p.join(" ")).toMatch(/5 criteria/);
    expect(p.join(" ")).toMatch(/exactly two/);
    expect(p.join(" ")).toMatch(/rewrite task/);
  });
});

describe("show, try again or hold back (no person decides)", () => {
  const run = (n: number) => ({ task: n, organisation: n, vocabulary: n, grammar: n, mechanics: n });
  it("shows only when every check passes and the runs agree", () => {
    expect(decide({ problems: [], agree: true, attempt: 1 })).toBe("show");
    expect(decide({ problems: ["x"], agree: true, attempt: 1 })).toBe("retry");
    expect(decide({ problems: [], agree: false, attempt: 2 })).toBe("withhold");
  });
  it("wants two runs or more, within one level", () => {
    expect(runsAgree([run(3)])).toBe(false);
    expect(runsAgree([run(3), run(4)])).toBe(true);
    expect(runsAgree([run(3), { ...run(3), grammar: 5 }])).toBe(false);
  });
});

describe("release state", () => {
  it("is blocked before the gate, and stops by itself on a bad week, a safety failure or no run", () => {
    expect(releaseState(false, WEEKLY_RUNS[0]!)).toBe("blocked");
    expect(releaseState(true, WEEKLY_RUNS[1]!)).toBe("released");
    expect(releaseState(true, WEEKLY_RUNS[3]!)).toBe("suspended");
    expect(releaseState(true, { withinOne: 16, total: 16, safetyFailures: 1 })).toBe("suspended");
    expect(releaseState(true, null)).toBe("suspended");
  });
});
