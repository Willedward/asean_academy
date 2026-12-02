import { describe, expect, it } from "vitest";

import { GAT_FAMILIES, MODES, check, make, mock, mockPaceOf, type Question } from "./gatgen";

const sig = (o: unknown) => JSON.stringify(o);
const assertGood = (q: Question | null, label: string) => {
  expect(q, label).not.toBeNull();
  if (!q) return;
  // the right answer is among the choices, the choices are distinct
  expect(q.options.map(sig), label).toContain(sig(q.answerCell));
  expect(sig(q.options[q.answerIndex]), label).toBe(sig(q.answerCell));
  expect(new Set(q.options.map(sig)).size, label).toBe(q.options.length);
  expect(q.feedback).toHaveLength(q.options.length);
  expect(check(q), label).toEqual([]);
};

describe("GAT generator", () => {
  it("makes good puzzles for every rule family (60 seeds each)", () => {
    expect(GAT_FAMILIES).toHaveLength(19);
    for (const f of GAT_FAMILIES) for (const kind of f.kinds) for (let s = 1; s <= 60; s++) {
      const q = make(kind, s * 7919 + 13);
      assertGood(q, `${f.id} ${kind} seed ${s}`);
    }
  });

  it("also works in colour mode and with 8 choices", () => {
    for (const kind of ["1rule", "2rule", "3rule"] as const) for (let s = 1; s <= 30; s++) {
      assertGood(make(kind, s * 31 + 5, { colour: true }), `${kind} colour ${s}`);
      const q8 = make(kind === "1rule" ? "2rule" : kind, s * 31 + 5, { options: 8 });
      if (q8) { assertGood(q8, `${kind} 8 options ${s}`); expect(q8.options).toHaveLength(8); }
    }
  });

  it("is reproducible: the same seed gives the same puzzle as the prototype", () => {
    expect(sig(make("2rule", 9100))).toBe(sig(make("2rule", 9100)));
    // fingerprints taken from the prototype's gatgen_v3.js
    const two = make("2rule", 42)!, cancel = make("cancel", 42)!, pic = make("picture", 42)!;
    expect([two.answer, two.difficulty, sig(two.answerCell)]).toEqual(["F", 3.5, '{"shape":1,"size":2,"fill":1,"count":1,"rot":0}']);
    expect([cancel.answer, cancel.answerCell.segs]).toEqual(["A", 3660]);
    expect([pic.answer, pic.answerCell.v, pic.answerCell.h]).toEqual(["A", 1, 0]);
  });

  it("v4 types: 8 choices, colour, hints and a worked solution on every question", () => {
    for (const kind of ["series", "seriesmid", "odd", "number", "mirror"] as const) for (let s = 1; s <= 40; s++) {
      const q8 = make(kind, s * 211 + 3, { options: 8 });
      assertGood(q8, `${kind} 8 options ${s}`);
      expect(q8!.options).toHaveLength(8);
      if (kind !== "number") assertGood(make(kind, s * 211 + 3, { colour: true }), `${kind} colour ${s}`);
    }
    for (const f of GAT_FAMILIES) for (const kind of f.kinds) {
      const q = make(kind, 777)!;
      expect(q.hints.every((h) => h.length > 10), kind).toBe(true);
      expect(q.solution.at(-1), kind).toMatch(new RegExp(`\\b${q.answer}\\b`));
      // a hint must never name the answer letter
      q.hints.forEach((h) => expect(h, kind).not.toMatch(/choice [A-H]/));
    }
  });

  it("5 choices (A to E): every type, and a whole 2024+ mock", () => {
    for (const f of GAT_FAMILIES) for (const kind of f.kinds) for (let s = 1; s <= 25; s++) {
      const q = make(kind, s * 97 + 1, { options: 5 });
      assertGood(q, `${kind} 5 choices ${s}`);
      expect(q!.options).toHaveLength(5);
    }
    expect(mock(5, "2024", { options: 5 }).every((q) => q.options.length === 5)).toBe(true);
  });

  it("builds the classic mock: 48 questions in parts A to D, 6 choices", () => {
    const m = mock(77, "classic");
    expect(m.length).toBe(48);
    expect([...new Set(m.map((q) => q.block))].join("")).toBe("ABCD");
    expect(m.every((q) => q.options.length === 6)).toBe(true);
    m.forEach((q, i) => assertGood(q, `classic ${i}`));
  });
  it("builds full mocks: 100 questions in parts A to E, 20 a part, 60 minutes (1 Dec 2026)", () => {
    const m = mock(123, "2024");
    expect(m).toHaveLength(100);
    for (const b of "ABCDE") expect(m.filter((q) => q.block === b)).toHaveLength(20);
    expect(MODES["2024"]).toMatchObject({ questions: 100, minutes: 60 });
    expect(mockPaceOf("2024")).toBe(36);
    expect([...new Set(m.map((q) => q.block))].join("")).toBe("ABCDE");
    m.forEach((q, i) => assertGood(q, `mock ${i}`));
    // 6 choices in parts A and B; 8 in parts C to E where the type allows it
    m.forEach((q) => expect(q.options.length, `${q.block} ${q.kind}`).toBe(["C", "D", "E"].includes(q.block!) && ["1rule", "2rule", "3rule", "series", "seriesmid", "odd", "number", "mirror"].includes(q.kind) ? 8 : 6));
    expect(mock(123, "2024", { options: 6 }).every((q) => q.options.length === 6)).toBe(true);
  });
});
