import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { words } from "@/living-islands/screens/parent/parent-data";

import { ChildAccessSummary, ReadingAtHomeCard } from "./parent-app";

const none = {
  active: false, source: "none", plan_label: null, ends_at: null, renewal_due: false,
  latest_payment_status: null, latest_payment_reference: null, latest_payment_at: null,
} as const;

describe("ChildAccessSummary", () => {
  it("shows the plan, last day, renewal reminder and latest payment", () => {
    render(<ChildAccessSummary lang="en" w={words("en")} access={{
      ...none, active: true, source: "paid", plan_label: "Monthly", ends_at: "2027-01-15T00:00:00+07:00",
      renewal_due: true, latest_payment_status: "awaiting_approval", latest_payment_reference: "NSP-ABC234",
      latest_payment_at: "2027-01-10T00:00:00Z",
    }} />);
    const access = screen.getByTestId("child-access");
    expect(access).toHaveTextContent("Monthly");
    expect(access).toHaveTextContent("14 Jan 2027");
    expect(access).toHaveTextContent("NSP-ABC234 · Waiting for us to check it");
    expect(screen.getByRole("status")).toHaveTextContent("Access ends soon");
    expect(screen.getByRole("link", { name: "Subscribe or renew" })).toHaveAttribute("href", "/pay");
  });

  it("says when there is no active plan and still offers the payment page", () => {
    render(<ChildAccessSummary lang="id" w={words("id")} access={none} />);
    expect(screen.getByTestId("child-access")).toHaveTextContent("Tidak ada paket aktif");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("link", { name: "Berlangganan atau perpanjang" })).toHaveAttribute("href", "/pay");
  });
});

describe("ReadingAtHomeCard", () => {
  it("points to the reading guide in the parent's language", () => {
    const { unmount } = render(<ReadingAtHomeCard lang="en" w={words("en")} />);
    expect(screen.getByRole("link", { name: "Read the guide" })).toHaveAttribute("href", "/reading-at-home");
    unmount();
    render(<ReadingAtHomeCard lang="id" w={words("id")} />);
    expect(screen.getByRole("link", { name: "Baca panduannya" })).toHaveAttribute("href", "/reading-at-home?lang=id");
  });
});
