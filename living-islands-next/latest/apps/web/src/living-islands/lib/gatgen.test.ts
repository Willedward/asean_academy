import { describe, expect, it } from "vitest";

import { describe as describe2 } from "./gat-describe";
import { GAT_FAMILIES, MODES, check, make, mock, mockPaceOf, type Cell, type Question } from "./gatgen";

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
    expect(GAT_FAMILIES).toHaveLength(30);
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

  it("4 choices (A to D, 4 Dec 2026): every type, colour too, and the right letter is spread evenly", () => {
    const letters: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    let n = 0;
    for (const f of GAT_FAMILIES) for (const kind of f.kinds) for (let s = 1; s <= 60; s++) {
      const q = make(kind, s * 97 + 1, { options: 4, colour: /rule$|^series/.test(kind) && s % 5 === 0 });
      assertGood(q, `${kind} 4 choices ${s}`);
      expect(q!.options).toHaveLength(4);
      letters[q!.answer]!++; n++;
    }
    for (const l of "ABCD") expect(letters[l]! / n, l).toBeGreaterThan(0.2);
  });

  it("turning parts and taking turns (v6): the two parts never sit on top of each other, and the words never give the letter away", () => {
    for (const kind of ["turn", "swap", "turnswap"] as const) for (let s = 1; s <= 80; s++) {
      const q = make(kind, s * 53 + 2, { options: 4 })!;
      for (const c of [...q.cells!.flat(), ...q.options]) expect(c.parts!.p1, `${kind} ${s}`).not.toBe(c.parts!.p2);
      q.hints.forEach((h) => expect(h).not.toMatch(/choice [A-D]/));
      expect(q.solution.at(-1)).toContain(`choice ${q.answer}`);
    }
    // the same three pictures in every row
    const p = make("pics1", 42, { options: 4 })!;
    expect(p.cells!.map((row) => row.map((c) => c.shape).sort().join())).toEqual(Array(3).fill(p.cells![0]!.map((c) => c.shape).sort().join()));
  });

  it("4 choices: nobody can guess the answer without solving (all types in the mock)", () => {
    /* three tricks a student can use with no rule at all: pick a picture that is not in the grid yet, pick one that is, or
     * pick the choice that has the most in common with the others. Chance is 25%. Line puzzles leak a little more by nature. */
    const N = 300, key = (c: Cell) => sig(c.fig ? { ...c.fig, p: 0 } : c);
    const feats = (c: Cell) => (c.segs !== undefined ? Array.from({ length: 12 }, (_, i) => `${i}:${(c.segs! >> i) & 1}`) : Object.entries(c.fig ? { ...c.fig, p: 0 } : c.parts ?? c).map(([k, v]) => k + sig(v)));
    for (const kind of ["turn", "swap", "turnswap", "nested", "slices", "corners", "bothways", "dotsum", "twoblank", "pics2", "2rule", "3rule", "inout", "motion"] as const) {
      let fresh = 0, seen = 0, most = 0;
      for (let s = 1; s <= N; s++) {
        const q = make(kind, s * 7919 + 13, { options: 4 })!, [gr, gc] = q.gap ?? [2, 2];
        const grid = new Set(q.cells!.flatMap((row, i) => row.filter((_, j) => i !== gr || j !== gc)).map(key));
        const hit = (pick: number[]) => { const p = pick.length ? pick : [0, 1, 2, 3]; return p.includes(q.answerIndex) ? 1 / p.length : 0; };
        const all = [0, 1, 2, 3], f = q.options.map(feats), score = all.map((i) => all.reduce((t, j) => t + (i === j ? 0 : f[i]!.filter((x) => f[j]!.includes(x)).length), 0));
        fresh += hit(all.filter((i) => !grid.has(key(q.options[i]!)))); seen += hit(all.filter((i) => grid.has(key(q.options[i]!)))); most += hit(all.filter((i) => score[i] === Math.max(...score)));
      }
      expect(fresh / N, `${kind}: pick the new picture`).toBeLessThan(0.47);
      expect(seen / N, `${kind}: pick a picture you saw`).toBeLessThan(0.36);
      expect(most / N, `${kind}: pick the one most like the others`).toBeLessThan(0.33);
    }
  });

  it("the new grid types (v6): the words match the picture, and a copied picture is only called a trap when the answer is new", () => {
    for (const kind of ["slices", "nested", "inout", "corners", "bothways", "dotsum", "twoblank"] as const) for (let s = 1; s <= 80; s++) {
      const q = make(kind, s * 41 + 9, { options: 4 })!, [gr, gc] = q.gap ?? [2, 2];
      const grid = q.cells!.flatMap((row, i) => row.filter((_, j) => i !== gr || j !== gc)).map(sig);
      expect(q.cells, kind).toHaveLength(3);
      expect(q.solution.join(" "), `${kind} ${s}`).not.toMatch(/there are 1 |undefined|NaN/);
      q.hints.forEach((h) => expect(h, `${kind} ${s}`).not.toMatch(/choice [A-D]|undefined/));
      if (grid.includes(sig(q.answerCell))) q.feedback.forEach((f) => expect(f, `${kind} ${s}`).not.toMatch(/copies/));
      expect(new Set(q.options.map((o) => describe2(o))).size, `${kind} ${s}: every choice is described differently`).toBe(4);
    }
  });

  it("builds the classic mock: 48 questions in parts A to D", () => {
    const m = mock(77, "classic");
    expect(m.length).toBe(48);
    expect([...new Set(m.map((q) => q.block))].join("")).toBe("ABCD");
    expect(m.every((q) => q.options.length === 4)).toBe(true);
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
    // 4 choices everywhere, and nearly all 3x3 grids (a recent winner, 4 Dec 2026)
    expect(m.every((q) => q.options.length === 4)).toBe(true);
    expect(m.filter((q) => q.cells?.length === 3).length).toBeGreaterThanOrEqual(88);
    expect(mock(123, "2024", { options: 6 }).every((q) => q.options.length === 6)).toBe(true);
  });
});
