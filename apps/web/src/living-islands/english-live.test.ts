/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* Port slice 7a (audit F-02): the English routes must never pull in the bundled course, which holds every answer.
 * Follows each route's real imports (type-only imports are erased, so they don't count). */
const SRC = resolve(__dirname, "..");
const ROUTES = join(SRC, "app/(learner)/islands/english");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const find = (from: string, spec: string) => {
  if (!/^(\.|@\/)/.test(spec)) return null;
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : resolve(dirname(from), spec);
  return [base, ...[".ts", ".tsx", "/index.ts", "/index.tsx"].map((e) => base + e)].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
};
function reach(start: string[]): Set<string> {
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
  return seen;
}

describe("English routes carry no answers", () => {
  const files = [...reach(walk(ROUTES).filter((f) => /\.tsx?$/.test(f)))].map((f) => f.slice(SRC.length + 1));
  it("reaches the live screens", () => {
    expect(files).toContain("living-islands/screens/english/english-live.tsx");
  });
  it("keeps the tutor out, and hints and the practice hook out of checkpoints and checks", () => {
    expect(files.filter((f) => /tutor/i.test(f))).toEqual([]);
    const tests = [...reach(["checkpoints", "readiness"].flatMap((d) => walk(join(ROUTES, d))))];
    expect(tests.length).toBeGreaterThan(5);
    expect(tests.filter((f) => /use-english-practice|english-error-options/.test(f))).toEqual([]);
    expect(readFileSync(join(SRC, "living-islands/api/use-english-form.ts"), "utf8")).not.toMatch(/revealEnglishHint|classifyEnglishError/);
  });
  it("never reaches the bundled course or its browser marking", () => {
    expect(files.filter((f) => /english-course|english-marking|english-question|maths-bank|sample-course|answer-check/.test(f))).toEqual([]);
  });
});
