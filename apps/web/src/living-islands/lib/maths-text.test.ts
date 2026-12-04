import { describe, expect, it } from "vitest";

import { mathsBank } from "../content/maths-bank";
import { sampleCourse } from "../content/sample-course";
import type { ContentBlock } from "../content/types";
import { needsTidy, tidyBlocks, tidyPlain, tidyText } from "./maths-text";

describe("readable maths in text blocks (T4-03)", () => {
  it("turns caret powers into superscripts", () => {
    expect(tidyPlain("168=2^3×3×7")).toBe("168=2³×3×7");
    expect(tidyPlain("(3.2×10^-4)")).toBe("(3.2×10⁻⁴)");
    expect(tidyPlain("Let N=2^a×3^b")).toBe("Let N=2ᵃ×3ᵇ");
    expect(tidyPlain("x^{2}+9x+20")).toBe("x²+9x+20");
    expect(tidyPlain("Subtract (5/6)^2 from 1.")).toBe("Subtract (5/6)² from 1.");
  });
  it("turns LaTeX symbols, ASCII inequalities and sqrt into symbols", () => {
    expect(tidyPlain("7.13\\times7=49.91<50, so 7.13<50/7.")).toBe("7.13×7=49.91<50, so 7.13<50/7.");
    expect(tidyPlain("-14/3<x<=5/2")).toBe("-14/3<x≤5/2");
    expect(tidyPlain("a+1>=4")).toBe("a+1≥4");
    expect(tidyPlain("x \\le 3 and \\left(2\\right)")).toBe("x ≤3 and (2)");
    expect(tidyPlain("sqrt(196)=14")).toBe("√(196)=14");
  });
  it("fixes the broken character in n1-l2-016", () => {
    expect(tidyPlain("756=2Ò378=2^2×189")).toBe("756=2×378=2²×189");
  });
  it("draws LaTeX fractions as inline maths", () => {
    expect(tidyText("1-\\frac{3}{20}")).toEqual([{ type: "text", text: "1-" }, { type: "inline_math", latex: "\\frac{3}{20}" }]);
    expect(tidyText("Calculate 64\\times\\frac{3}{8}.")).toEqual([{ type: "text", text: "Calculate 64×" }, { type: "inline_math", latex: "\\frac{3}{8}" }, { type: "text", text: "." }]);
  });
  it("leaves ordinary text and maths blocks alone", () => {
    const b: ContentBlock[] = [{ type: "text", text: "Find the HCF of 12 and 18." }, { type: "inline_math", latex: "2^3" }];
    expect(tidyBlocks(b)).toBe(b);
  });
  it("leaves no raw markup in any text block of the bank or the course", () => {
    const bad: string[] = [];
    const walk = (x: unknown, key: string) => {
      if (Array.isArray(x)) { if (x.length && x.every((b) => b && typeof b === "object" && "type" in (b as object))) tidyBlocks(x as ContentBlock[]).forEach((b) => { if (b.type === "text" && (needsTidy(b.text) || /\\[a-z]/.test(b.text))) bad.push(`${key}: ${b.text}`); }); x.forEach((y) => walk(y, key)); }
      else if (x && typeof x === "object") Object.values(x).forEach((y) => walk(y, key));
    };
    Object.entries(mathsBank.questions).forEach(([k, q]) => walk(q, k));
    walk(sampleCourse, "course");
    expect(bad).toEqual([]);
  });
});
