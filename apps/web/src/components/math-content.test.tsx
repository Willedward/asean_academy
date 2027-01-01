import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { inlineFit } from "./display-math";
import { MathContent } from "./math-content";

describe("MathContent", () => {
  it("renders an authenticated authored diagram with its alt text", () => {
    render(
      <MathContent
        assets={[
          {
            asset_key: "similar-triangles",
            alt_text: "Two similar triangles with corresponding sides marked.",
            width: 940,
            height: 390,
          },
        ]}
        assetScope={{ kind: "lesson", stableKey: "g2-lesson-03" }}
        blocks={[{ type: "asset_ref", asset_key: "similar-triangles" }]}
      />,
    );

    const diagram = screen.getByRole("img", {
      name: "Two similar triangles with corresponding sides marked.",
    });
    expect(diagram).toHaveAttribute(
      "src",
      "/api/v1/content-assets/lesson/g2-lesson-03/similar-triangles",
    );
    expect(diagram).toHaveAttribute("width", "940");
    expect(diagram).toHaveAttribute("height", "390");
  });

  it("keeps a space between consecutive authored text blocks", () => {
    const { container } = render(
      <p>
        <MathContent
          blocks={[
            { type: "text", text: "Exterior angles total 360°." },
            { type: "text", text: "To find n, divide 360° by one angle." },
            { type: "text", text: " Already spaced." },
          ]}
        />
      </p>,
    );

    expect(container.textContent).toBe(
      "Exterior angles total 360°. To find n, divide 360° by one angle. Already spaced.",
    );
  });

  it("adds no space between text and inline maths", () => {
    const { container } = render(
      <p>
        <MathContent
          blocks={[
            { type: "text", text: "Value (" },
            { type: "inline_math", latex: "x" },
            { type: "text", text: ")." },
          ]}
        />
      </p>,
    );

    const text = container.textContent ?? "";
    expect(text.startsWith("Value (")).toBe(true);
    expect(text.endsWith(").")).toBe(true);
    expect(text).not.toMatch(/\( | \)/);
  });

  it("keeps touching punctuation on the same line as inline maths", () => {
    const { container } = render(
      <p>
        <MathContent
          blocks={[
            { type: "text", text: "Calculate (" },
            { type: "inline_math", latex: "12\\times 8" },
            { type: "text", text: ")." },
            { type: "text", text: "Then compare " },
            { type: "inline_math", latex: "a" },
            { type: "text", text: ", " },
            { type: "inline_math", latex: "b" },
          ]}
        />
      </p>,
    );

    const groups = container.querySelectorAll("span.whitespace-nowrap");
    expect(groups).toHaveLength(2);
    expect(groups[0]!.firstChild?.textContent).toBe("(");
    expect(groups[0]!.lastChild?.textContent).toBe(").");
    expect(groups[1]!.lastChild?.textContent).toBe(",");
    const paragraph = container.querySelector("p")!;
    const plainText = [...paragraph.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join("|");
    // Each punctuation mark appears once: the text blocks lose what moved.
    expect(plainText).toBe("Calculate | Then compare | ");
  });

  it("keeps spaced numbers and map scales on one line", () => {
    const { container } = render(
      <p>
        <MathContent
          blocks={[
            {
              type: "text",
              text: "On a map with scale 1 : 60 000, a 6 250 000 m² farm. Ages 12 and 15.",
            },
          ]}
        />
      </p>,
    );

    expect(container.textContent).toBe(
      "On a map with scale 1\u00a0:\u00a060\u00a0000, a 6\u00a0250\u00a0000 m² farm. Ages 12 and 15.",
    );
  });

  it("leaves KaTeX's MathML to name the maths", () => {
    const { container } = render(
      <MathContent
        blocks={[
          { type: "inline_math", latex: "x+1" },
          { type: "display_math", latex: "y=2" },
        ]}
      />,
    );

    expect(container.querySelector("[aria-label]")).toBeNull();
    expect(container.querySelectorAll("math")).toHaveLength(2);
  });

  it("makes an over-wide display equation a named keyboard scroll stop", () => {
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockReturnValue(500);
    render(<MathContent blocks={[{ type: "display_math", latex: "y=2" }]} />);

    const region = screen.getByRole("group", {
      name: "Equation, scrolls sideways",
    });
    expect(region).toHaveAttribute("tabindex", "0");
    scrollWidth.mockRestore();
  });

  it("shrinks a slightly over-wide display equation to fit instead of cutting it off", () => {
    // A 308 px line in a 260 px phone column, as in g5-lesson-02. The width
    // follows the font size, which the component sets in em.
    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        const scale = Number.parseFloat(this.style.fontSize) || 1;
        return Math.round(308 * scale);
      });
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(260);
    const { container } = render(
      <MathContent blocks={[{ type: "display_math", latex: "y=2" }]} />,
    );

    const line = container.querySelector<HTMLElement>("span.block")!;
    expect(line.style.fontSize).toBe("0.84em");
    expect(line).not.toHaveAttribute("role");
    scrollWidth.mockRestore();
    clientWidth.mockRestore();
  });

  it("fits, wraps or scrolls an inline expression by its pieces and the line width", () => {
    expect(inlineFit([40, 30], 300)).toBe("fit");
    // too wide together, but each piece fits: flows like text and wraps after "=" or "+"
    expect(inlineFit([180, 176, 45], 324)).toBe("wrap");
    // one unbreakable piece (a long fraction) is wider than a phone line
    expect(inlineFit([420], 324)).toBe("scroll");
  });

  it("caps inline maths at its line and scrolls an over-wide one inside the line", () => {
    const { container: short } = render(
      <p>
        <MathContent blocks={[{ type: "inline_math", latex: "x+1" }]} />
      </p>,
    );
    const box = short.querySelector<HTMLElement>("p > span")!;
    expect(box).toHaveClass("inline-block", "max-w-full");
    expect(box).not.toHaveAttribute("role");

    // A 420 px fraction on a 324 px phone line (jsdom has no layout, so sizes are stubbed).
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const width = this.classList.contains("katex-base") ? 420 : 0;
        return { width } as DOMRect;
      });
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(324);
    render(
      <p>
        Share{" "}
        <MathContent
          blocks={[
            {
              type: "inline_math",
              latex: "\\frac{\\text{new value}-\\text{original value}}{\\text{original value}}",
            },
            { type: "text", text: "." },
          ]}
        />
      </p>,
    );
    const region = screen.getByRole("group", {
      name: "Expression, scrolls sideways",
    });
    expect(region).toHaveClass("overflow-x-auto", "max-w-[calc(100%-1em)]");
    expect(region).toHaveAttribute("tabindex", "0");
    rect.mockRestore();
    clientWidth.mockRestore();
  });

  it("shows a neutral fallback when the asset metadata is unavailable", () => {
    render(
      <MathContent blocks={[{ type: "asset_ref", asset_key: "missing" }]} />,
    );

    expect(screen.getByText("[Diagram unavailable]")).toBeInTheDocument();
  });
});
