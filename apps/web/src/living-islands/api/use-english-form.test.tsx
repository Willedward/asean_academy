import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useEnglishForm, type EnglishFormApi } from "./use-english-form";

type Session = { resolved_count: number; passed: boolean | null };
const turn = (key: string | null, type = "vocabulary_in_context") => ({
  status: key ? "active" : "completed", position: key ? 1 : null, session: { resolved_count: 0, passed: key ? null : true },
  question: key ? { stable_key: key, revision: 4, title: key, question_type: type, instructions: "", passage: null, word_bank: null, parts: [1, 2].map((position) => ({ position, prompt: "p", response_type: "single_choice", options: [] })) } : null,
});
const fake = (next: unknown, submit: unknown = vi.fn(async () => ({}))) => ({ next, submit }) as unknown as EnglishFormApi<Session>;
async function open(api: EnglishFormApi<Session>) {
  const h = renderHook(() => useEnglishForm("s1", api));
  await waitFor(() => expect(h.result.current.current ?? h.result.current.error).not.toBeNull());
  return h.result;
}
const fill = (r: { current: ReturnType<typeof useEnglishForm<Session>> }) => act(() => { r.current.answer(1, "a"); r.current.answer(2, "b"); });

describe("useEnglishForm", () => {
  beforeEach(() => { window.localStorage.clear(); });
  it("keeps parts picked in an unsent question after a refresh, and forgets them once it is sent", async () => {
    const first = await open(fake(vi.fn(async () => turn("q1"))));
    act(() => first.current.answer(1, "a"));
    /* a refresh: the server sends the same question again */
    const again = await open(fake(vi.fn(async () => turn("q1"))));
    expect(again.current.answers).toEqual({ "1": "a" });
    act(() => again.current.answer(2, "b"));
    const api = fake(vi.fn().mockResolvedValueOnce(turn("q1")).mockResolvedValue(turn("q2")));
    const r = await open(api);
    expect(r.current.ready).toBe(true);
    await act(() => r.current.submit());
    expect(r.current.answers).toEqual({});
    expect(window.localStorage.getItem("nextscholar:english-test-draft:s1")).toBeNull();
    /* a different question (or a new revision of it) never gets another question's picks */
    const other = await open(fake(vi.fn(async () => ({ ...turn("q1"), question: { ...turn("q1").question!, revision: 5 } }))));
    expect(other.current.answers).toEqual({});
  });
  it("needs every part, sends the revision, then shows the server's next question", async () => {
    const api = fake(vi.fn().mockResolvedValueOnce(turn("q1")).mockResolvedValue(turn("q2"))), r = await open(api);
    act(() => r.current.answer(1, "a"));
    expect(r.current.ready).toBe(false);
    fill(r);
    await act(() => r.current.submit());
    expect(api.submit).toHaveBeenCalledWith("s1", "q1", 4, { "1": "a", "2": "b" });
    expect(r.current.question?.stable_key).toBe("q2");
    expect(r.current.answers).toEqual({});
  });
  it("finishes on the server's session, and opens a finished one on its result", async () => {
    const r = await open(fake(vi.fn().mockResolvedValueOnce(turn("q1")).mockResolvedValue(turn(null))));
    fill(r);
    await act(() => r.current.submit());
    expect(r.current).toMatchObject({ finished: true, question: null, current: { session: { passed: true } } });
    expect((await open(fake(vi.fn(async () => turn(null))))).current.finished).toBe(true);
  });
  it("keeps the answer when saving fails, and sends a double tap once", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValue({});
    const r = await open(fake(vi.fn().mockResolvedValueOnce(turn("q1")).mockResolvedValue(turn("q2")), submit));
    fill(r);
    await act(() => r.current.submit());
    expect(r.current).toMatchObject({ error: "Offline", ready: true, answers: { "1": "a", "2": "b" } });
    await act(async () => { await Promise.all([r.current.submit(), r.current.submit()]); });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(r.current.question?.stable_key).toBe("q2");
  });
  it("never sends a saved answer again when the next question does not load", async () => {
    const submit = vi.fn(async () => ({}));
    const r = await open(fake(vi.fn().mockResolvedValueOnce(turn("q1")).mockRejectedValueOnce(new Error("x")).mockResolvedValue(turn("q2")), submit));
    fill(r);
    await act(() => r.current.submit());
    expect(r.current).toMatchObject({ saved: true, ready: false });
    expect(r.current.error).toMatch(/saved/);
    await act(() => r.current.submit());
    expect(submit).toHaveBeenCalledTimes(1);
    await act(() => r.current.reload());
    expect(r.current).toMatchObject({ error: null, saved: false });
    expect(r.current.question?.stable_key).toBe("q2");
  });
  it("moves a bank word instead of using it twice", async () => {
    const r = await open(fake(vi.fn(async () => turn("q1", "banked_cloze"))));
    act(() => r.current.answer(1, "W"));
    act(() => r.current.answer(2, "W"));
    expect(r.current.answers).toEqual({ "2": "W" });
  });
});
