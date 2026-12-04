/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* Port slice 10 (audit F-02): the GAT pages must never pull in the puzzle generator, which makes the answers in the
 * browser. Follows each page's real imports (type-only imports are erased, so they don't count). */
const SRC = resolve(__dirname, "..");
const ROUTES = join(SRC, "app/(learner)/islands/gat");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const find = (from: string, spec: string) => {
  if (!/^(\.|@\/)/.test(spec)) return null;
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : resolve(dirname(from), spec);
  return [base, ...[".ts", ".tsx", "/index.ts", "/index.tsx"].map((e) => base + e)].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
};
function reach(start: string[]): string[] {
  const seen = new Set<string>(), todo = [...start];
  while (todo.length) {
    const f = todo.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    if (!/\.tsx?$/.test(f)) continue;
    for (const m of readFileSync(f, "utf8").matchAll(/(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const to = find(f, (m[1] ?? m[2])!);
      if (to) todo.push(to);
    }
  }
  return [...seen].map((f) => f.slice(SRC.length + 1));
}

describe("the GAT pages carry no answers", () => {
  const files = reach(walk(ROUTES).filter((f) => /\.tsx?$/.test(f)));
  it("reach the live screens", () => {
    expect(files).toContain("living-islands/screens/gat/gat-test-live.tsx");
    expect(files).toContain("living-islands/screens/gat/gat-practice-live.tsx");
    expect(files).toContain("living-islands/api/use-gat-session.ts");
  });
  it("never reach the puzzle generator, the preview's GAT or a bundled bank", () => {
    expect(files.filter((f) => /gatgen|gat-curriculum|gat-describe|gat-screen|gat-state|gat-question|gat-lesson|gat-views|puzzle|\.json$/.test(f))).toEqual([]);
  });
});

describe("the map's GAT labels carry no generated answers", () => {
  it("uses text-only curriculum data", () => {
    const files = reach([join(SRC, "living-islands/course.ts")]);
    expect(files).toContain("living-islands/lib/gat-curriculum-data.ts");
    expect(files).not.toContain("living-islands/lib/gatgen.ts");
  });
});
