import { describe, expect, it } from "vitest";
import { DEMO_AREAS } from "./demo-menu";
import { EXTRA_DEMOS } from "./extra";
import { MISC_DEMO_GROUPS } from "../screens/misc/misc-demo-list";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/* 10 Dec 2026: every Demo group the menu builds must be named in one area, so nothing falls into "Other" by accident */
describe("preview bar areas", () => {
  const src = readFileSync(resolve(__dirname, "demo-menu.tsx"), "utf8");
  const literal = [...src.slice(0, src.indexOf("export const DEMO_AREAS")).matchAll(/title: "([^"]+)"/g)].map((m) => m[1] ?? "")
    .concat(EXTRA_DEMOS.map((g) => g.title), MISC_DEMO_GROUPS.map((g) => g.title));
  const named = DEMO_AREAS.flatMap((a) => a.groups);
  it("names each group once", () => { expect(new Set(named).size).toBe(named.length); });
  it("covers every group written in demo-menu.tsx", () => { expect(literal.filter((t) => !named.includes(t))).toEqual([]); });
});
