import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { planStore, usePlanKind, useSolutionsLeft } from "../billing/plan-store";
import { resetToday } from "../lib/dates";
import { StudentSession } from "../lib/student-session";
import { PlanLockLayer } from "./plan-lock-layer";
import { SolutionsNote } from "./plan-lock";
import { PlanQuickLink } from "./region-cards";

/* The free plan's locked states in the app (17 Dec 2026): the sheet, the padlocks, the worked solutions line. */
afterEach(() => { cleanup(); planStore.reset(); resetToday(); });

function Plan() {
  const kind = usePlanKind(), left = useSolutionsLeft();
  return <><p>{`plan ${kind}`}</p><SolutionsNote left={left} /></>;
}
const session = (access: Parameters<typeof planStore.fromServer>[0] | null) => (
  <StudentSession studentId="s1" today="2026-12-17" access={access} fallback={<p>Loading</p>}>
    <Plan />
    <PlanLockLayer />
  </StudentSession>
);

describe("the free plan in the app", () => {
  it("takes the plan and the worked solutions left from /me", () => {
    render(session({ plan: "free", source: "none", worked_solutions_left: 3 }));
    expect(screen.getByText("plan free")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("3 worked solutions left this week");
  });

  it("changes nothing while the paywall is off (no access on /me)", () => {
    render(session(null));
    expect(screen.getByText("plan full")).toBeInTheDocument();
    expect(screen.queryByText(/worked solutions? left/)).toBeNull();
  });

  it("paid plans have no limit on screen", () => {
    render(session({ plan: "practice", source: "paid", worked_solutions_left: null }));
    expect(screen.getByText("plan full")).toBeInTheDocument();
    expect(screen.queryByText(/worked solutions? left/)).toBeNull();
  });

  it("a locked tap opens the full-course sheet, which links to the plans page", () => {
    render(session({ plan: "free", source: "none", worked_solutions_left: 5 }));
    act(() => planStore.showLock("english"));
    const dialog = screen.getByRole("dialog", { name: /english practice/i });
    expect(dialog).toHaveTextContent("This is part of the full course. Ask your parent to choose a plan.");
    expect(screen.getByRole("link", { name: "See the plans" })).toHaveAttribute("href", "/plans");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the server's worked-solution refusal shows the solutions sheet and none left", () => {
    render(session({ plan: "free", source: "none", worked_solutions_left: 1 }));
    act(() => planStore.solutionsUsedUp());
    act(() => planStore.showLock("solutions"));
    expect(screen.getByRole("dialog", { name: /more worked solutions/i })).toBeInTheDocument();
    expect(screen.getAllByRole("status")[0]).toHaveTextContent("No worked solutions left this week");
  });

  it("HUD links to English, mocks and GAT carry a padlock on the free plan only", () => {
    planStore.setKind("free");
    const { rerender } = render(<><PlanQuickLink label="Full mocks" target="english-mocks" /><PlanQuickLink label="Words" target="words" /></>);
    expect(screen.getByRole("button", { name: "Full mocks (full course)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Words" })).toBeInTheDocument();
    act(() => planStore.setKind("full"));
    rerender(<PlanQuickLink label="Full mocks" target="english-mocks" />);
    expect(screen.getByRole("button", { name: "Full mocks" })).toBeInTheDocument();
  });
});
