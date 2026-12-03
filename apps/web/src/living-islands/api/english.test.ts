import { describe, expect, it } from "vitest";

import { MODULES } from "../course";
import { buildMap } from "../map-builder";
import { samplePlayer } from "../sample-player";
import { englishAnswer, englishProgressFromApi, liveEnglishModules, nextEnglishLesson, type ApiEnglishCourseMap, type ApiEnglishProgress } from "./english";
import { liveRoute } from "./live-routes";
import { liveMap } from "./maths-map";

const lesson = (code: string, position: number, state: string, authored = true) => ({
  stable_key: `${code.toLowerCase()}-l${position}`, lesson_code: `${code}.${position}`, position, title: `Lesson ${position}`, outcome: "o", outcome_code: "x",
  route_tags: ["full"], authored, available: authored, content_status: "draft", href: null, progress_state: state, retry_question_count: 0,
});
const mod = (module_code: string, position: number, lessons: ReturnType<typeof lesson>[]) => ({ module_code, position, title: module_code, purpose: "p", stage: "toolkit", lessons });
/* listed out of order on purpose: stops are matched by code */
const map = { modules: [
  mod("E1", 2, [lesson("E1", 2, "not_started"), lesson("E1", 1, "proficient"), lesson("E1", 3, "not_started", false)]),
  mod("E0", 1, [lesson("E0", 1, "proficient")]),
  mod("E2", 3, [lesson("E2", 1, "not_started", false)]),
] } as unknown as ApiEnglishCourseMap;
const progress = (state = "locked") => ({ learner_id: "l", lessons: [], checkpoints: [{ module_code: "E1", state, question_count: 10, passing_percentage: 80 }] }) as unknown as ApiEnglishProgress;
const stop = (code: string) => MODULES.findIndex((m) => m.code === code);

describe("English modules from the API", () => {
  it("orders modules and lessons, and finishes a stop without a checkpoint by its lessons", () => {
    const ms = liveEnglishModules(map, progress());
    expect(ms.map((m) => [m.code, m.done])).toEqual([["E0", true], ["E1", false], ["E2", false]]);
    expect(ms[1]!.lessons.map((l) => l.position)).toEqual([1, 2, 3]);
    expect(nextEnglishLesson(ms[1]!)?.position).toBe(2);
    expect(nextEnglishLesson(ms[2]!)).toBeUndefined();
  });
  it("finishes a stop with a checkpoint only when the server says it is passed", () => {
    expect(liveEnglishModules(map, progress("passed"))[1]!.done).toBe(true);
  });
});

describe("the harbour on the map", () => {
  it("puts the learner on the first unfinished stop and lesson, without the word chest and board", () => {
    const english = englishProgressFromApi(liveEnglishModules(map, progress()));
    expect(english).toMatchObject({ module: stop("E1"), lesson: 2, done: [stop("E0")], hideWordTools: true });
    const region = buildMap(samplePlayer, liveMap([], null, english).progress).regions.english;
    expect(region.places.map((p) => p.kind)).not.toContain("chest");
    expect(region.places.map((p) => p.kind)).not.toContain("board");
    expect(region.hud.actions).toEqual([]);
    expect(region.upNext.primary.target).toBe("english-lesson:E1:2");
    expect(region.upNext.secondary?.target).toBe("english-readiness");
  });
  it("offers a stop's checkpoint first once the server opens it", () => {
    const region = buildMap(samplePlayer, liveMap([], null, englishProgressFromApi(liveEnglishModules(map, progress("available")))).progress).regions.english;
    expect(region.upNext).toMatchObject({ title: "Checkpoint · E1 Vocabulary", primary: { label: "Take the checkpoint", target: "english-checkpoint:E1" } });
  });
});

describe("English buttons", () => {
  const ms = liveEnglishModules(map, progress());
  it("opens the stop, the lesson, and says when a lesson is not written", () => {
    expect(englishAnswer("english-lesson:E1", ms)).toEqual({ href: "/islands/english/E1" });
    expect(englishAnswer("english-lesson:E1:2", ms)).toEqual({ href: "/islands/english/lessons/e1-l2" });
    expect(englishAnswer("english-lesson:E1:3", ms)).toEqual({ say: "This lesson is still being written." });
    expect(englishAnswer("english-practice:E1", ms)).toEqual({ href: "/islands/english/E1" });
  });
  it("opens a checkpoint only when the server has opened it, and the readiness check", () => {
    const at = (state: string) => englishAnswer("english-checkpoint:E1", liveEnglishModules(map, progress(state)));
    expect(at("locked")).toEqual({ say: "Learn every lesson at this stop first." });
    expect(at("available")).toEqual({ href: "/islands/english/checkpoints/start/E1" });
    expect(at("in_progress")).toEqual({ href: "/islands/english/checkpoints/start/E1" });
    expect(at("passed")).toMatchObject({ say: expect.stringContaining("passed") });
    expect(liveRoute("english-readiness", [], null, ms)).toEqual({ href: "/islands/english/readiness" });
  });
  it("opens the live essay page, while a course that did not load says so", () => {
    expect(liveRoute("english-essay", [], null, ms)).toEqual({ href: "/islands/english/essays" });
    expect(liveRoute("mock:english", [], null, ms)).toEqual({ href: "/islands/english/mocks" });
    expect(liveRoute("english-lesson:E1:2", [], null)).toEqual({ say: "English couldn't be loaded. Try again in a moment." });
    expect(liveRoute("english-lesson:E1:2", [], null, ms)).toEqual({ href: "/islands/english/lessons/e1-l2" });
  });
});
