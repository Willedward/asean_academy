import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { studentStore, useStudentSelector } from "../student-store";
import { resetToday, today } from "./dates";
import { loadPlan, savePlan } from "./saved-plan";
import { StudentSession } from "./student-session";

const PLAN = { days: [true, true, true, false, false, false, false], mix: "maths", set: true };

function Paper() {
  const [typed, setTyped] = useState("");
  const mix = useStudentSelector((s) => s.plan?.mix ?? "no plan");
  return (
    <>
      <input aria-label="Answer" value={typed} onChange={(e) => setTyped(e.target.value)} />
      <p>{`Day ${today().getDate()}, ${mix}`}</p>
    </>
  );
}
const app = (studentId: string, day: string) => (
  <StudentSession studentId={studentId} today={day} fallback={<p>Loading</p>}
    onStart={() => { const plan = loadPlan(studentId); if (plan) studentStore.setPlan(plan); }}>
    <Paper />
  </StudentSession>
);

afterEach(() => { cleanup(); window.localStorage.clear(); resetToday(); });

describe("StudentSession", () => {
  it("keeps the same learner's screen, typed answer, stores and plan when midnight passes", () => {
    const view = render(app("a", "2026-12-03"));
    fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "42" } });
    act(() => studentStore.setPlan(PLAN));
    savePlan("a", PLAN);
    const input = screen.getByLabelText("Answer");

    view.rerender(app("a", "2026-12-04"));

    expect(screen.getByLabelText("Answer")).toBe(input);
    expect((screen.getByLabelText("Answer") as HTMLInputElement).value).toBe("42");
    expect(screen.getByText("Day 4, maths")).toBeTruthy();
    expect(studentStore.get().plan).toEqual(PLAN);
    expect(loadPlan("a")).toEqual(PLAN);
    expect(today().getDate()).toBe(4);
  });

  it("still clears everything for a different learner", async () => {
    const view = render(app("a", "2026-12-03"));
    fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "42" } });
    act(() => studentStore.setPlan(PLAN));
    savePlan("a", PLAN);

    view.rerender(app("b", "2026-12-03"));

    expect((await screen.findByLabelText("Answer") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Day 3, no plan")).toBeTruthy();
    expect(studentStore.get().plan).toBeNull();
  });
});
