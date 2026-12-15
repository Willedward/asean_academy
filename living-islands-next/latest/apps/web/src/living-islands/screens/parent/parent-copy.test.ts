import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/* audit F-048 (2 Dec 2026), owner rule of 8 Nov 2026: parent-facing copy says "early version" / "versi awal", never
 * "beta". Reads the parent report's source and checks its strings (the "@/beta-kit" import path is not copy). */
const here = dirname(fileURLToPath(import.meta.url));

describe("parent-facing copy (F-048)", () => {
  it("never says beta in the parent's report", () => {
    const src = readFileSync(resolve(here, "parent-view.tsx"), "utf8").replace(/@\/beta-kit\/[\w-]+/g, "");
    const strings = [...src.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]!);
    expect(strings.filter((t) => /\bbeta\b/i.test(t))).toEqual([]);
  });
});
