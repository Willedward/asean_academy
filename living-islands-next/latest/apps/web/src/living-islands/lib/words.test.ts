import { describe, expect, it } from "vitest";

import {
  KNOWN_STEP, WORD_STEPS, applyOutcome, chestCounts, stepWords, wordStatus, chestSegments, chestStore, missWords, dueLabel, groupWords, matchWord, parseVocabPrompt, pickReview, reviewMinutes, reviewSummary, sampleChest, splitAtWord, wordGroup, wordOutcome, wordOutcomeRated, ratingPreview,
} from "./words";
import { LADDER_DAYS, LADDER_STEPS } from "../screens/review/spaced-ladder";

describe("word ladder", () => {
  it("uses the Try again ladder: 5 steps, 1, 3, 7, 16 and 35 days (T3-13)", () => {
    expect(WORD_STEPS).toBe(LADDER_STEPS);
    expect(KNOWN_STEP).toBe(LADDER_STEPS + 1);
    const days: number[] = [];
    let st = 0;
    for (let k = 0; k < LADDER_STEPS; k++) { const o = wordOutcome(st, true); expect(o).toMatchObject({ st: k + 1, kind: "up" }); days.push(o.days); st = o.st; }
    expect(days).toEqual([...LADDER_DAYS]);
    expect(wordOutcome(st, true)).toMatchObject({ st: KNOWN_STEP, days: 0, kind: "known", txt: "Learned!" });
    expect(wordOutcome(0, true).txt).toBe("Back tomorrow");
    expect(wordOutcome(2, true).txt).toBe("Back in 7 days");
  });
  it("wrong: back to step 1, back tomorrow", () => {
    for (const st of [0, 1, 3, 5]) expect(wordOutcome(st, false)).toMatchObject({ st: 1, days: 1, kind: "again" });
  });
  it("names a word's place without jargon", () => {
    expect([stepWords(0), stepWords(2), stepWords(KNOWN_STEP)]).toEqual(["New word", "Step 2 of 5", "Learned"]);
    expect(wordStatus({ st: 2, due: -2 })).toBe("Waiting 2 extra days, no problem. Step 2 of 5.");
    expect(wordStatus({ st: 0, due: 0 })).toBe("Ready to review today. New word.");
    expect(wordStatus({ st: 3, due: 4 })).toBe("Back in 4 days. Step 3 of 5.");
    expect(wordStatus({ st: KNOWN_STEP, due: 0 })).toMatch(/^Learned/);
  });
  it("moves a word between the lists", () => {
    const w = { word: "scarce", st: 5, due: -1 };
    expect(wordGroup(w)).toBe("due");
    expect(wordGroup(applyOutcome(w, wordOutcome(w.st, false)))).toBe("coming");
    expect(wordGroup(applyOutcome(w, wordOutcome(w.st, true)))).toBe("known");
    expect(applyOutcome({ word: "x", st: 0, due: 0 }, wordOutcome(0, true))).toEqual({ word: "x", st: 1, due: 1 });
  });
  it("sums up a review", () => {
    expect(reviewSummary([wordOutcome(5, true), wordOutcome(0, true), wordOutcome(1, false)])).toBe("1 now learned, 1 moved up, 1 back tomorrow");
  });
  it("labels and minutes", () => {
    expect([dueLabel(-2), dueLabel(-1), dueLabel(0), dueLabel(1), dueLabel(9)]).toEqual(["Waiting 2 extra days", "Waiting 1 extra day", "Today", "Tomorrow", "In 9 days"]);
    expect(reviewMinutes(8)).toBe(6);
  });
});

describe("lists", () => {
  const ws = [
    { word: "b", st: 0, due: 0 }, { word: "a", st: 1, due: -3 }, { word: "c", st: 0, due: 4 }, { word: "d", st: KNOWN_STEP, due: 0 }, { word: "e", st: 2, due: 1 },
  ];
  it("groups: most overdue first, soonest first, A to Z", () => {
    const g = groupWords(ws);
    expect(g.due.map((w) => w.word)).toEqual(["a", "b"]);
    expect(g.coming.map((w) => w.word)).toEqual(["e", "c"]);
    expect(g.known.map((w) => w.word)).toEqual(["d"]);
  });
  it("a review takes at most n due words", () => {
    expect(pickReview(ws, 1).map((w) => w.word)).toEqual(["a"]);
  });
  it("search matches the word or its meaning", () => {
    expect(matchWord({ word: "scarce", meaning: "limited and insufficient" }, "SCA")).toBe(true);
    expect(matchWord({ word: "scarce", meaning: "limited and insufficient" }, "limited")).toBe(true);
    expect(matchWord({ word: "scarce", meaning: "limited and insufficient" }, "zzz")).toBe(false);
  });
});

describe("words from William's course", () => {
  it("reads the word and sentence from a prompt", () => {
    expect(parseVocabPrompt("Rafi gave a wistful smile. What does “wistful” most nearly mean?")).toEqual({ word: "wistful", sentence: "Rafi gave a wistful smile." });
    expect(parseVocabPrompt("Fresh water was scarce. What does scarce mean?")).toEqual({ word: "scarce", sentence: "Fresh water was scarce." });
    expect(parseVocabPrompt("Choose the best word.")).toBeNull();
    expect(splitAtWord("Old machines became obsolete when", "obsolete")).toEqual(["Old machines became ", "obsolete", " when"]);
  });
  const chest = sampleChest();
  it("builds the sample chest from E1, each word once, no protected questions", () => {
    const words = chest.map((w) => w.word);
    expect(new Set(words).size).toBe(words.length);
    expect(words).toEqual(expect.arrayContaining(["treacherous", "meticulous", "coherent", "scarce", "viable", "systematic"]));
    expect(words).not.toContain("ambiguous"); // checkpoint form A
    expect(words).not.toContain("hindered"); // protected reserve
    for (const w of chest) {
      expect(w.options.some((o) => o.key === w.correctKey && o.text === w.meaning)).toBe(true);
      expect(splitAtWord(w.sentence, w.word)).not.toBeNull();
    }
  });
  it("knows where each word came from", () => {
    const by = (x: string) => chest.find((w) => w.word === x);
    expect(by("treacherous")).toMatchObject({ from: "E1.1 Meaning from local context", lesson: 1 });
    expect(by("scarce")).toMatchObject({ from: "E1.6 Unknown-word protocol", lesson: 6 });
    expect(by("viable")?.lesson).toBe(6);
    expect(by("sporadic")).toMatchObject({ from: "E1 extra practice" });
  });
  it("the sample has 8 words due today", () => {
    expect(pickReview(chest).length).toBe(8);
    expect(groupWords(chest).due.length).toBe(8);
  });
});

describe("Again / Hard / Good / Easy (3 Nov 2026)", () => {
  it("hard keeps the step and comes back within 3 days; good is the ladder; easy skips a step", () => {
    expect(wordOutcomeRated(0, "hard")).toMatchObject({ st: 1, days: 1, kind: "hard" });
    expect(wordOutcomeRated(2, "hard")).toMatchObject({ st: 2, days: 3, kind: "hard" });
    expect(wordOutcomeRated(5, "hard")).toMatchObject({ st: 5, days: 3, kind: "hard" });
    expect(wordOutcomeRated(0, "good")).toEqual(wordOutcome(0, true));
    expect(wordOutcomeRated(0, "easy")).toMatchObject({ st: 2, days: 3, kind: "up" });
    expect(wordOutcomeRated(3, "easy")).toMatchObject({ st: 5, days: 35, kind: "up" });
    expect(wordOutcomeRated(4, "easy")).toMatchObject({ st: KNOWN_STEP, kind: "known" });
    expect(ratingPreview(0)).toEqual({ hard: "1 day", good: "1 day", easy: "3 days" });
    expect(ratingPreview(2)).toEqual({ hard: "3 days", good: "1 week", easy: "16 days" });
    expect(ratingPreview(4)).toEqual({ hard: "3 days", good: "5 weeks", easy: "Learned" });
    expect(reviewSummary([wordOutcomeRated(0, "hard")])).toBe("1 back soon");
  });
});

describe("word-chest links", () => {
  it("finds chest words, with simple endings (resiliently), whole words only (not via in viable)", () => {
    const s = chestSegments("The resilient plants were scarce, but resiliently grown seeds viable.", ["resilient", "scarce", "viable", "via"]);
    expect(s.filter((x) => x.word).map((x) => x.text)).toEqual(["resilient", "scarce", "resiliently", "viable"]);
    expect(s.map((x) => x.text).join("")).toBe("The resilient plants were scarce, but resiliently grown seeds viable.");
  });
  it("leaves text alone when the chest is empty", () => {
    expect(chestSegments("Hello", [])).toEqual([{ text: "Hello" }]);
  });
});

describe("the session chest (QA T2-06, T2-22)", () => {
  it("keeps a review's results until it is reset", () => {
    chestStore.reset();
    const first = chestStore.get(), due = chestCounts(first).due;
    expect(due).toBeGreaterThan(0);
    const w = pickReview(first)[0]!;
    chestStore.set(first.map((x) => (x.word === w.word ? applyOutcome(x, wordOutcome(x.st, true)) : x)));
    expect(chestCounts(chestStore.get()).due).toBe(due - 1);
    chestStore.reset();
    expect(chestCounts(chestStore.get()).due).toBe(due);
  });
  it("a word missed in a lesson or practice goes back down the ladder", () => {
    const ws = sampleChest(), known = ws.find((w) => w.st >= KNOWN_STEP)!, due = ws.find((w) => w.st > 0 && w.due <= 0)!;
    const out = missWords(ws, [{ key: known.questionKey, parts: known.part === 0 ? [false] : [...Array(known.part).fill(true), false] }, { key: due.questionKey, parts: Array(due.part + 1).fill(false) }]);
    const k = out.find((w) => w.word === known.word)!, d = out.find((w) => w.word === due.word)!;
    expect(wordGroup(k)).toBe("coming");
    expect(k).toMatchObject({ st: 1, due: 1 });
    expect(d).toMatchObject({ st: 1, due: due.due });
    expect(missWords(ws, [{ key: known.questionKey, parts: [true, true, true] }])).toBe(ws);
  });
});
