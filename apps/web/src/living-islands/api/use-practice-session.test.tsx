import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import type { NextQuestionResponse } from "@/lib/api/practice";

import { KEPT, usePracticeSession, type PracticeApi } from "./use-practice-session";

const text = (t: string) => [{ type: "text", text: t }];
const session = (over: Partial<NextQuestionResponse["session"]> = {}) => ({
  session_id: "s-1", mode: "guided_practice", status: "active", question_count: 3, assigned_count: 1, resolved_count: 0,
  correct_count: 0, incorrect_count: 0, gave_up_count: 0, lesson_key: "n1-lesson-01", unit_key: "g3-sec1-n1", development_drafts: true, ...over,
}) as NextQuestionResponse["session"];

function next(key: string, position: number, over: Partial<NextQuestionResponse> = {}): NextQuestionResponse {
  return {
    status: "active", position, stage: "core", selection_reason: "lesson_pool", attempt_count: 0, highest_hint_stage: 0, solution_available: false, unlocked_hints: [],
    session: session(),
    question: {
      stable_key: key, revision: 2, title: `Question ${key}`, difficulty: 2, calculator_allowed: false, total_marks: 2, primary_outcome: "1.1", source_status: "draft",
      stem: text("Stem"), assets: [{ asset_key: "fig", alt_text: "A figure", format: "svg", height: 10, width: 10, kind: "image", path: "x" }],
      parts: [
        { position: 2, label: "b", prompt: text("b"), marks: 1, response_type: "numeric", input_placeholder: "" },
        { position: 1, label: "a", prompt: text("a"), marks: 1, response_type: "numeric", input_placeholder: "" },
      ],
    },
    ...over,
  } as NextQuestionResponse;
}

function fakeApi(over: Partial<PracticeApi> = {}): PracticeApi {
  return {
    getNextQuestion: vi.fn(async () => next("q1", 1)),
    getPracticeSession: vi.fn(async () => session({ status: "completed", resolved_count: 3, correct_count: 2, gave_up_count: 1 })),
    submitAttempt: vi.fn(async (_s, _k, _r, answers: Record<string, string>) => {
      const ok = (pos: string) => answers[pos] === "7";
      const parts = ["1", "2"].map((p) => ({ position: Number(p), correct: ok(p), error: null, marks_available: 1, marks_awarded: ok(p) ? 1 : 0 }));
      const correct = parts.every((p) => p.correct);
      return { attempt_number: 1, correct, format_error: false, marks_available: 2, marks_awarded: parts.filter((p) => p.correct).length, parts, question_finished: correct, solution_available: false };
    }),
    revealHint: vi.fn(async (_s, _k, stage: 1 | 2) => ({ stage, parts: [{ position: 1, content: text(`Hint ${stage}`) }] })),
    giveUp: vi.fn(async () => ({ status: "gave_up", solution: { stable_key: "q1", revision: 2, parts: [{ position: 1, label: "a", canonical_answer: "7", canonical_latex: "7", steps: [{ content: text("a = 7") }] }] } })),
    ...over,
  } as PracticeApi;
}

describe("usePracticeSession", () => {
  it("says a paper that is not yours or does not exist could not be found, in plain words", async () => {
    const api = fakeApi({ getNextQuestion: vi.fn(async () => { throw new ApiRequestError("Practice session was not found.", 404, "practice_session_not_found"); }) });
    const { result } = renderHook(() => usePracticeSession("nope", api));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe("We couldn't find this practice paper. It may be an old link.");
  });

  it("loads the current question without answers, with its place in the paper and its diagrams", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => usePracticeSession("s-1", api));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.question?.key).toBe("q1");
    expect(result.current.question?.parts.map((p) => p.label)).toEqual(["a", "b"]);
    expect(result.current).toMatchObject({ position: 1, total: 3, mode: "guided_practice", hintStage: 0, solutionAvailable: false, completed: false });
    expect(JSON.stringify(result.current.question)).not.toMatch(/canonical|accepted_answers/);
    expect(result.current.assets("fig")).toEqual({ src: "/api/v1/content-assets/question/q1/fig", alt: "A figure" });
  });

  it("sends one attempt for every part, keyed by position, with the question's revision", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => usePracticeSession("s-1", api));
    await waitFor(() => expect(result.current.question).not.toBeNull());
    let r: Awaited<ReturnType<typeof result.current.check>> = null;
    await act(async () => { r = await result.current.check(["7", "3"]); });
    expect(api.submitAttempt).toHaveBeenCalledWith("s-1", "q1", 2, { "1": "7", "2": "3" });
    expect(r).toMatchObject({ right: false, finished: false, parts: [{ right: true }, { right: false }] });
    await act(async () => { r = await result.current.check(["7", "7"]); });
    expect(r).toMatchObject({ right: true, finished: true, marksAwarded: 2 });
  });

  it("opens hints in order and attaches them to the question", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => usePracticeSession("s-1", api));
    await waitFor(() => expect(result.current.question).not.toBeNull());
    await act(async () => { await result.current.hint(); });
    expect(api.revealHint).toHaveBeenLastCalledWith("s-1", "q1", 1);
    expect(result.current.hintStage).toBe(1);
    await act(async () => { await result.current.hint(); });
    expect(api.revealHint).toHaveBeenLastCalledWith("s-1", "q1", 2);
    expect(result.current.question?.parts[0]?.hints?.map((h) => h.stage)).toEqual([1, 2]);
    await act(async () => { await result.current.hint(); });
    expect(api.revealHint).toHaveBeenCalledTimes(2);
  });

  it("restores opened hints and the unlocked solution after a reload", async () => {
    const api = fakeApi({ getNextQuestion: vi.fn(async () => next("q1", 2, { attempt_count: 2, solution_available: true, highest_hint_stage: 1, unlocked_hints: [{ stage: 1, parts: [{ position: 1, content: text("Hint 1") }] }] })) });
    const { result } = renderHook(() => usePracticeSession("s-1", api));
    await waitFor(() => expect(result.current.question).not.toBeNull());
    expect(result.current).toMatchObject({ position: 2, hintStage: 1, solutionAvailable: true, attempts: 2 });
    expect(result.current.question?.parts[0]?.hints).toHaveLength(1);
  });

  it("shows the worked solution once the server releases it, and explains a locked one", async () => {
    const locked = fakeApi({ giveUp: vi.fn(async () => { throw new ApiRequestError("locked", 403, "solution_locked"); }) });
    const a = renderHook(() => usePracticeSession("s-1", locked));
    await waitFor(() => expect(a.result.current.question).not.toBeNull());
    let shown: "shown" | "skipped" | false = "shown";
    await act(async () => { shown = await a.result.current.showSolution(); });
    expect(shown).toBe(false);
    expect(a.result.current.error).toBe("Show me how opens after 2 tries.");

    const ok = fakeApi();
    const b = renderHook(() => usePracticeSession("s-1", ok));
    await waitFor(() => expect(b.result.current.question).not.toBeNull());
    await act(async () => { shown = await b.result.current.showSolution(); });
    expect(shown).toBe("shown");
    expect(b.result.current.solutionShown).toBe(true);
    expect(b.result.current.question?.parts[0]?.solution).toEqual([{ position: 1, content: text("a = 7") }]);
  });

  it("skips without the solution once the free plan's worked solutions are used up", async () => {
    const used = fakeApi({ giveUp: vi.fn(async () => ({ status: "gave_up" as const, solution: null,
      solution_withheld_until: "2026-12-20T17:00:00Z" })) });
    const c = renderHook(() => usePracticeSession("s-1", used));
    await waitFor(() => expect(c.result.current.question).not.toBeNull());
    let outcome: "shown" | "skipped" | false = false;
    await act(async () => { outcome = await c.result.current.showSolution(); });
    expect(outcome).toBe("skipped");
    expect(c.result.current.solutionShown).toBe(false);
    expect(c.result.current.error).toBeNull();
  });

  it("keeps the answer and says so when a check fails, and reloads a stale question", async () => {
    const failing = fakeApi({ submitAttempt: vi.fn(async () => { throw new ApiRequestError("boom", 500, "learning_api_error"); }) });
    const a = renderHook(() => usePracticeSession("s-1", failing));
    await waitFor(() => expect(a.result.current.question).not.toBeNull());
    await act(async () => { await a.result.current.check(["7", "7"]); });
    expect(a.result.current.error).toBe(KEPT);

    const getNext = vi.fn().mockResolvedValueOnce(next("q1", 1)).mockResolvedValueOnce(next("q2", 2));
    const stale = fakeApi({ getNextQuestion: getNext, submitAttempt: vi.fn(async () => { throw new ApiRequestError("moved on", 409, "question_not_current"); }) });
    const b = renderHook(() => usePracticeSession("s-1", stale));
    await waitFor(() => expect(b.result.current.question?.key).toBe("q1"));
    await act(async () => { await b.result.current.check(["7", "7"]); });
    expect(b.result.current.question?.key).toBe("q2");
    expect(b.result.current.error).toBeNull();
  });

  it("moves to the next question and reports the session summary when the paper is done", async () => {
    const getNext = vi.fn().mockResolvedValueOnce(next("q1", 1)).mockResolvedValueOnce({ ...next("q1", 1), status: "completed", question: null, session: session({ status: "completed" }) });
    const api = fakeApi({ getNextQuestion: getNext });
    const { result } = renderHook(() => usePracticeSession("s-1", api));
    await waitFor(() => expect(result.current.question).not.toBeNull());
    await act(async () => { await result.current.next(); });
    expect(result.current.completed).toBe(true);
    expect(result.current.summary).toMatchObject({ correct_count: 2, gave_up_count: 1 });
  });
});
