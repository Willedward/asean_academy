import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Blocks } from "./blocks";

const raw = "Mistake 5: using angles.\nWrong working: \"40°\".\nHow to spot it: a side.\n\nMistake 6: the angle.";
const text = [{ type: "text" as const, text: raw }];

describe("Blocks reading layout", () => {
  it("question text is drawn as before: one pre-line box, no labels or cards", () => {
    const { container } = render(<Blocks blocks={text} />);
    const box = container.firstElementChild!;
    expect(box.className).toContain("whitespace-pre-line");
    expect(box.textContent).toBe(raw);
    expect(container.querySelector("strong, [data-reading]")).toBeNull();
  });

  it("lesson text gets paragraphs and bold labels", () => {
    const { container } = render(<Blocks blocks={text} lesson />);
    expect(container.querySelector(".whitespace-pre-line")).toBeNull();
    expect([...container.querySelectorAll("strong")].map((s) => s.textContent)).toEqual(["Mistake 5:", "Wrong working:", "How to spot it:", "Mistake 6:"]);
    expect(container.querySelectorAll('[data-reading="para"]')).toHaveLength(2);
    expect(container.querySelector('[data-reading="mistake"]')).toBeNull();
  });

  it("a Common mistakes section draws one card per mistake with tinted lines", () => {
    const { container } = render(<Blocks blocks={text} lesson mistakes />);
    expect(container.querySelectorAll('[data-reading="mistake"]')).toHaveLength(2);
    expect([...container.querySelectorAll("[data-tone]")].map((e) => e.getAttribute("data-tone"))).toEqual(["wrong", "spot"]);
  });
});
