/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** Follow eager source imports from the signed-in route. Type imports and lazy preview layers do not load on entry. */
const src = resolve(__dirname, "..");
function resolveImport(from: string, spec: string) {
  if (!/^(\.|@\/)/.test(spec)) return null;
  const base = spec.startsWith("@/") ? join(src, spec.slice(2)) : resolve(dirname(from), spec);
  return [base, `${base}.ts`, `${base}.tsx`, `${base}.json`, `${base}/index.ts`, `${base}/index.tsx`]
    .find((path) => existsSync(path) && statSync(path).isFile()) ?? null;
}
function eagerImports(start: string): string[] {
  const seen = new Set<string>();
  const pending = [start];
  while (pending.length) {
    const file = pending.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    const code = readFileSync(file, "utf8");
    for (const match of code.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']/g)) {
      const next = resolveImport(file, match[1]!);
      if (next) pending.push(next);
    }
  }
  return [...seen].map((file) => file.slice(src.length + 1));
}
function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? pages(path) : name === "page.tsx" ? [path] : [];
  });
}

describe("signed-in Living Islands bundle", () => {
  const reachable = pages(join(src, "app/(learner)/islands")).flatMap(eagerImports);
  it("uses the live shell and cannot eagerly load prototype answers from any learner page", () => {
    expect(reachable).toContain("living-islands/screens/live-shell.tsx");
    expect(reachable.filter((file) => /sample-course\.json|english-course\.json|sample-diagnostic\.json|maths-bank\.json|gatgen\.ts|preview\/living-islands-preview\.tsx/.test(file))).toEqual([]);
  });
});
