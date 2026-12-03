import { describe, expect, it } from "vitest";

import type { ReviewQueueItem, ReviewQueueResponse } from "@/lib/api/review-queue";

import { dueCount, firstDueLesson, ladderFor, nextBackFrom, reviewRowsFromApi, rowFromApi, whenLabel, whyLine } from "./review-queue";

const item = (over: Partial<ReviewQueueItem> = {}): ReviewQueueItem => ({
  question_key: "g1-l4-001", question_title: "Acute and obtuse expressions", course_key: "g3-sec1-math",
  unit_key: "g3-sec1-g1", unit_title: "Angles", lesson_key: "g1-lesson-01", lesson_title: "Right, acute, obtuse and reflex angles",
  state: "due", reason: "gave_up", review_stage: 0, step: 1, stage_count: 3, interval_days: 2, due_at: "2026-12-02T03:48:30Z",
  due_in_days: -1, cleared_at: null, variant_available: false, ...over,
});

const queue = (items: ReviewQueueItem[], over: Partial<ReviewQueueResponse> = {}): ReviewQueueResponse => ({
  learner_id: "l1", course_key: null, state: null, stage_count: 3, daily_limit: 5, remaining_today: 5, next_due_at: null, next_cursor: null,
  clock: { server_time: "2026-12-03T02:00:00Z", timezone: "Asia/Jakarta", local_date: "2026-12-03" },
  counts: { due: items.filter((i) => i.state === "due").length, scheduled: items.filter((i) => i.state === "scheduled").length, cleared: 0 },
  items, ...over,
} as ReviewQueueResponse);

describe("review queue rows", () => {
  it("say when each question comes back", () => {
    expect(whenLabel({ state: "due", due_in_days: -3 })).toBe("Today");
    expect(whenLabel({ state: "scheduled", due_in_days: 1 })).toBe("Tomorrow");
    expect(whenLabel({ state: "scheduled", due_in_days: 4 })).toBe("In 4 days");
    expect(whenLabel({ state: "cleared", due_in_days: null })).toBe("Cleared");
  });
  it("say why each question is back", () => {
    expect(whyLine("gave_up")).toBe("You used Show me how");
    expect(whyLine("checkpoint_incorrect")).toBe("Missed in a checkpoint");
    expect(whyLine(null)).toBe("Worth another go");
  });
  it("show the server's step, and every step once cleared", () => {
    expect(rowFromApi(item({ step: 2 }), 3)).toMatchObject({ key: "g1-l4-001", title: "Acute and obtuse expressions", step: 2, when: "Today" });
    expect(rowFromApi(item({ state: "cleared", step: 3 }), 3).step).toBe(4);
  });
  it("draw the ladder from the server's schedule, not the prototype's five steps", () => {
    expect(ladderFor(3)).toEqual([["Step 1", "2 to 4 days"], ["Step 2", "7 days"], ["Step 3", "14 days"]]);
  });
  it("split due and scheduled rows and add the cleared list", () => {
    const active = queue([item(), item({ question_key: "q2", state: "scheduled", due_in_days: 3, step: 2 })]);
    const cleared = queue([item({ question_key: "q3", state: "cleared", step: 3 })], { state: "cleared" });
    const rows = reviewRowsFromApi(active, cleared);
    expect(rows.ready.map((r) => r.key)).toEqual(["g1-l4-001"]);
    expect(rows.later.map((r) => r.key)).toEqual(["q2"]);
    expect(rows.cleared.map((r) => r.key)).toEqual(["q3"]);
    expect(rows.nextBack).toBe("in 3 days");
    expect(rows.stageCount).toBe(3);
  });
  it("carry nothing a learner could mark themselves with", () => {
    const json = JSON.stringify(reviewRowsFromApi(queue([item()]), null));
    expect(json).not.toMatch(/canonical|accepted_answers|solution|stem/);
  });
  it("start with the lesson holding the oldest due question", () => {
    expect(firstDueLesson(queue([item({ state: "scheduled", lesson_key: "x" }), item({ lesson_key: "g1-lesson-02" })]))).toBe("g1-lesson-02");
    expect(firstDueLesson(queue([]))).toBeNull();
    expect(firstDueLesson(null)).toBeNull();
  });
  it("count today's reviews from the queue, else the learning home", () => {
    expect(dueCount(queue([item(), item({ question_key: "q2" })]), 9)).toBe(2);
    expect(dueCount(null, 9)).toBe(9);
    expect(nextBackFrom([])).toBeNull();
  });
});
