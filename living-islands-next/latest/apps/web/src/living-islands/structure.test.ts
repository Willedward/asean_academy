/// <reference types="node" />
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { PREVIEW_DIR } from "./test-paths";
import { describe, expect, it } from "vitest";

import { PALETTE } from "./components/calm/tokens";

/* Audit Batch 6 (2 Dec 2026): guards for the code structure fixes, so they do not drift back.
 *   F-017  one palette (components/calm/tokens.ts) that every UI kit imports; the 4f6663 grey stays folded
 *   F-020  the two strong colour tokens live in the beta-kit theme, not in an @theme block here
 *   F-065  only sample-player.ts and sample-data.ts touch the beta-kit sample data
 *   F-066  shared code (components, lib, art, billing, root files) never imports from screens/
 *   F-069  the API shapes (api-types.ts) carry no drawing details */
const here = resolve(__dirname);
const rel = (p: string) => relative(here, p).split("\\").join("/");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" ? [] : walk(p);
  return [p];
});
const all = walk(here);
const src = all.filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p));
const read = (p: string) => readFileSync(p, "utf8");
const importsOf = (p: string) => [...read(p).matchAll(/(?:import|export)[^;]*?from\s+"([^"]+)"/g)].map((m) => m[1]!);

describe("one palette (F-017)", () => {
  const kits = ["screens/misc/interest/calm-ui.tsx", "components/brand-ui.tsx", "components/calm/calm.tsx", "components/calm-app/calm-ui.tsx"];
  it("every UI kit imports the shared tokens and defines no palette of its own", () => {
    for (const k of kits) {
      const s = read(join(here, k));
      expect(importsOf(join(here, k)).some((i) => i.endsWith("calm/tokens") || i === "./tokens"), k).toBe(true);
      /* a palette constant is a NAME = "#hex" line, or an object of role: "#hex" pairs */
      expect(s.match(/\b[A-Z_]{3,}\s*=\s*"#[0-9a-fA-F]{6}"/g) ?? [], k).toEqual([]);
      expect(s.match(/\b(cream|sea|ink|teal|mint|coral|muted|line)\s*:\s*"#[0-9a-f]{6}"/gi) ?? [], k).toEqual([]);
    }
  });
  it("the kits spell out the palette's hex values (Tailwind needs literal classes)", () => {
    const text = kits.map((k) => read(join(here, k))).join("\n").toLowerCase();
    for (const role of ["cream", "sea", "ink", "teal", "tealDark", "mint", "coral", "coralOnDark", "muted", "line", "field", "goldTint", "gold"] as const) {
      expect(text.includes(PALETTE[role]), `${role} ${PALETTE[role]}`).toBe(true);
    }
  });
  it("keeps the near-twin grey folded into muted", () => {
    expect(src.filter((p) => /#4f6663/i.test(read(p))).map(rel)).toEqual([]);
  });
  it("the landing page takes its UI from its own kit only", () => {
    for (const f of ["screens/misc/interest-page.tsx", "screens/misc/interest/sections.tsx", "screens/misc/interest/stickers.tsx"]) {
      expect(importsOf(join(here, f)).filter((i) => /brand-ui|calm\/calm|calm-app/.test(i)), f).toEqual([]);
    }
  });
});

describe("strong colour tokens (F-020)", () => {
  it("live in the beta-kit theme, and no Living Islands stylesheet has an @theme block", () => {
    const theme = read(resolve(PREVIEW_DIR, "vendor/beta-kit/theme.css"));
    expect(theme).toMatch(/--color-ns-mint-strong:\s*#17796f/);
    expect(theme).toMatch(/--color-ns-coral-strong:\s*#b5462d/);
    expect(all.filter((p) => p.endsWith(".css") && /@theme\s*\{/.test(read(p))).map(rel)).toEqual([]);
  });
});

describe("sample data stays in one place (F-065)", () => {
  it("only sample-player.ts imports the beta-kit sample data", () => {
    expect(src.filter((p) => importsOf(p).includes("@/beta-kit/sample-data")).map(rel)).toEqual(["sample-player.ts"]);
  });
});

describe("shared code does not import from screens (F-066)", () => {
  it("components, lib, art, billing and the root files", () => {
    const shared = src.filter((p) => /^(components|lib|art|billing)\//.test(rel(p)) || !rel(p).includes("/"));
    const bad = shared.flatMap((p) => importsOf(p).filter((i) => /(^|\/)screens\//.test(i) || i.startsWith("./screens")).map((i) => `${rel(p)} -> ${i}`));
    expect(bad).toEqual([]);
  });
});

describe("API shapes (F-069)", () => {
  it("api-types.ts holds no view models or drawing details", () => {
    const s = read(join(here, "api-types.ts"));
    for (const word of ["RegionHud", "UpNext", "HornbillSpot", "MapPlace", "Rect", "SubjectMeta", "stars"]) expect(s.includes(word), word).toBe(false);
  });
});
