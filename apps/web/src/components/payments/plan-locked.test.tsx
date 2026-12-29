import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { lockedFeature, onFreePlan, PlanLockedPage } from "./plan-locked";

afterEach(cleanup);

describe("PlanLockedPage", () => {
  it("shows the lock in English and Bahasa, with the plans link, instead of an error", () => {
    render(<PlanLockedPage feature="gat" />);
    expect(screen.getByRole("heading", { name: "GAT practice tests" })).toBeInTheDocument();
    expect(screen.getByText("This is part of the full course. Ask your parent to choose a plan.")).toBeInTheDocument();
    expect(screen.getByText(/Minta orang tuamu memilih paket\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/plans");
    expect(screen.getByRole("link", { name: "Back to the map" })).toHaveAttribute("href", "/home");
    expect(screen.queryByText(/Rp|price/i)).toBeNull();
  });

  it("reads the plan and the API's plan errors", () => {
    expect(onFreePlan({ allowed: true, source: "none", ends_at: null, renewal_due: false, plan: "free" })).toBe(true);
    expect(onFreePlan({ allowed: true, source: "paid", ends_at: null, renewal_due: false, plan: "practice" })).toBe(false);
    expect(onFreePlan(null)).toBe(false); // the paywall is off: nothing is locked
    expect(lockedFeature({ code: "plan_upgrade_required", details: { feature: "english" } })).toBe("english");
    expect(lockedFeature({ code: "plan_upgrade_required", details: null })).toBe("all_lessons");
    expect(lockedFeature({ code: "lesson_not_found" })).toBeNull();
    expect(lockedFeature(new Error("x"))).toBeNull();
  });
});
