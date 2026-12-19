import { describe, expect, it } from "vitest";
import { applyWritingCheck, checkWriting, emptyWriting, sentenceCount, wordCount, writingDone, type WritingTask } from "./writing-check";

const task: WritingTask = {
  key: "t", prompt: "Finish the sentence.", min_words: 8, min_sentences: 1,
  needs: [{ label: "because", any: ["because", "so"], message: "Use because or so." }],
  watch: [{ pattern: "\\bhe go\\b", message: "He goes." }],
  checklist: ["One", "Two"], models: ["A model."],
};

describe("writing check", () => {
  it("counts words and sentences", () => {
    expect(wordCount("The list helped us, because we didn't forget.")).toBe(8);
    expect(sentenceCount("We sold cakes. It rained! OK.")).toBe(2);
  });
  it("asks for more words and for the needed word", () => {
    const issues = checkWriting(task, "The list helped.");
    expect(issues.map((i) => i.kind)).toEqual(["length", "need"]);
  });
  it("passes good writing at once", () => {
    const s = applyWritingCheck(task, { ...emptyWriting(task), text: "The list helped us because nobody forgot a job on the day." });
    expect(s.issues).toEqual([]);
    expect(s.passed).toBe(true);
    expect(writingDone(task, s)).toBe(false);
    expect(writingDone(task, { ...s, ticks: [0, 1] })).toBe(true);
  });
  it("notes a slip once, then lets the student go on", () => {
    const text = "My brother said he go to the market because we needed eggs.";
    const one = applyWritingCheck(task, { ...emptyWriting(task), text });
    expect(one.passed).toBe(false);
    expect(one.issues[0]?.kind).toBe("watch");
    expect(applyWritingCheck(task, one).passed).toBe(true);
  });
  it("never lets a too-short answer through", () => {
    let s = { ...emptyWriting(task), text: "because." };
    for (let i = 0; i < 4; i++) s = applyWritingCheck(task, s);
    expect(s.passed).toBe(false);
  });
  it("finds a small i and a missing full stop", () => {
    const kinds = checkWriting(task, "Yesterday i was late so the bus left without me").map((i) => i.message);
    expect(kinds.some((m) => m.includes("“I”"))).toBe(true);
    expect(kinds.some((m) => m.includes("full stop"))).toBe(true);
  });
});
