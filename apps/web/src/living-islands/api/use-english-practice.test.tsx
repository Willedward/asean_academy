import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useEnglishPractice, type EnglishPracticeApi } from "./use-english-practice";

const question = (key: string, type = "vocabulary_in_context") => ({
  stable_key: key, revision: 4, title: key, question_type: type, instructions: "", passage: null, word_bank: null,
  parts: [1, 2].map((position) => ({ position, prompt: "p", response_type: "single_choice", options: [{ key: "a", text: "A" }, { key: "b", text: "B" }] })),
});
const turn = (key: string | null, type?: string) => ({ status: key ? "active" : "completed", position: key ? 1 : null, question: key ? question(key, type) : null, session: { correct_count: 1, question_count: 2, resolved_count: 0, lesson_key: "e1-l1" } });
const result = (ok: boolean) => ({
  attempt_id: "at-1", correct: ok, correct_parts: ok ? 2 : 1, total_parts: 2, needs_error_classification: !ok, retry_queued: false,
  parts: [{ position: 1, correct: true, error: null, feedback: "Yes" }, { position: 2, correct: ok, error: null, feedback: "Look again" }],
});
function fake(over: Record<string, unknown> = {}) {
  return {
    next: vi.fn().mockResolvedValueOnce(turn("q1")).mockResolvedValueOnce(turn("q2")).mockResolvedValue(turn(null)),
    submit: vi.fn(async () => result(false)),
    hint: vi.fn(async () => ({ question_key: "q1", parts: ["h1", "h2"], hint_used: true })),
    classify: vi.fn(async () => undefined),
    ...over,
  } as unknown as EnglishPracticeApi;
}
async function open(api: EnglishPracticeApi) {
  const h = renderHook(() => useEnglishPractice("s1", api));
  await waitFor(() => expect(h.result.current.question).not.toBeNull());
  return h.result;
}

describe("useEnglishPractice", () => {
  beforeEach(() => { window.localStorage.clear(); });
  it("after a refresh, shows the wrong answer's feedback and asks what went wrong again", async () => {
    const r = await open(fake());
    act(() => { r.current.answer(1, "a"); r.current.answer(2, "a"); });
    await act(() => r.current.check());
    /* a refresh: the server would now give q2, but the step for q1 is not done */
    const api = fake();
    const h = renderHook(() => useEnglishPractice("s1", api));
    await waitFor(() => expect(h.result.current.verdict).not.toBeNull());
    expect(api.next).not.toHaveBeenCalled();
    expect(h.result.current).toMatchObject({ question: { stable_key: "q1" }, answers: { "1": "a", "2": "a" }, canContinue: false });
    await act(() => h.result.current.classify("missed_clue"));
    expect(api.classify).toHaveBeenCalledWith("at-1", "missed_clue");
    expect(window.localStorage.getItem("nextscholar:english-practice-pending:s1")).toBeNull();
    await act(() => h.result.current.next());
    expect(h.result.current.question?.stable_key).toBe("q1");
    expect(h.result.current.verdict).toBeNull();
  });
  it("needs every part, sends the revision, and shows the server's verdict", async () => {
    const api = fake(), r = await open(api);
    act(() => r.current.answer(1, "a"));
    expect(r.current.ready).toBe(false);
    act(() => r.current.answer(2, "a"));
    await act(() => r.current.check());
    expect(api.submit).toHaveBeenCalledWith("s1", "q1", 4, { "1": "a", "2": "a" });
    expect(r.current.verdict).toMatchObject({ right: false, got: 1, total: 2, classify: true });
    expect(r.current.verdict!.parts[1]).toEqual({ position: 2, right: false, text: "Look again" });
  });
  it("asks for the mistake before the next question", async () => {
    const api = fake(), r = await open(api);
    act(() => { r.current.answer(1, "a"); r.current.answer(2, "a"); });
    await act(() => r.current.check());
    expect(r.current.canContinue).toBe(false);
    await act(() => r.current.classify("missed_clue"));
    expect(api.classify).toHaveBeenCalledWith("at-1", "missed_clue");
    expect(r.current.canContinue).toBe(true);
    await act(() => r.current.next());
    expect(r.current.question?.stable_key).toBe("q2");
    expect(r.current.answers).toEqual({});
    await act(() => r.current.next());
    expect(r.current.finished).toBe(true);
  });
  it("keeps the answer when the check fails, and sends a double tap once", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(result(true));
    const r = await open(fake({ submit }));
    act(() => { r.current.answer(1, "a"); r.current.answer(2, "b"); });
    await act(() => r.current.check());
    expect(r.current.error).toBe("Offline");
    expect(r.current.answers).toEqual({ "1": "a", "2": "b" });
    await act(async () => { await Promise.all([r.current.check(), r.current.check()]); });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(r.current.canContinue).toBe(true);
  });
  it("shows hints by part, and moves a bank word instead of using it twice", async () => {
    const r = await open(fake({ next: vi.fn(async () => turn("q1", "banked_cloze")) }));
    await act(() => r.current.hint());
    expect(r.current.hints).toEqual(["h1", "h2"]);
    act(() => r.current.answer(1, "a"));
    act(() => r.current.answer(2, "a"));
    expect(r.current.answers).toEqual({ "2": "a" });
  });
});
