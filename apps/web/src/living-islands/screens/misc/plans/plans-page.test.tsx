import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { payHref, PlansPage, rp } from "./plans-page";

const card = (name: string) => screen.getByRole("article", { name });

describe("PlansPage", () => {
  it("shows the monthly prices and sends each paid plan to /pay with it picked", () => {
    render(<PlansPage />);
    expect(screen.getByTestId("price-practice")).toHaveTextContent("Rp 299.000");
    expect(screen.getByTestId("price-tutor")).toHaveTextContent("Rp 549.000");
    expect(within(card("Practice")).getByRole("link", { name: "Choose Practice" })).toHaveAttribute("href", "/pay?plan=practice&length=monthly");
    expect(within(card("Practice + AI Tutor")).getByRole("link", { name: "Choose Practice + AI Tutor" }))
      .toHaveAttribute("href", "/pay?plan=practice_tutor&length=monthly");
    expect(within(card("Free")).getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/join?source=plans");
  });

  it("switches to the until-the-test prices", () => {
    render(<PlansPage />);
    fireEvent.click(screen.getByRole("radio", { name: /Until the April test/ }));
    expect(screen.getByRole("radio", { name: /Until the April test/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("price-practice")).toHaveTextContent("Rp 249.000");
    expect(screen.getByTestId("price-tutor")).toHaveTextContent("Rp 475.000");
    expect(screen.getByText("Rp 996.000 paid once, covers you until the April test")).toBeInTheDocument();
    expect(screen.getByText("Rp 1.900.000 paid once, covers you until the April test")).toBeInTheDocument();
    expect(within(card("Practice")).getByRole("link", { name: "Choose Practice" })).toHaveAttribute("href", "/pay?plan=practice&length=until_test");
  });

  it("puts essay feedback and the AI features only in the tutor plan", () => {
    render(<PlansPage />);
    const row = screen.getByRole("rowheader", { name: "Essay feedback" }).closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    expect(within(cells[0]!).getByLabelText("Not included")).toBeInTheDocument();
    expect(within(cells[1]!).getByLabelText("Not included")).toBeInTheDocument();
    expect(cells[2]).toHaveTextContent("15 a month");
  });

  it("has the final answers, no placeholders and no beta plan", () => {
    const { container } = render(<PlansPage />);
    expect(container.textContent).not.toMatch(/\[[A-Z ]+\]/);
    expect(container.textContent).not.toMatch(/beta/i);
    expect(screen.getByText(/open the plan within 1–2 days, and email you/)).toBeInTheDocument();
    expect(screen.getByText(/You pay only the difference for the time left/)).toBeInTheDocument();
    expect(screen.getByText(/Payments can't be refunded/)).toBeInTheDocument();
  });

  it("speaks Bahasa Indonesia and can switch language", () => {
    render(<PlansPage lang="id" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Mulai gratis.");
    expect(within(card("Gratis")).getByRole("link", { name: "Mulai gratis" })).toHaveAttribute("href", "/join?source=plans&lang=id");
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Start free.");
  });

  it("formats prices the Indonesian way", () => {
    expect(rp(1_700_000)).toBe("Rp 1.700.000");
    expect(payHref("practice_tutor", "until_test")).toBe("/pay?plan=practice_tutor&length=until_test");
  });
});
