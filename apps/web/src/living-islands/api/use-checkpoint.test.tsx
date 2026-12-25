import { act, renderHook, waitFor } from "@testing-library/react";
import { useMemo } from "react";
import { describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import type { NextQuestionResponse } from "@/lib/api/practice";

import { checkpointStartError, useCheckpoint, type CheckpointApi } from "./use-checkpoint";

const text = (t: string) => [{ type: "text", text: t }];
const session = (over: Partial<NextQuestionResponse["session"]> = {}) => ({
  session_id: "cp-1", mode: "checkpoint", status: "active", question_count: 2, assigned_count: 1, resolved_count: 0,
  correct_count: 0, incorrect_count: 0, gave_up_count: 0, lesson_key: null, unit_key: "g3-sec1-n1", development_drafts: true, ...over,
}) as NextQuestionResponse["session"];

function question(key: string, position: number, outcome: string): NextQuestionResponse {
  return {
    status: "active", position, stage: "core", selection_reason: "checkpoint_pool", attempt_count: 0, highest_hint_stage: 0, solution_available: false, unlocked_hints: [],
    session: session({ resolved_count: position - 1 }),
    question: {
      stable_key: key, revision: 1, title: `Question ${key}`, difficulty: 2, calculator_allowed: false, total_marks: 1, primary_outcome: outcome, source_status: "draft",
      stem: text("Stem"), assets: [],
      parts: [{ position: 1, label: null, prompt: text("a"), marks: 1, response_type: "numeric", input_placeholder: "" }],
    },
  } as unknown as NextQuestionResponse;
}
const completed = { status: "completed", position: null, question: null, attempt_count: 0, highest_hint_stage: 0, solution_available: false, unlocked_hints: [], stage: "core", selection_reason: null, session: session({ status: "completed", resolved_count: 2, correct_count: 2 }) } as unknown as NextQuestionResponse;

function fakeApi(state: "passed" | "available" = "passed", over: Partial<CheckpointApi> = {}): CheckpointApi {
  const queue = [question("c1", 1, "1.1"), question("c2", 2, "1.2"), completed];
  return {
    getNextQuestion: vi.fn(async () => queue[0]!),
    getPracticeSession: vi.fn(async () => session({ status: "completed", resolved_count: 2, correct_count: state === "passed" ? 2 : 1 })),
    submitAttempt: vi.fn(async (_s, _k, _r, answers: Record<string, string>) => {
      if (answers["1"] === "x") return { attempt_number: 1, correct: false, format_error: true, marks_available: 1, marks_awarded: 0, parts: [{ position: 1, correct: false, error: "Type a number.", marks_available: 1, marks_awarded: 0 }], question_finished: false, solution_available: false };
      queue.shift();
      const correct = answers["1"] === "7";
      return { attempt_number: 1, correct, format_error: false, marks_available: 1, marks_awarded: correct ? 1 : 0, parts: [{ position: 1, correct, error: null, marks_available: 1, marks_awarded: correct ? 1 : 0 }], question_finished: true, solution_available: false };
    }),
    revealHint: vi.fn(),
    giveUp: vi.fn(),
    getProgress: vi.fn(async () => ({ checkpoints: [{ unit_key: "g3-sec1-n1", course_key: "g3-sec1-math", state, last_percentage: state === "passed" ? 100 : 50, passing_percentage: 70, question_count: 2, available: true, last_session_id: "cp-1" }] })),
    createCheckpointSession: vi.fn(async () => ({ session_id: "cp-2" })),
    ...over,
  } as unknown as CheckpointApi;
}

/* one stable fake per test: a new object each render would reload the paper every time */
function render(api: CheckpointApi) {
  return renderHook(() => useCheckpoint("cp-1", "g3-sec1-n1", useMemo(() => api, [])));
}

describe("useCheckpoint", () => {
  it("locks in each answer once, moves on, and reads pass or fail from the server", async () => {
    const api = fakeApi("passed");
    const { result } = render(api);
    await waitFor(() => expect(result.current.practice.question?.key).toBe("c1"));
    await act(async () => { await result.current.lock(["7"]); });
    expect(api.submitAttempt).toHaveBeenCalledWith("cp-1", "c1", 1, { "1": "7" });
    await waitFor(() => expect(result.current.practice.question?.key).toBe("c2"));
    await act(async () => { await result.current.lock(["3"]); });
    await waitFor(() => expect(result.current.outcome).toEqual({ state: "passed", lastPct: 100, passingPct: 70, sessionPassed: true }));
    expect(result.current.rows.map((r) => [r.key, r.right, r.outcome])).toEqual([["c1", true, "1.1"], ["c2", false, "1.2"]]);
    expect(api.revealHint).not.toHaveBeenCalled();
  });

  it("reopening an old failed try lists every question from the server and still says it was not passed", async () => {
    const row = (position: number, key: string, status: "correct" | "incorrect") => ({ position, stable_key: key, title: `Question ${key}`, outcome_code: `1.${position}`, status, marks_awarded: status === "correct" ? 1 : 0, marks_available: 1, incorrect_attempts: status === "correct" ? 0 : 1, highest_hint_stage: 0, seconds: 12 });
    const api = fakeApi("passed", {
      getNextQuestion: vi.fn(async () => completed),
      getPracticeSession: vi.fn(async () => ({ ...session({ status: "completed", resolved_count: 2, correct_count: 1 }), questions: [row(1, "c1", "incorrect"), row(2, "c2", "correct")] })),
    } as Partial<CheckpointApi>);
    const { result } = render(api);
    await waitFor(() => expect(result.current.outcome).toMatchObject({ state: "passed", sessionPassed: false }));
    expect(result.current.rows.map((r) => [r.position, r.key, r.right, r.outcome])).toEqual([[1, "c1", false, "1.1"], [2, "c2", true, "1.2"]]);
  });

  it("asks for an answer before locking in, and keeps a badly formatted one without counting it", async () => {
    const api = fakeApi();
    const { result } = render(api);
    await waitFor(() => expect(result.current.practice.question).not.toBeNull());
    await act(async () => { await result.current.lock(["  "]); });
    expect(api.submitAttempt).not.toHaveBeenCalled();
    expect(result.current.message).toMatch(/Type an answer first/);
    let moved = true;
    await act(async () => { moved = await result.current.lock(["x"]); });
    expect(moved).toBe(false);
    expect(result.current.message).toBe("Type a number.");
    expect(result.current.practice.question?.key).toBe("c1");
    expect(result.current.rows).toEqual([]);
  });

  it("reports a fail from the server, and a retake starts a new session", async () => {
    const api = fakeApi("available");
    const { result } = render(api);
    await waitFor(() => expect(result.current.practice.question).not.toBeNull());
    await act(async () => { await result.current.lock(["7"]); });
    await waitFor(() => expect(result.current.practice.question?.key).toBe("c2"));
    await act(async () => { await result.current.lock(["1"]); });
    await waitFor(() => expect(result.current.outcome?.state).toBe("available"));
    let id: string | null = null;
    await act(async () => { id = await result.current.retake(); });
    expect(id).toBe("cp-2");
    expect(api.createCheckpointSession).toHaveBeenCalledWith("g3-sec1-n1");
  });

  it("says why a checkpoint cannot start", () => {
    expect(checkpointStartError(new ApiRequestError("x", 409, "checkpoint_locked", "r"))).toMatch(/Learned first/);
    expect(checkpointStartError(new ApiRequestError("x", 409, "checkpoint_already_passed", "r"))).toMatch(/already passed/);
  });
});
