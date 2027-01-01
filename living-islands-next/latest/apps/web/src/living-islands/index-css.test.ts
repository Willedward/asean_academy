/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { PREVIEW_DIR } from "./test-paths";
import { describe, expect, it } from "vitest";

/* Audit F-019 (2 Dec 2026): index.css is the one stylesheet William imports. It must pull in every .css file in this
 * folder, and the preview must load it, so the preview and the app can't drift apart again. */
const here = resolve(__dirname);
const cssFiles = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" || n === "preview" ? [] : cssFiles(p);
  return n.endsWith(".css") && n !== "index.css" ? [relative(here, p).split("\\").join("/")] : [];
});
const imports = (file: string) => [...readFileSync(file, "utf8").matchAll(/@import\s+"([^"]+)"/g)].map((m) => m[1]!);

describe("index.css", () => {
  const list = imports(join(here, "index.css")).map((p) => p.replace(/^\.\//, ""));
  it("imports every Living Islands stylesheet once", () => {
    expect(list.filter((p, i) => list.indexOf(p) !== i)).toEqual([]);
    expect(cssFiles(here).filter((f) => !list.includes(f)).sort()).toEqual([]);
  });
  it("only imports files that exist", () => {
    expect(list.filter((p) => { try { return !statSync(join(here, p)).isFile(); } catch { return true; } })).toEqual([]);
  });
  it("keeps living-islands.css first, then look.css and look-world.css, then the dark files and the night map last", () => {
    expect(list[0]).toBe("living-islands.css");
    expect(list.slice(-5)).toEqual(["look.css", "look-world.css", "look-dark.css", "dark-extra.css", "night-map.css"]);
  });
  it("is what the preview loads (and the preview loads no Living Islands file on its own)", () => {
    const pv = imports(resolve(PREVIEW_DIR, "preview.css"));
    expect(pv).toContain(relative(PREVIEW_DIR, resolve(here, "index.css")).split("\\").join("/"));
    expect(pv.filter((p) => p.includes("living-islands/") && !p.endsWith("/index.css"))).toEqual([]);
  });
});
