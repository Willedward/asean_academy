import { describe as group, expect, it } from "vitest";

import { describe, describePuzzle } from "./gat-describe";
import { GAT_FAMILIES, make } from "./gatgen";

group("GAT text alternatives (audit A-06)", () => {
  it("names single pictures in plain words", () => {
    expect(describe({ shape: 4, size: 2, fill: 1, count: 2, rot: 0 })).toBe("two large grey hexagons");
    expect(describe({ shape: -1, size: 1, fill: 2, count: 1, rot: 3 })).toBe("one medium black arrow pointing down and to the right");
    expect(describe({ num: 17 })).toBe("17");
    expect(describe({ segs: (1 << 0) | (1 << 2) | (1 << 8) })).toBe("lines going up and down, plus the top side of the frame");
    expect(describe({ segs: 0 })).toBe("just the centre dot");
    expect(describe({ dot: 0, dfill: 2 })).toBe("a black square in the top left of the frame");
    expect(describe({ v: 1, h: 2 })).toBe("thick lines bulge out, thin lines stay straight");
    expect(describe({ ins: 2 })).toBe("an instruction, a mirror line");
  });

  it("describes every choice and puzzle the generator makes, without em dashes", () => {
    for (const f of GAT_FAMILIES) for (const kind of f.kinds) for (let s = 1; s <= 5; s++) {
      const q = make(kind, s);
      if (!q) continue;
      for (const o of q.options) {
        const d = describe(o, q.colour);
        expect(d, `${kind} ${s}`).not.toBe("a picture");
        expect(d).not.toMatch(/undefined|\u2014/);
      }
      const p = describePuzzle(q);
      if (q.type === "odd") { expect(p).toBeNull(); continue; }
      expect(p, `${kind} ${s}`).toMatch(/gap|missing/);
      expect(p).not.toMatch(/undefined|\u2014/);
      if (q.type !== "texture") expect(describePuzzle(q, true)).toMatch(/filled with/);
    }
  });
});
