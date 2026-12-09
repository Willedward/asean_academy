import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { readsAs } from "../lib/answer-check";
import { MathsKeys, acceptsExact } from "./maths-keys";

afterEach(cleanup);

describe("maths keys for exact answers (√ and π)", () => {
  it("offers √ and π only for an exact answer", () => {
    render(<MathsKeys onKey={() => {}} />);
    expect(screen.queryByRole("button", { name: "Square root" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pi" })).toBeNull();
    cleanup();

    const onKey = vi.fn();
    render(<MathsKeys exact onKey={onKey} />);
    fireEvent.click(screen.getByRole("button", { name: "Square root" }));
    fireEvent.click(screen.getByRole("button", { name: "Pi" }));
    expect(onKey.mock.calls).toEqual([["√"], ["π"]]);
    expect(screen.getByRole("toolbar", { name: "Maths keys" }).querySelectorAll("button")).toHaveLength(9);
  });

  it("knows an exact answer from the API flag or the authored mode", () => {
    expect(acceptsExact({ type: "algebraic_expression", comparison_mode: "server", exact: true })).toBe(true);
    expect(acceptsExact({ type: "algebraic_expression", comparison_mode: "exact_surd" })).toBe(true);
    expect(acceptsExact({ type: "algebraic_expression", comparison_mode: "server" })).toBe(false);
    expect(acceptsExact({ type: "numeric", comparison_mode: "exact_numeric" })).toBe(false);
    expect(acceptsExact(undefined)).toBe(false);
  });

  it("reads typed sqrt and pi as √ and π", () => {
    expect(readsAs("5sqrt(2)")).toContain("√");
    expect(readsAs("5sqrt(2)")).not.toContain("sqrt");
    expect(readsAs("12pi")).toBe("12π");
    expect(readsAs("pi*sqrt2")).toBe("π×√2");
    /* letters inside a word are left alone */
    expect(readsAs("spin")).toBe("spin");
  });
});
