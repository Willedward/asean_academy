import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AdminBulkCourseMove } from "./admin-bulk-course-move";

afterEach(cleanup);

const learner = (id: string, allowed: boolean) => ({
  learner_id: id, course_key: "g3-sec1-math", from_revision: 1, target_revision: 2, target_hash: "a".repeat(64),
  active_sessions: allowed ? 0 : 1, incompatible_lessons: [], blockers: allowed ? [] : ["Finish active practice/checkpoint sessions before moving."],
  allowed, display_name: id === "a" ? "Ayu" : "Budi", email: `${id}@example.test`,
});

it("selects only the ready students and reports what happened", async () => {
  const api = {
    preview: vi.fn().mockResolvedValue({ course_key: "g3-sec1-math", target_revision: 2, learners: [learner("a", true), learner("b", false)], ready: 1 }),
    move: vi.fn().mockResolvedValue({ course_key: "g3-sec1-math", target_revision: 2, moved: ["a"], skipped: [] }),
  };
  render(<AdminBulkCourseMove api={api} />);
  fireEvent.click(screen.getByRole("button", { name: "Check who needs it" }));
  expect(await screen.findByText(/1 can move to revision 2/)).toBeInTheDocument();
  expect(screen.getByLabelText("Move b@example.test")).toBeDisabled();
  expect(screen.getByText(/Finish active practice/)).toBeInTheDocument();

  const move = screen.getByRole("button", { name: "Move 1 students" });
  expect(move).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Lesson text corrected" } });
  fireEvent.click(move);
  expect(await screen.findByRole("status")).toHaveTextContent("1 moved to revision 2");
  expect(api.move).toHaveBeenCalledWith({ course_key: "g3-sec1-math", target_revision: 2, learner_ids: ["a"], reason: "Lesson text corrected" });
});
