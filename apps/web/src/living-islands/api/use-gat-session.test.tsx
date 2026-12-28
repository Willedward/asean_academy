import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";
import type { gatLiveRequest, gatRequest, GatForms, GatProgress, GatResult, GatSession, GatSetResult, GatSetSession } from "@/lib/api/gat-preview";
import { familyLabel, gatHomeFromApi, gatLiveHomeFromApi, gatResultFromApi, gatTestFromApi } from "./gat";
import { GAT_NOT_FOUND, useGatSession } from "./use-gat-session";

const result: GatResult = {
  session_id: "s1", purpose: "baseline", form_key: "f", form_revision: 1, submitted_at: "2026-12-03T00:05:00Z", timed_out: false, development_preview: true,
  score: 2, max_score: 3, percentage: 66.67, answered: 2, unanswered: 0,
  families: [{ family: "gat-family-1", score: 2, max_score: 2 }, { family: "gat-family-2", score: 0, max_score: 1 }],
};
const item = (position: number, saved: string | null) => ({
  position, question_key: `q${position}`, question_revision: 1, family: "gat-family-1", prompt: `Item ${position}`, marks: 1,
  choices: [{ key: "A", text: "First" }, { key: "B", text: "Second" }], saved_choice: saved, saved_at: null,
});
const session = (over: Partial<GatSession> = {}): GatSession => ({
  session_id: "s1", subject: "GAT", development_preview: true, form_key: "f", form_revision: 1, purpose: "baseline", title: "Synthetic baseline", instructions: "Choose one.",
  status: "in_progress", started_at: "2026-12-03T00:00:00Z", server_time: "2026-12-03T00:01:00Z", deadline_at: "2026-12-03T00:10:00Z", expired: false, response_revision: 0, result: null,
  items: [item(2, null), item(1, null)], ...over,
});

/** A fake server: GET answers `state.current`; PUT and POST run the handlers. */
function server(first: GatSession, put: () => Promise<unknown> = async () => ({}), post: () => Promise<unknown> = async () => result) {
  const state = { current: first };
  const request = vi.fn(async (_path: string, method = "GET", _body?: unknown, _key?: string) => {
    void _body; void _key;
    return method === "GET" ? state.current : method === "PUT" ? put() : post();
  });
  const calls = (method: string) => request.mock.calls.filter((c) => c[1] === method);
  return { state, request: request as unknown as typeof gatRequest, calls };
}
const opened = async (s: ReturnType<typeof server>) => {
  const h = renderHook(() => useGatSession("s1", "preview", s.request));
  await waitFor(() => expect(h.result.current.busy).toBe(false));
  return h;
};

afterEach(cleanup);

describe("useGatSession", () => {
  it("counts down from the server's deadline, not the device's clock", async () => {
    const h = await opened(server(session()));
    expect(h.result.current.seconds).toBeGreaterThan(530);
    expect(h.result.current.seconds).toBeLessThanOrEqual(540);
    expect(h.result.current.test?.items.map((i) => i.position)).toEqual([1, 2]);
  });

  it("saves a choice against the revision it saw, then shows what the server has", async () => {
    const s = server(session({ response_revision: 4 }), async () => { s.state.current = session({ response_revision: 5, items: [item(1, "B"), item(2, null)] }); return {}; });
    const h = await opened(s);
    act(() => h.result.current.choose(1, "B"));
    expect(h.result.current.pending).toEqual({ position: 1, choice: "B" });
    await waitFor(() => expect(h.result.current.pending).toBeNull());
    expect(s.calls("PUT")[0]).toEqual(["sessions/s1/responses/1", "PUT", { choice: "B", expected_revision: 4 }, expect.any(String)]);
    expect(h.result.current.test?.items[0]!.saved).toBe("B");
  });

  it("offline: nothing else can change, and saving again sends exactly the same request", async () => {
    let online = false;
    const s = server(session(), async () => { if (!online) throw new TypeError("offline"); s.state.current = session({ response_revision: 1, items: [item(1, "A"), item(2, null)] }); return {}; });
    const h = await opened(s);
    act(() => h.result.current.choose(1, "A"));
    await waitFor(() => expect(h.result.current.error).toMatch(/connection/));
    act(() => { h.result.current.choose(2, "B"); h.result.current.submit(); });
    expect(s.calls("PUT")).toHaveLength(1);
    expect(s.calls("POST")).toHaveLength(0);
    online = true;
    act(() => h.result.current.retrySave());
    await waitFor(() => expect(h.result.current.pending).toBeNull());
    expect(s.calls("PUT")[1]).toEqual(s.calls("PUT")[0]);
  });

  it("another device changed the answers: load them, and drop the unconfirmed choice", async () => {
    const s = server(session(), async () => { throw new ApiRequestError("Answers changed.", 409, "gat_response_conflict"); });
    const h = await opened(s);
    act(() => h.result.current.choose(1, "B"));
    await waitFor(() => expect(h.result.current.conflict).toBe(true));
    act(() => h.result.current.retrySave());
    expect(s.calls("PUT")).toHaveLength(1);
    s.state.current = session({ response_revision: 7, items: [item(1, "A"), item(2, null)] });
    act(() => h.result.current.reload());
    await waitFor(() => expect(h.result.current.conflict).toBe(false));
    expect(h.result.current.pending).toBeNull();
    expect(h.result.current.test?.items[0]!.saved).toBe("A");
  });

  it("no choice is sent after time is up; handing in still works", async () => {
    const s = server(session({ server_time: "2026-12-03T00:11:00Z", expired: true }));
    const h = await opened(s);
    expect(h.result.current.seconds).toBe(0);
    act(() => h.result.current.choose(1, "A"));
    expect(s.calls("PUT")).toHaveLength(0);
    act(() => h.result.current.submit());
    await waitFor(() => expect(h.result.current.result?.score).toBe(2));
  });

  it("a hand-in that fails can be tried again, and is sent once at a time", async () => {
    let n = 0;
    const s = server(session(), undefined, async () => { n += 1; if (n === 1) throw new TypeError("lost"); return result; });
    const h = await opened(s);
    act(() => { h.result.current.submit(); h.result.current.submit(); });
    await waitFor(() => expect(h.result.current.error).not.toBeNull());
    expect(h.result.current.submitting).toBe(true);
    expect(s.calls("POST")).toHaveLength(1);
    act(() => h.result.current.submit());
    await waitFor(() => expect(h.result.current.result).not.toBeNull());
    expect(h.result.current.submitting).toBe(false);
  });

  it("says so when the test is not this learner's", async () => {
    const request = vi.fn(async () => { throw new ApiRequestError("x", 404, "gat_session_not_found"); }) as unknown as typeof gatRequest;
    const h = renderHook(() => useGatSession("s1", "preview", request));
    await waitFor(() => expect(h.result.current.error).toBe(GAT_NOT_FOUND));
    expect(h.result.current.test).toBeNull();
  });
});

describe("GAT adapters", () => {
  it("map only what is drawn: no family, key or revision a learner could use", () => {
    expect(gatTestFromApi(session()).items[0]).toEqual({ position: 1, marks: 1, prompt: "Item 1", choices: [{ key: "A", text: "First" }, { key: "B", text: "Second" }], saved: null });
  });
  it("put the weakest question type first", () => {
    expect(gatResultFromApi(result).families.map((f) => f.label)).toEqual(["Family 2", "Family 1"]);
    expect(familyLabel("odd-one-out")).toBe("Odd one out");
  });
  it("follow the server's rules for starting, continuing and single-attempt tests", () => {
    const form = (purpose: "practice" | "baseline" | "endline") => ({ form_key: purpose, purpose, title: purpose, question_count: 2, duration_seconds: 600 });
    const forms: GatForms = { forms: [form("baseline"), form("endline"), form("practice")], release_authorized: false, development_preview: true };
    const taken = (id: string, purpose: "practice" | "baseline", done: boolean, started_at: string) => ({ session_id: id, purpose, status: done ? "submitted" as const : "in_progress" as const, started_at, deadline_at: started_at, result: done ? result : null });
    const progress = (sessions: GatProgress["sessions"]): GatProgress => ({ subject: "GAT", development_preview: true, sessions });
    const sessions = progress([taken("a", "baseline", true, "2026-12-01T18:00:00Z"), taken("b", "practice", false, "2026-12-03T00:00:00Z")]);
    const before = Date.parse("2026-12-02T23:59:00Z");
    const home = gatHomeFromApi(forms, sessions, before);
    expect(home.forms.map((f) => f.action)).toEqual(["See result", "Start", "Continue"]);
    expect(home.sessions).toEqual([
      { id: "b", label: "Practice test", startedOn: "3 December", score: null, timeUp: false },
      { id: "a", label: "First test", startedOn: "2 December", score: "2 of 3", timeUp: false },
    ]);
    /* past its deadline the open test is marked when opened: it offers its result, not "Continue" */
    const late = gatHomeFromApi(forms, sessions, Date.parse("2026-12-03T00:00:01Z"));
    expect(late.forms.map((f) => f.action)).toEqual(["See result", "Start", "See result"]);
    expect(late.sessions[0]).toMatchObject({ id: "b", timeUp: true });
    expect(gatHomeFromApi(forms, progress([taken("c", "practice", true, "2026-12-01T00:00:00Z")])).forms[2]!.action).toBe("Start");
  });
});

describe("the real GAT", () => {
  const set: GatSetSession = {
    session_id: "s1", title: "Set 1", instructions: "Choose one.", is_retake: false, status: "in_progress", started_at: "2026-12-03T00:00:00Z",
    server_time: "2026-12-03T00:01:00Z", deadline_at: "2026-12-03T00:10:00Z", expired: false, response_revision: 0, result: null,
    items: [{ position: 1, prompt: "Which tile?", marks: 1, picture: { url: "/p/1", alt_text: "Nine shapes." }, saved_choice: null, choices: [{ key: "A", text: "One dot", picture_url: "/p/a" }, { key: "B", text: "Two", picture_url: null }] }],
  };
  const setResult: GatSetResult = {
    session_id: "s1", title: "Set 1", is_retake: true, submitted_at: "2026-12-03T00:05:00Z", timed_out: false, score: 1, max_score: 2, percentage: 50, answered: 2, unanswered: 0,
    types: [{ type_key: "gat-type-a", name: "Shapes", score: 1, max_score: 1 }, { type_key: "gat-type-b", name: "Numbers", score: 0, max_score: 1 }],
  };

  it("uses the learner routes, with pictures and the server's names for the types", async () => {
    const calls: string[] = [];
    const request = (async (path: string, method = "GET") => { calls.push(`${method} ${path}`); return method === "POST" ? setResult : set; }) as typeof gatLiveRequest;
    const h = renderHook(() => useGatSession("s1", "live", request));
    await waitFor(() => expect(h.result.current.busy).toBe(false));
    const item = h.result.current.test!.items[0]!;
    expect(item.picture).toEqual({ src: "/p/1", alt: "Nine shapes." });
    expect(item.choices).toEqual([{ key: "A", text: "One dot", picture: "/p/a" }, { key: "B", text: "Two", picture: null }]);
    act(() => h.result.current.submit());
    await waitFor(() => expect(h.result.current.result).not.toBeNull());
    expect(h.result.current.result).toMatchObject({ score: 1, max: 2, retake: true, families: [{ label: "Numbers" }, { label: "Shapes" }] });
    expect(calls).toEqual(["GET test-sessions/s1", "POST test-sessions/s1/submit"]);
  });

  it("offers the next set, says when it is a retake, and lists practice by type", () => {
    const next = { title: "Set 2", question_count: 30, duration_seconds: 1080, is_retake: false };
    const offer = { available: true, open_session_id: null, sets_total: 5, sets_taken: 1, next_set: next, practice_types: [{ type_key: "gat-type-a", name: "Shapes", question_count: 12 }] };
    const home = gatLiveHomeFromApi(offer, { sessions: [] });
    expect(home.forms).toEqual([{ key: "next", title: "Set 2", questions: 30, minutes: 18, action: "Start", note: "1 of 5 tests taken. Each one has different questions." }]);
    expect(home.practice).toEqual([{ key: "gat-type-a", label: "Shapes", questions: 12 }]);
    expect(gatLiveHomeFromApi({ ...offer, next_set: { ...next, is_retake: true } }, { sessions: [] }).forms[0]!.note).toMatch(/retake/);
    const open = { session_id: "s1", title: "Set 1", is_retake: false, status: "in_progress" as const, started_at: "2026-12-03T00:00:00Z", deadline_at: "2026-12-03T00:10:00Z", result: null };
    expect(gatLiveHomeFromApi(offer, { sessions: [open] }, Date.parse("2026-12-03T00:05:00Z")).forms[0]).toMatchObject({ title: "Set 1", action: "Continue" });
    const late = gatLiveHomeFromApi(offer, { sessions: [open] }, Date.parse("2026-12-03T00:10:00Z"));
    expect(late.forms[0]).toMatchObject({ title: "Set 1", action: "See result" });
    expect(late.sessions[0]).toMatchObject({ timeUp: true, score: null });
  });
});
