import { describe, expect, it } from "vitest";

import { englishQuestion, englishForm } from "../../lib/english-course";
import raw from "../../content/english-course.json";
import type { EnglishQuestion } from "../../lib/english-course";
import { ENGLISH_MOCK_SECTIONS, NEVER_POOLS, pickEnglishMock, scoreBySection } from "./english-mock-rules";

const ALL = Object.values((raw as unknown as { questions: Record<string, EnglishQuestion> }).questions);

describe("English Paper 1 mock", () => {
  const paper = pickEnglishMock(ALL);
  const qs = paper.flatMap((s) => s.questions);
  it("fills every section to its marks, about 50 in all", () => {
    paper.forEach((s, i) => expect(s.got).toBe(ENGLISH_MOCK_SECTIONS[i]!.marks));
    const total = paper.reduce((a, s) => a + s.got, 0);
    expect(total).toBeGreaterThanOrEqual(45);
    expect(total).toBeLessThanOrEqual(55);
  });
  it("only uses the right types in each section, each question once", () => {
    paper.forEach((s) => s.questions.forEach((q) => expect(s.types).toContain(q.question_type)));
    expect(new Set(qs.map((q) => q.stable_key)).size).toBe(qs.length);
  });
  it("never uses checkpoint, protected or diagnostic questions", () => {
    qs.forEach((q) => expect(NEVER_POOLS).not.toContain(q.exposure_pool));
    const forms = Object.values((raw as unknown as { forms: Record<string, { form_key: string }> }).forms).map((f) => englishForm(f.form_key)!);
    const inForms = new Set(forms.flatMap((f) => f.question_keys));
    qs.forEach((q) => expect(inForms.has(q.stable_key)).toBe(false));
  });
  it("prefers questions no lesson uses (retry_review) over lesson exit tickets", () => {
    const retry = qs.filter((q) => q.exposure_pool === "retry_review").length;
    expect(retry).toBeGreaterThanOrEqual(qs.length / 2);
  });
  it("reading has two passages", () => {
    const reading = paper.find((s) => s.key === "reading")!;
    expect(reading.questions.length).toBe(2);
    expect(new Set(reading.questions.map((q) => q.passage_ref?.stable_key)).size).toBe(2);
  });
  it("adds scores per section", () => {
    const sc = scoreBySection(paper, (q) => (englishQuestion(q.stable_key) ? 1 : 0));
    expect(sc.map((s) => s.letter).join("")).toBe("ABCDE");
    expect(sc[0]!.right).toBe(paper[0]!.questions.length);
  });
});
