import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ApiDiagnosticResult, ApiDiagnosticSession } from "./readiness";
import { useLiveReadiness, type ReadinessApi } from "./use-live-readiness";

const text = (t: string) => [{ type: "text", text: t }];
const item = (position: number) => ({
  position, outcome_code: `1.${position}`, weight: 1, saved_answers: null, saved_at: null,
  question: { stable_key: `q${position}`, revision: 1, title: `Q${position}`, difficulty: 1, calculator_allowed: false, total_marks: 1, stem: text("Stem"), assets: [], parts: [{ position: 1, label: null, prompt: text("P"), marks: 1, response_type: "numeric", input_placeholder: "" }] },
});
const session = { session_id: "s1", purpose: "baseline", state: "in_progress", form_key: "f", form_revision: 1, title: "Readiness check", instructions: "", estimated_minutes: 60, started_at: "", submitted_at: null, items: [item(1), item(2)] } as unknown as ApiDiagnosticSession;
const result = { session_id: "s1", purpose: "baseline", band: "ahead", score: 2, max_score: 2, percentage: 100, outcome_scores: [], topic_scores: [], recommendations: [], strengths: [], priorities: [] } as unknown as ApiDiagnosticResult;

function setup(api: Partial<ReadinessApi> = {}) {
  const full: ReadinessApi = { save: vi.fn(async () => undefined), submit: vi.fn(async () => result), ...api };
  return { api: full, hook: renderHook(() => useLiveReadiness(session, null, [], full)) };
}
const answer = (hook: ReturnType<typeof setup>["hook"], k: number, v: string) => {
  const run = hook.result.current.run;
  act(() => hook.result.current.setRun({ ...run, ans: run.ans.map((a, i) => (i === k ? [v] : a)) }));
};

describe("useLiveReadiness", () => {
  it("saves a question when the learner leaves it, once, keyed by part position", async () => {
    const { api, hook } = setup();
    expect(hook.result.current.run.step).toBe("q");
    answer(hook, 0, "7");
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 1 }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith("s1", 1, { "1": "7" }));
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 0 }));
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 1 }));
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(1));
  });

  it("stays on a question whose answer the server refuses, with the message, and moves on once it saves", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("Enter a number, decimal or fraction.")).mockResolvedValue(undefined);
    const { hook } = setup({ save });
    answer(hook, 0, "abc");
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 1 }));
    await waitFor(() => expect(hook.result.current.saveError).toBe("Enter a number, decimal or fraction."));
    expect(hook.result.current.run.n).toBe(0);
    expect(hook.result.current.run.ans[0]).toEqual(["abc"]);
    answer(hook, 0, "7");
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 1 }));
    await waitFor(() => expect(hook.result.current.run.n).toBe(1));
    expect(hook.result.current.saveError).toBeNull();
  });

  it("ignores a second Save and next while the first save is in flight", async () => {
    let done = () => {};
    const save = vi.fn(() => new Promise<void>((r) => { done = r; }));
    const { hook } = setup({ save });
    answer(hook, 0, "7");
    const run = hook.result.current.run;
    act(() => hook.result.current.setRun({ ...run, n: 1 }));
    act(() => hook.result.current.setRun({ ...run, n: 1 }));
    expect(hook.result.current.saving).toBe(true);
    await act(async () => done());
    await waitFor(() => expect(hook.result.current.run.n).toBe(1));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("Skip keeps an answer the server already has", async () => {
    const saved = { ...session, items: [{ ...item(1), saved_answers: { "1": "10" }, saved_at: "x" }, item(2)] } as unknown as ApiDiagnosticSession;
    const api: ReadinessApi = { save: vi.fn(async () => undefined), submit: vi.fn(async () => result) };
    const hook = renderHook(() => useLiveReadiness(saved, null, [], api));
    act(() => hook.result.current.setRun({ ...hook.result.current.run, step: "q", n: 0 }));
    const run = hook.result.current.run;
    act(() => hook.result.current.setRun({ ...run, n: 1, ans: run.ans.map((a, i) => (i === 0 ? [""] : a)) }));
    await waitFor(() => expect(hook.result.current.run.n).toBe(1));
    expect(hook.result.current.run.ans[0]).toEqual(["10"]);
    expect(api.save).not.toHaveBeenCalled();
  });

  it("the X saves the open question before leaving", async () => {
    const { api, hook } = setup();
    answer(hook, 0, "7");
    let ok = false;
    await act(async () => { ok = await hook.result.current.saveOpen(); });
    expect(ok).toBe(true);
    expect(api.save).toHaveBeenCalledWith("s1", 1, { "1": "7" });
  });

  it("does not save an empty answer", async () => {
    const { api, hook } = setup();
    act(() => hook.result.current.setRun({ ...hook.result.current.run, n: 1 }));
    await new Promise((r) => setTimeout(r, 0));
    expect(api.save).not.toHaveBeenCalled();
  });

  it("submits: saves what is left, then shows the server's report", async () => {
    const { api, hook } = setup();
    answer(hook, 0, "1");
    answer(hook, 1, "2");
    act(() => hook.result.current.submit());
    expect(hook.result.current.run.step).toBe("marking");
    await waitFor(() => expect(hook.result.current.run.step).toBe("result"));
    expect(api.save).toHaveBeenCalledTimes(2);
    expect(api.submit).toHaveBeenCalledWith("s1");
    expect(hook.result.current.run.first).toMatchObject({ band: "ahead", pct: 100 });
  });

  it("goes back to the review with a message when the submit fails", async () => {
    const { hook } = setup({ submit: vi.fn(async () => { throw new Error("Answer every question before submitting the readiness check."); }) });
    act(() => hook.result.current.submit());
    await waitFor(() => expect(hook.result.current.run.step).toBe("review"));
    expect(hook.result.current.submitError).toBe("Answer every question before submitting the readiness check. Your answers are saved.");
  });
});
