import { describe, expect, it } from "vitest";

import type { ContentBlock } from "@/components/math-content";

import { isMistakesSection, readingItems, readingParas, splitLabel } from "./reading-layout";

const t = (text: string): ContentBlock => ({ type: "text", text });
const m = (latex: string): ContentBlock => ({ type: "inline_math", latex });
const d = (latex: string): ContentBlock => ({ type: "display_math", latex });

/** a paragraph's lines as "label|text" strings, maths as $...$ */
const linesOf = (blocks: ContentBlock[]) =>
  readingParas(blocks).map((p) =>
    p.kind === "block"
      ? `[${p.block.type}]`
      : p.lines.map((l) => `${l.label ?? ""}|${l.blocks.map((b) => (b.type === "text" ? b.text : b.type === "inline_math" ? `$${b.latex}$` : "?")).join("")}`),
  );

describe("line breaks and paragraph gaps", () => {
  it("splits one \\n into lines and a blank line into paragraphs", () => {
    expect(linesOf([t("One.\nTwo.\n\nThree.")])).toEqual([["|One.", "|Two."], ["|Three."]]);
  });

  it("keeps inline maths on its line and carries breaks across blocks", () => {
    expect(linesOf([t("Look at "), m("AB"), t(" and "), m("BC"), t(".\nNext line "), m("x"), t("\n\nNew para")])).toEqual([
      ["|Look at $AB$ and $BC$.", "|Next line $x$"],
      ["|New para"],
    ]);
  });

  it("keeps a space between two maths on one line", () => {
    expect(linesOf([t("Perimeter of "), m("ABCD"), t(" "), m("= AB")])).toEqual([["|Perimeter of $ABCD$ $= AB$"]]);
  });

  it("treats a line of spaces as blank and ignores leading and trailing breaks", () => {
    expect(linesOf([t("\n\nA\n  \nB\n")])).toEqual([["|A"], ["|B"]]);
  });

  it("puts display maths in its own paragraph", () => {
    expect(linesOf([t("Before "), d("x=1"), t("After")])).toEqual([["|Before "], "[display_math]", ["|After"]]);
  });
});

describe("labels at the start of a line", () => {
  it.each([
    ["Mistake 5: using angles", "Mistake 5:"],
    ["Wrong working: x", "Wrong working:"],
    ["Why it is wrong: y", "Why it is wrong:"],
    ["How to spot it: z", "How to spot it:"],
    ["Step 2: add", "Step 2:"],
    ["Step 1 add", "Step 1"],
    ["(c) Find the area", "(c)"],
    ["Tip: draw it", "Tip:"],
    ["Exam tip: show working", "Exam tip:"],
    ["Check: 3 + 4 = 7", "Check:"],
  ])("bolds %j", (text, label) => {
    expect(splitLabel([t(text)]).label).toBe(label);
  });

  it.each(["Remember the Tip: later", "(i) not a part", "Stepping stones", "mistake 5: lower case", "Why draw it: no"])(
    "leaves %j alone",
    (text) => {
      expect(splitLabel([t(text)]).label).toBeNull();
    },
  );

  it("bolds only at the start of a line, not mid-line", () => {
    expect(linesOf([t("Read this. Tip: not a label\nTip: a label")])).toEqual([["|Read this. Tip: not a label", "Tip:| a label"]]);
  });

  it("marks a paragraph that starts with a part label", () => {
    const [p] = readingParas([t("(a) Look at "), m("SAP")]);
    expect(p).toMatchObject({ kind: "lines", part: true });
    expect(linesOf([t("(a) Look at "), m("SAP")])).toEqual([["(a)| Look at $SAP$"]]);
  });
});

describe("mistake cards", () => {
  const blocks = [
    t("Watch for these.\n\nMistake 1: one.\nWrong working: \"x\".\nWhy it is wrong: y.\nHow to spot it: z."),
    t("\n\nMistake 2: two.\nWrong working: "),
    m("a=b"),
    t("\nHow to spot it: w.\n\nMore about mistake 2."),
  ];

  it("groups each Mistake N with the paragraphs after it", () => {
    const items = readingItems(blocks, { mistakes: true });
    expect(items.map((i) => i.kind)).toEqual(["lines", "card", "card"]);
    const second = items[2]!;
    expect(second.kind === "card" && second.paras.length).toBe(2);
  });

  it("tints Wrong working and How to spot it inside a card", () => {
    const items = readingItems(blocks, { mistakes: true });
    const card = items[1]!;
    if (card.kind !== "card" || card.paras[0]!.kind !== "lines") throw new Error("expected a card");
    expect(card.paras[0]!.lines.map((l) => l.tone)).toEqual([null, "wrong", null, "spot"]);
  });

  it("draws no cards and no tints outside a Common mistakes section", () => {
    const items = readingItems(blocks);
    expect(items.every((i) => i.kind === "lines")).toBe(true);
    expect(items.flatMap((i) => (i.kind === "lines" ? i.lines.map((l) => l.tone) : []))).not.toContain("wrong");
  });

  it("knows a Common mistakes section by its title", () => {
    expect(isMistakesSection("Common mistakes (2): tests and angles")).toBe(true);
    expect(isMistakesSection("Common mistakes")).toBe(true);
    expect(isMistakesSection("Example 6: mistakes to avoid")).toBe(false);
  });
});
