import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiRequestError } from "@/lib/api/errors";

import type { ApiLesson } from "./content";
import { practiceUnavailable, useLiveLesson, type LessonApi } from "./use-live-lesson";

const lesson = {
  stable_key: "n1-lesson-01",
  development_preview: true,
  practice: { available: false, development_available: true, lesson_key: "n1-lesson-01", question_count: 9 },
} as unknown as ApiLesson;

function fakeApi(over: Partial<LessonApi> = {}): LessonApi {
  return {
    start: vi.fn(async () => ({})),
    sectionProgress: vi.fn(async () => ({ completed_section_keys: ["e1"] })),
    setCompleted: vi.fn(async (_l: string, s: string, done: boolean) => ({ completed_section_keys: done ? ["e1", s] : ["e1"].filter((k) => k !== s) })),
    recall: vi.fn(async (_l: string, s: string, answer: string) =>
      answer === "6"
        ? { correct: true, error: null, feedback: [{ type: "text", text: "Yes: 2 x 3 = 6." }], progress: { completed_section_keys: ["e1", s] } }
        : answer === "six"
          ? { correct: false, error: "Type a number.", feedback: [], progress: { completed_section_keys: ["e1"] } }
          : { correct: false, error: null, feedback: [], progress: { completed_section_keys: ["e1"] } }),
    createPractice: vi.fn(async () => ({ session_id: "s-1" })),
    ...over,
  };
}

describe("useLiveLesson", () => {
  it("starts the lesson and loads the sections the server has recorded", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    expect(api.start).toHaveBeenCalledWith("n1-lesson-01");
    expect([...result.current.live.done]).toEqual(["e1"]);
    expect(result.current.live.showDraftPill).toBe(true);
    expect(result.current.live.practiceUnavailable).toBeNull();
  });

  it("reports a locked lesson", async () => {
    const api = fakeApi({ start: vi.fn(async () => { throw new ApiRequestError("Locked", 403, "lesson_locked"); }) });
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("locked"));
  });

  it("keeps the lesson open with a warning when progress cannot be recorded", async () => {
    const api = fakeApi({ start: vi.fn(async () => { throw new Error("Service busy"); }) });
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    expect(result.current.warning).toBe("Service busy");
  });

  it("saves Got it and Mark as not done on the server", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    act(() => result.current.live.setCompleted("w1", true));
    await waitFor(() => expect(result.current.live.done.has("w1")).toBe(true));
    act(() => result.current.live.setCompleted("w1", false));
    await waitFor(() => expect(result.current.live.done.has("w1")).toBe(false));
    expect(api.setCompleted).toHaveBeenCalledWith("n1-lesson-01", "w1", false);
  });

  it("shows a save error when the server refuses", async () => {
    const api = fakeApi({ setCompleted: vi.fn(async () => { throw new Error("nope"); }) });
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    act(() => result.current.live.setCompleted("w1", true));
    await waitFor(() => expect(result.current.live.saveError).toBe("Could not save. Try again."));
  });

  it("marks Check yourself on the server: right, wrong and a format problem", async () => {
    const api = fakeApi();
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    const check = async (answer: string) => {
      let out: Awaited<ReturnType<typeof result.current.live.checkRecall>> | undefined;
      await act(async () => { out = await result.current.live.checkRecall("r1", answer); });
      return out!;
    };
    expect(await check("6")).toEqual({ correct: true, error: null, feedback: [{ type: "text", text: "Yes: 2 x 3 = 6." }] });
    expect(result.current.live.done.has("r1")).toBe(true);
    expect((await check("7")).correct).toBe(false);
    expect((await check("six")).error).toBe("Type a number.");
  });

  it("starts practice with the lesson's question count and hands over the session", async () => {
    const api = fakeApi();
    const onReady = vi.fn();
    const { result } = renderHook(() => useLiveLesson(lesson, onReady, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    act(() => result.current.live.startPractice());
    await waitFor(() => expect(onReady).toHaveBeenCalledWith("s-1"));
    expect(api.createPractice).toHaveBeenCalledWith("n1-lesson-01", 9);
  });

  it("shows why practice could not start and lets the learner try again", async () => {
    const api = fakeApi({ createPractice: vi.fn(async () => { throw new Error("No questions"); }) });
    const { result } = renderHook(() => useLiveLesson(lesson, () => {}, api));
    await waitFor(() => expect(result.current.load).toBe("ready"));
    act(() => result.current.live.startPractice());
    await waitFor(() => expect(result.current.live.practiceError).toBe("No questions"));
    expect(result.current.live.practiceBusy).toBe(false);
  });
});

describe("practiceUnavailable", () => {
  const entry = (over: object) => ({ available: false, lesson_key: "x", question_count: 9, ...over }) as ApiLesson["practice"];
  it("allows published practice and development previews, and explains the rest", () => {
    expect(practiceUnavailable(entry({ available: true }))).toBeNull();
    expect(practiceUnavailable(entry({ development_available: true }))).toBeNull();
    expect(practiceUnavailable(entry({ unavailable_reason: "content_not_reviewed" }))).toBe("This lesson's practice questions are still being checked by a teacher.");
    expect(practiceUnavailable(entry({}))).toBe("Practice for this lesson is not ready yet.");
  });
});
