import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TutorContent } from "./tutor-content";

describe("TutorContent", () => {
  it("keeps HTML and delimiter-style maths in prose inert", () => {
    const { container } = render(
      <TutorContent
        blocks={[
          { type: "text", content: '<img src=x onerror="alert(1)"> $x^2$' },
          {
            type: "bullets",
            content: "<script>alert(1)</script> \\frac{1}{2}",
          },
        ]}
      />,
    );
    expect(container.querySelector("img, script, math")).toBeNull();
    expect(container).toHaveTextContent("$x^2$");
    expect(container).toHaveTextContent("<script>alert(1)</script>");
  });

  it("rejects trusted KaTeX commands and survives invalid LaTeX", () => {
    const { container } = render(
      <TutorContent
        blocks={[
          {
            type: "inline_math",
            content: "\\href{javascript:alert(1)}{click}",
          },
          {
            type: "display_math",
            content: "\\includegraphics{https://example.invalid/tracker}",
          },
          { type: "display_math", content: "\\frac{" },
        ]}
      />,
    );
    expect(container.querySelector("a, img, script, iframe")).toBeNull();
    expect(container.querySelector(".katex-error")).toBeTruthy();
  });

  it("renders inline and display mathematics with surrounding tutor prose", () => {
    render(
      <TutorContent
        blocks={[
          {
            type: "text",
            content: "Compare ",
          },
          { type: "inline_math", content: "\\frac{5}{6}:\\frac{7}{9}" },
          { type: "text", content: " in the stated order." },
          { type: "display_math", content: "2.4\\div0.8" },
          {
            type: "bullets",
            content: "- Identify the first mass\n- Identify the second mass",
          },
        ]}
      />,
    );

    expect(screen.getByText(/Compare/)).toBeInTheDocument();
    expect(
      screen.getByText("\\frac{5}{6}:\\frac{7}{9}", { selector: "annotation" }),
    ).toBeTruthy();
    expect(
      screen.getByText("2.4\\div0.8", { selector: "annotation" }),
    ).toBeTruthy();
    expect(screen.getByText("Identify the first mass")).toBeInTheDocument();
    expect(screen.getByText("Identify the second mass")).toBeInTheDocument();
  });
});

describe("TutorContent diagrams", () => {
  it("shows a diagram the server allowed, with its description", () => {
    render(
      <TutorContent
        blocks={[
          { type: "text", content: "Look at the two angles." },
          { type: "diagram", content: "question/g1-l2-002/angles", alt: "Two angles on a straight line." },
        ]}
      />,
    );
    expect(screen.getByRole("img", { name: "Two angles on a straight line." })).toHaveAttribute(
      "src",
      "/api/v1/content-assets/question/g1-l2-002/angles",
    );
  });

  it("ignores anything that is not a known diagram address", () => {
    render(<TutorContent blocks={[{ type: "diagram", content: "https://example.com/x.png" }]} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
