import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { mockTimes } from "./gat-state";

/* audit F-015 (2 Dec 2026): the GAT route must not pull in the maths bank (3.2 MB of JSON). Walks the relative
 * imports from gat-screen.tsx (static `import ... from "./x"` and `export ... from`) and fails if any reaches
 * content/maths-bank. Same idea as content/course-summary.test.ts. */
const here = dirname(fileURLToPath(import.meta.url));

function reach(entry: string): Set<string> {
  const seen = new Set<string>();
  const todo = [entry];
  while (todo.length) {
    const f = todo.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+["'](\.[^"']+)["']/gms)) {
      if (/^\s*import\s+type\s/.test(m[0])) continue; /* type-only imports are erased */
      const base = resolve(dirname(f), m[1]!);
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((p) => existsSync(p) && !p.endsWith("/"));
      if (hit && /\.(ts|tsx)$/.test(hit)) todo.push(hit);
      else if (hit) seen.add(hit);
    }
  }
  return seen;
}

describe("GAT route imports (F-015)", () => {
  it("never reaches content/maths-bank", () => {
    const files = [...reach(resolve(here, "gat-screen.tsx"))];
    expect(files.filter((f) => /content\/maths-bank/.test(f))).toEqual([]);
    expect(files.some((f) => f.endsWith("gat-views.tsx"))).toBe(true);
  });
});

/* audit F-009: the "Time used" tile and the pacing note use one time source, capped at the mock's limit */
describe("mockTimes (F-009)", () => {
  it("adds the seconds per question when they fit in the limit", () => {
    expect(mockTimes([30, 40, undefined, 50], 4, 3600)).toEqual({ usedSecs: 120, perQ: [30, 40, 0, 50] });
  });
  it("caps the total at the limit and shrinks every question in proportion, so tile and note agree", () => {
    const t = mockTimes(Array.from({ length: 100 }, () => 40.61), 100, 3600); /* 67 min 41 s of raw time */
    expect(t.usedSecs).toBe(3600);
    expect(t.perQ.reduce((a, s) => a + s, 0)).toBeCloseTo(3600, 6);
    expect(t.perQ[0]).toBeCloseTo(36, 6);
  });
});
