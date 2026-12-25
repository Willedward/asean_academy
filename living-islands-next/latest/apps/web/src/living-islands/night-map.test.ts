/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { PREVIEW_DIR } from "./test-paths";
import { describe, expect, it } from "vitest";

/* Night map (25 Dec 2026): night-map.css is generated from the map art by preview/scripts/build-night-css.mjs.
 * New map art with a new colour would stay bright in dark mode until the script runs again, so this fails first. */
describe("night-map.css", () => {
  it("is up to date with the map art (run node scripts/build-night-css.mjs in preview/)", () => {
    expect(() => execFileSync(process.execPath, [resolve(PREVIEW_DIR, "scripts/build-night-css.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
  });
  it("only matches dark mode, so the day map never changes", () => {
    const css = readFileSync(resolve(__dirname, "night-map.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = css.split("\n").filter((l) => /\{[^}]*:[^}]*\}/.test(l) && !l.trim().startsWith("@keyframes") && !l.trim().startsWith("@media"));
    const light = rules.filter((l) => !l.includes(":root[data-theme=dark]") && !/^\s*\.(li-night|li-lite)/.test(l) && !/^\s*\.li-night \./.test(l));
    expect(light).toEqual([]);
  });
});
