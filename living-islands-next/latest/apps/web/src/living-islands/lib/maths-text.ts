/* ------------------------------------------------------------------------------------------------
 * Readable maths in plain text blocks (T4-03, 4 Nov 2026). Some text blocks in William's bank and course hold raw
 * markup that the maths renderer never sees: LaTeX ("1-\frac{3}{20}", "7.13\times7"), caret powers ("2^3×3×7"),
 * ASCII inequalities ("x<=5/2"), "sqrt(196)" and one broken character ("756=2Ò378"). This tidies them at display
 * time only; the content files are not edited (the source still needs fixing: content note for William).
 *   \frac{a}{b}               an inline maths block (KaTeX draws the fraction)
 *   \times \div \le \ge ...   the symbol (× ÷ ≤ ≥ ≠ · ± π)
 *   2^3, 10^-4, x^{2}, 2^a    superscripts (2³, 10⁻⁴, x², 2ᵃ)
 *   <=  >=  !=                ≤  ≥  ≠
 *   sqrt(…)                   √(…)
 *   Ò                         × (the broken character in n1-l2-016)
 * Pure, so it is tested in maths-text.test.ts.
 * ---------------------------------------------------------------------------------------------- */
import type { ContentBlock } from "../content/types";

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "+": "⁺",
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", n: "ⁿ", o: "ᵒ",
  p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
};
const supOf = (e: string): string | null => ([...e].every((c) => c in SUP) ? [...e].map((c) => SUP[c]).join("") : null);

const W = "(?![a-zA-Z])\\s*";
const SYMBOLS: [RegExp, string][] = [
  [/\\left(?![a-zA-Z])|\\right(?![a-zA-Z])/g, ""], [/\\,|\\;|\\!/g, ""],
  ...([["times", "×"], ["div", "÷"], ["cdot", "·"], ["pm", "±"], ["leq?", "≤"], ["geq?", "≥"], ["neq?", "≠"], ["pi", "π"]] as const)
    .map(([c, to]) => [new RegExp(`\\\\${c}${W}`, "g"), to] as [RegExp, string]),
];

/** One plain text, tidied (no fractions: see tidyText). */
export function tidyPlain(t: string): string {
  let s = t.replace(/Ò/g, "×");
  for (const [re, to] of SYMBOLS) s = s.replace(re, to);
  s = s.replace(/\\sqrt\{([^{}]*)\}/g, "√($1)").replace(/\bsqrt\(/g, "√(");
  s = s.replace(/\\text\{([^{}]*)\}/g, "$1");
  s = s.replace(/<=/g, "≤").replace(/>=/g, "≥").replace(/!=/g, "≠");
  /* powers: ^{...} or ^-4 / ^12 / ^a (a single letter, so "2^a×3^b" works) */
  s = s.replace(/\^\{([^{}]+)\}|\^(-?\d+|[a-z](?![a-z]))/g, (m, braced: string | undefined, bare: string | undefined) => supOf((braced ?? bare ?? "").replace(/\s+/g, "")) ?? m);
  return s;
}

/** A plain text as blocks: LaTeX fractions become inline maths, the rest is tidied text. */
export function tidyText(t: string): ContentBlock[] {
  const out: ContentBlock[] = [];
  const re = /\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g;
  let at = 0;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    if (m.index > at) out.push({ type: "text", text: tidyPlain(t.slice(at, m.index)) });
    out.push({ type: "inline_math", latex: `\\frac{${m[1]}}{${m[2]}}` });
    at = m.index + m[0].length;
  }
  if (at < t.length) out.push({ type: "text", text: tidyPlain(t.slice(at)) });
  return out;
}

/** True when a text block needs tidying (so untouched blocks are passed through as they are). */
export const needsTidy = (t: string) => /\\[a-zA-Z]|\^|<=|>=|!=|Ò|\bsqrt\(/.test(t);

/** Every text block tidied; maths and diagram blocks are left alone. */
export function tidyBlocks(blocks: ContentBlock[]): ContentBlock[] {
  if (!blocks.some((b) => b.type === "text" && needsTidy(b.text))) return blocks;
  return blocks.flatMap((b) => (b.type === "text" && needsTidy(b.text) ? tidyText(b.text) : [b]));
}
