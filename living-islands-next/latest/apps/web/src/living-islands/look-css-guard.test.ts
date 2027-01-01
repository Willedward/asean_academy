/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { PREVIEW_DIR } from "./test-paths";
import { describe, expect, it } from "vitest";

/* Audit F-016 (2 Dec 2026, decision 7: freeze for now). look.css and look-world.css restyle screens by matching
 * the text of Tailwind classes, e.g. [class*="bg-[#f2a93b]"]. If a class is edited (a hex tweak, tailwind-merge, a
 * refactor), the rule silently stops matching and the Calm look is lost on that element. This test fails when a
 * matched class text no longer appears in any source file, so the rule can be fixed or deleted on purpose.
 * The long-term fix (theme tokens and data-* hooks) and the mapping list are in HANDOVER.md, "look.css". */
const here = resolve(__dirname);
const SHEETS = ["look.css", "look-world.css"];
/* The beta kit's screens render inside the app too (preview.css @source), so their classes count. */
const VENDOR = resolve(PREVIEW_DIR, "vendor/beta-kit");
/* Already matching nothing when the guard was added (2 Dec 2026): no source file uses these classes. look.css is
 * owned by the app-fix batch, so they are listed here instead of deleted. Delete each rule (or this entry) when
 * look.css moves to tokens (Batch 6). The test fails if one of them comes back, so the list can't go stale. */
const KNOWN_DEAD = ["border-[#0a2a2c]", "bg-[#fff8e8]", "bg-[#fdf6e6]"];

const sources = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" ? [] : sources(p);
  return /\.(tsx?|mjs)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
});
const code = [...sources(here), ...sources(VENDOR)].map((f) => readFileSync(f, "utf8")).join("\n");

/** Every [class*="..."] value in a sheet, with the line it is on. */
export function classMatches(css: string): { value: string; line: number }[] {
  const out: { value: string; line: number }[] = [];
  css.split("\n").forEach((text, i) => {
    for (const m of text.matchAll(/\[class\*=(["'])(.*?)\1\]/g)) out.push({ value: m[2]!, line: i + 1 });
  });
  return out;
}

describe("look.css class-text selectors (F-016 guard)", () => {
  for (const sheet of SHEETS) {
    const css = readFileSync(join(here, sheet), "utf8");
    const found = classMatches(css);
    it(`${sheet}: every [class*="..."] still matches some source class`, () => {
      const dead = found.filter((f) => !code.includes(f.value) && !KNOWN_DEAD.includes(f.value)).map((f) => `${sheet}:${f.line} [class*="${f.value}"]`);
      expect([...new Set(dead)]).toEqual([]);
    });
  }
  it("keeps the known-dead list honest (remove an entry once its class is used again)", () => {
    expect(KNOWN_DEAD.filter((v) => code.includes(v))).toEqual([]);
  });
  it("finds the selectors it guards (so a parser change can't make it pass by finding none)", () => {
    expect(classMatches(readFileSync(join(here, "look.css"), "utf8")).length).toBeGreaterThan(20);
  });
  it("reads both quote styles", () => {
    expect(classMatches(`a [class*="bg-[#fff]"], b[class*='rounded-full'] {}`).map((m) => m.value)).toEqual(["bg-[#fff]", "rounded-full"]);
  });
});
