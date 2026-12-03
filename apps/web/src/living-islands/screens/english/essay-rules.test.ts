import { describe, expect, it } from "vitest";

import { checkpointPrompts, CHECKLISTS, CRITERIA, MODULE_PROMPTS, PROMPTS, SAMPLE_MODEL, SAMPLE_STUDENT } from "./essay-content";
import {
  canSubmit, CRITERION_ORDER, essayTarget, EMPTY_OUTLINE, groupByCriterion, lengthCheck, markTotal, outlineGaps, paragraphOf, segmentParagraph,
  startView, toParagraphs, wordCount, type EssayComment,
} from "./essay-rules";

describe("wordCount", () => {
  it("counts words, contractions and hyphens as one, numbers too", () => {
    expect(wordCount("")).toBe(0);
    expect(wordCount("   \n ")).toBe(0);
    expect(wordCount("I don't know.")).toBe(3);
    expect(wordCount("A well-known, five-minute plan!")).toBe(4);
    expect(wordCount("We sold 40 cups in 2026.")).toBe(6);
    expect(wordCount("It's  done -- really ... ok")).toBe(4);
    expect(wordCount("school’s day")).toBe(2);
  });
});

describe("essay length by track (B5 a)", () => {
  it("Sec 1 entry about 200, Sec 3 entry 250 to 350", () => {
    expect(essayTarget("sec1")).toEqual({ min: 150, max: 250, about: 200 });
    expect(essayTarget("sec3")).toEqual({ min: 250, max: 350, about: 300 });
    expect(lengthCheck(260, essayTarget("sec1")).state).toBe("long");
    expect(lengthCheck(260, essayTarget("sec1")).note).toContain("about 200");
  });
});

describe("lengthCheck", () => {
  it("bands against 250 to 350", () => {
    expect(lengthCheck(0).state).toBe("empty");
    expect(lengthCheck(100).state).toBe("short");
    expect(lengthCheck(240)).toEqual({ state: "nearly", note: "Nearly there. 10 more to reach 250." });
    expect(lengthCheck(250).state).toBe("ok");
    expect(lengthCheck(350).state).toBe("ok");
    expect(lengthCheck(351).state).toBe("long");
  });
});

describe("startView", () => {
  it("routes each starting point", () => {
    expect(startView("none")).toBe("helper");
    expect(startView("plan")).toBe("outline");
    expect(startView("started")).toBe("editor");
    expect(startView("finished")).toBe("submit");
  });
});

describe("segmentParagraph", () => {
  const p = "The cat sat on the mat. It was warm.";
  it("highlights quotes in order and keeps every character", () => {
    const s = segmentParagraph(p, [{ id: "b", quote: "It was warm" }, { id: "a", quote: "cat sat" }]);
    expect(s.map((x) => x.text).join("")).toBe(p);
    expect(s.filter((x) => x.commentId).map((x) => x.commentId)).toEqual(["a", "b"]);
  });
  it("skips missing and overlapping quotes", () => {
    const s = segmentParagraph(p, [{ id: "a", quote: "sat on the" }, { id: "b", quote: "on the mat" }, { id: "c", quote: "dog" }]);
    expect(s.filter((x) => x.commentId).map((x) => x.commentId)).toEqual(["a"]);
    expect(s.map((x) => x.text).join("")).toBe(p);
  });
  it("returns the whole paragraph when nothing matches", () => {
    expect(segmentParagraph(p, [])).toEqual([{ text: p }]);
    expect(segmentParagraph("", [])).toEqual([{ text: "" }]);
  });
  it("handles a quote at the very start and end", () => {
    const s = segmentParagraph(p, [{ id: "a", quote: "The" }, { id: "b", quote: "warm." }]);
    expect(s[0]).toEqual({ text: "The", commentId: "a" });
    expect(s[s.length - 1]).toEqual({ text: "warm.", commentId: "b" });
  });
});

describe("groupByCriterion", () => {
  const paras = ["Alpha beta gamma.", "Delta epsilon."];
  const c = (id: string, criterion: EssayComment["criterion"], kind: EssayComment["kind"], quote: string): EssayComment => ({ id, criterion, kind, quote, note: "" });
  it("keeps rubric order, strengths first, then essay order", () => {
    const g = groupByCriterion([c("1", "grammar", "fix", "epsilon"), c("2", "task", "fix", "gamma"), c("3", "task", "fix", "Alpha"), c("4", "task", "good", "Delta")], paras);
    expect(g.map((x) => x.criterion)).toEqual(CRITERION_ORDER);
    expect(g[0]!.comments.map((x) => x.id)).toEqual(["4", "3", "2"]);
    expect(g[3]!.comments.map((x) => x.id)).toEqual(["1"]);
    expect(g[1]!.comments).toEqual([]);
  });
  it("paragraphOf finds the paragraph or -1", () => {
    expect(paragraphOf(paras, "Delta")).toBe(1);
    expect(paragraphOf(paras, "zeta")).toBe(-1);
    expect(paragraphOf(paras, "")).toBe(-1);
  });
});

describe("markTotal", () => {
  it("adds five bands out of 20", () => {
    expect(markTotal({ task: 3, organisation: 2, vocabulary: 2, grammar: 2, mechanics: 3 })).toEqual({ total: 12, max: 20 });
  });
  it("refuses a missing or bad band", () => {
    expect(() => markTotal({ task: 3 })).toThrow();
    expect(() => markTotal({ task: 5, organisation: 2, vocabulary: 2, grammar: 2, mechanics: 3 })).toThrow();
  });
});

describe("small helpers", () => {
  it("splits paragraphs and checks the outline and hand-in", () => {
    expect(toParagraphs("One.\n\n Two. \nThree.\n")).toEqual(["One.", "Two.", "Three."]);
    expect(outlineGaps(EMPTY_OUTLINE)).toEqual(["focus", "body1", "body2"]);
    expect(outlineGaps({ ...EMPTY_OUTLINE, focus: "x", body1: "y", body2: "z" })).toEqual([]);
    expect(canSubmit(0, false)).toBe(false);
    expect(canSubmit(0, true)).toBe(true);
    expect(canSubmit(25, false)).toBe(true);
  });
});

describe("essay content", () => {
  const all = (e: { paragraphs: string[]; comments: EssayComment[] }) => e.comments.forEach((c) => expect(paragraphOf(e.paragraphs, c.quote), c.id).toBeGreaterThanOrEqual(0));
  it("every comment's quote is in its essay, once placed with no overlaps", () => {
    for (const e of [SAMPLE_STUDENT, SAMPLE_MODEL]) {
      all(e);
      const placed = e.paragraphs.flatMap((p) => segmentParagraph(p, e.comments).filter((s) => s.commentId)).length;
      expect(placed).toBe(e.comments.length);
    }
  });
  it("every criterion has a comment, and the sample is marked on all five", () => {
    for (const e of [SAMPLE_STUDENT, SAMPLE_MODEL]) expect(new Set(e.comments.map((c) => c.criterion)).size).toBe(5);
    expect(markTotal(SAMPLE_STUDENT.marks).total).toBe(12);
    expect(Object.keys(CRITERIA)).toEqual(CRITERION_ORDER);
  });
  it("the model essay is 250 to 300 words; prompts and checklists line up", () => {
    const n = wordCount(SAMPLE_MODEL.paragraphs.join("\n"));
    expect(n).toBeGreaterThanOrEqual(250);
    expect(n).toBeLessThanOrEqual(300);
    for (const [k, v] of Object.entries(MODULE_PROMPTS)) { expect(k).toMatch(/^E[6-9]$/); v.forEach((p) => { expect(PROMPTS[p]).toBeDefined(); expect(CHECKLISTS[p]?.length).toBeGreaterThan(3); }); }
  });
  it("has no em dashes anywhere", () => {
    const text = JSON.stringify([PROMPTS, CHECKLISTS, CRITERIA, SAMPLE_MODEL, SAMPLE_STUDENT]);
    expect(text.includes(String.fromCharCode(0x2014))).toBe(false);
  });
});

describe("essay checkpoint prompts (QA T2-21)", () => {
  it("are never practice prompts while other prompts exist", () => {
    const practice = new Set(Object.values(MODULE_PROMPTS).flat());
    const cp = checkpointPrompts();
    expect(cp).toHaveLength(2);
    cp.forEach((p) => expect(practice.has(p.key)).toBe(false));
  });
});
