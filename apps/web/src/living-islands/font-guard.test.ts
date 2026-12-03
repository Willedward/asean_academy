/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { lessonShort } from "./screens/lesson-screen";

/* Font clean-up (2 Dec 2026, Alvaro: "some of the font selection a bit clashing"): two families only. Fraunces for big
 * headlines and big numbers, Figtree for everything else. Fredoka is allowed only in the map drawing and the full-screen
 * celebrations; the old rounded body font must not come back. */
const here = resolve(__dirname);
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" ? [] : files(p);
  return /\.(tsx?|css)$/.test(n) && !n.endsWith(".test.ts") ? [relative(here, p).split("\\").join("/")] : [];
});
const FREDOKA_OK = [/^art\//, /^screens\/celebrate\//, /^screens\/misc\/celebration\.tsx$/, /^living-islands\.css$/,
  /^components\/region-art\.tsx$/, /^screens\/phone-map\.tsx$/, /^components\/game-ui\.ts$/, /^look\.css$/];

describe("fonts", () => {
  const all = files(here);
  const read = (f: string) => readFileSync(join(here, f), "utf8");
  it("the old rounded body font is gone everywhere", () => {
    expect(all.filter((f) => new RegExp("nun" + "ito", "i").test(read(f)))).toEqual([]);
  });
  it("Fredoka only in the map drawing and the celebrations", () => {
    expect(all.filter((f) => /fredoka/i.test(read(f)) && !FREDOKA_OK.some((r) => r.test(f)))).toEqual([]);
  });
});

describe("F-080 short lesson titles", () => {
  it("cuts the syllabus line at 'including', 'such as', a bracket or a semicolon", () => {
    expect(lessonShort("Increasing or decreasing a quantity by a given percentage, including the concept of percentage point"))
      .toBe("Increasing or decreasing a quantity by a given percentage");
    expect(lessonShort("Conversion of units such as kilometres per hour to metres per second")).toBe("Conversion of units");
    expect(lessonShort("Ratio")).toBe("Ratio");
  });
});
