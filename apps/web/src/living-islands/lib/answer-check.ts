/* Answer checking for the preview, ported from the prototype (it mirrors the comparison modes in the repo).
 * In the app the practice API marks answers (submitAttempt); this is only used when running on sample content. */
import type { AnswerSpec } from "../content/types";

/** Superscript digits typed straight in ("2³") read as powers ("2^3"). */
const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
const sups = (v: string) => v.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => "^" + [...m].map((c) => SUP[c]).join(""));

const norm = (v: string) =>
  sups(String(v)).replace(/[−–]/g, "-").replace(/[×✕]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "").replace(/\\times/g, "*").replace(/\\div/g, "/");

/** T3-20: the letter x (or X) between numbers means times, as the "Reads as" line already shows it ("2^3 x 3^2 x 5"
 *  reads as 2³ × 3² × 5). Only for answers with no letters to stand for (prime factorisation), never in algebra. */
export const timesX = (v: string) => sups(String(v)).replace(/(\d|\))\s*[xX]\s*(?=[\d(])/g, "$1*");

function numVal(v: string): number {
  v = norm(v).replace(/,/g, "").replace(/%$/, "");
  let m = /^(-?)(\d+)\s*\/\s*(\d+)$/.exec(v);
  if (m) return (m[1] ? -1 : 1) * (+m[2]! / +m[3]!);
  m = /^(-?\d+)\((\d+)\/(\d+)\)$/.exec(v);
  if (m) return +m[1]! + (+m[1]! < 0 ? -1 : 1) * (+m[2]! / +m[3]!);
  return v === "" || isNaN(+v) ? NaN : +v;
}

export function texToPlain(t: string): string {
  return String(t)
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)").replace(/\\frac(\d)(\d)/g, "$1/$2")
    .replace(/\\times/g, "*").replace(/\\div/g, "/").replace(/\\left|\\right|\\,|\;|\\ /g, "").replace(/[{}]/g, "").replace(/\\text\s*/g, "");
}

/** Tiny safe expression evaluator: numbers, letters, + - * / ^, brackets, implicit multiplication. Throws on anything else. */
export function evalExpr(src: string, vars: Record<string, number>): number {
  const s = norm(src).replace(/\*\*/g, "^");
  let i = 0;
  const fail = (): never => { throw new Error("bad expression"); };
  const num = () => { const m = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i)); if (!m) return null; i += m[0].length; return +m[0]; };
  const atom = (): number => {
    const c = s[i];
    if (c === "(") { i++; const v = expr(); if (s[i] === ")") i++; return v; }
    if (c === "-") { i++; return -factor(); }
    if (c === "+") { i++; return factor(); }
    const n = num(); if (n !== null) return n;
    if (c && /[a-zA-Z]/.test(c)) { i++; return c in vars ? vars[c]! : fail(); }
    return fail();
  };
  const factor = (): number => { const b = atom(); if (s[i] === "^") { i++; return Math.pow(b, factor()); } return b; };
  const term = (): number => {
    let v = factor();
    for (;;) {
      const c = s[i];
      if (c === "*") { i++; v *= factor(); } else if (c === "/") { i++; v /= factor(); } else if (c && /[a-zA-Z(\d.]/.test(c)) v *= factor(); else return v;
    }
  };
  const expr = (): number => {
    let v = term();
    for (;;) { const c = s[i]; if (c === "+") { i++; v += term(); } else if (c === "-") { i++; v -= term(); } else return v; }
  };
  const r = expr();
  if (i < s.length) fail();
  return r;
}

const isPrime = (n: number) => { if (n < 2 || n % 1) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

export function checkAnswer(r: AnswerSpec, v: string): boolean {
  const mode = r.comparison_mode, raw = String(v).trim();
  if (!raw) return false;
  try {
    if (r.type === "numeric") {
      const want = [r.canonical_answer, ...(r.accepted_answers ?? [])].map((w) => numVal(String(w)));
      const got = numVal(raw.replace(new RegExp(`${r.unit || "____"}$`), ""));
      if (isNaN(got)) return false;
      if (mode === "rounded_dp" || mode === "rounded_sf") {
        return want.some((w) => close(w, got) && norm(raw).replace(/^-/, "").length >= String(r.canonical_answer).replace(/^-/, "").length);
      }
      return want.some((w) => Math.abs(w - got) < 1e-9 * Math.max(1, Math.abs(w)));
    }
    if (mode === "prime_factorisation") {
      const target = +String(r.canonical_expression);
      let prod = 1, ok = true;
      /* "2^3 x 3^2 x 5", "2³ × 3² × 5" and the repeated form "2 x 2 x 2 x 3 x 3 x 5" all count (the product is checked) */
      norm(timesX(raw)).split("*").forEach((f) => {
        const m = /^(\d+)(\^(\d+))?$/.exec(f.replace(/^\((.*)\)$/, "$1"));
        if (!m) { ok = false; return; }
        if (!isPrime(+m[1]!)) ok = false;
        prod *= Math.pow(+m[1]!, m[3] ? +m[3] : 1);
      });
      return ok && prod === target;
    }
    if (mode === "exact_ratio") {
      const a = norm(raw).split(":").map(Number), b = String(r.canonical_expression).split(":").map(Number);
      return a.length === b.length && a.every((x, k) => x === b[k]);
    }
    if (mode === "exact_relation") {
      const mm = /^(.+?)(<|>)(.+)$/.exec(norm(raw)), cm = /^(.+?)(<|>)(.+)$/.exec(norm(String(r.canonical_expression)));
      if (!mm || !cm) return false;
      const L1 = evalExpr(mm[1]!, {}), R1 = evalExpr(mm[3]!, {}), L2 = evalExpr(cm[1]!, {}), R2 = evalExpr(cm[3]!, {});
      if (close(L1, L2) && close(R1, R2)) return mm[2] === cm[2];
      if (close(L1, R2) && close(R1, L2)) return mm[2] !== cm[2];
      return false;
    }
    if (mode === "ordered_numeric_list") {
      const g = norm(raw).replace(/^\[|\]$/g, "").split(/[,;]/).map((x) => numVal(x.replace(/"/g, "")));
      const w = String(r.canonical_expression).replace(/^\[|\]$/g, "").split(",").map((x) => numVal(x.replace(/"/g, "")));
      return g.length === w.length && g.every((x, k) => close(x, w[k]!));
    }
    if (mode === "symbolic_equivalence") {
      const ce = String(r.canonical_expression);
      const vars = r.variables?.length ? r.variables : [...new Set(ce.match(/[a-zA-Z]/g) ?? ["x"])];
      return [1.3, -2.1, 3.7, 0.6].every((t) => {
        const env: Record<string, number> = {};
        vars.forEach((n, k) => { env[n] = t + k * 0.9; });
        return Math.abs(evalExpr(raw, env) - evalExpr(ce, env)) < 1e-6;
      });
    }
  } catch {
    return false;
  }
  return norm(raw) === norm(texToPlain(r.canonical_latex || r.canonical_expression || ""));
}

/** The answer as the student would write it on paper (the "Reads as" line). Returns safe HTML. */
export function readsAs(v: string): string {
  const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  /* an exact answer may spell the root and pi out (sqrt(2), 3pi); they read as √ and π */
  let t = esc(v).replace(/(?<![a-z])sqrt/gi, "√").replace(/(?<![a-z])pi(?![a-z])/gi, "π").replace(/\*/g, "×").replace(/(\d|\))\s*x\s*(?=\d|\()/gi, "$1 × ").replace(/-/g, "−");
  t = t.replace(/\^\s*\(([^)]*)\)/g, "<sup>$1</sup>").replace(/\^\s*([0-9a-z]+)/gi, "<sup>$1</sup>");
  /* Tailwind classes: an overline for roots, a stacked fraction (same look as screens/learn-ui.ts FRAC) */
  t = t.replace(/√\s*\(([^)]*)\)/g, '√<span class="border-t-2 border-current px-[2px]">$1</span>')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '<span class="inline-flex flex-col items-center align-middle text-[.72em] leading-none"><i class="not-italic border-b-2 border-current px-[2px]">$1</i><i class="not-italic">$2</i></span>');
  return t;
}

/** A correct answer to type for a spec (used by tests and the Demo menu). */
export function sampleAnswer(r: AnswerSpec): string {
  let a = String(r.canonical_answer ?? r.canonical_expression ?? "");
  if (r.comparison_mode === "prime_factorisation") a = texToPlain(r.canonical_latex ?? "");
  if (r.comparison_mode === "ordered_numeric_list") a = a.replace(/^\[|\]$/g, "");
  return a;
}
