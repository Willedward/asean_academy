import { describe, expect, it } from "vitest";

import { ISLANDS } from "../course";
import { buildMap, mathsTally } from "../map-builder";
import { samplePlayer } from "../sample-player";
import { liveIslands, liveMap, mathsProgress, planIslandOrder, topicOf, type CourseMap, type LearningHome } from "./maths-map";

type Unit = CourseMap["units"][number];
type LessonState = Unit["lessons"][number]["progress_state"];

function lesson(unitKey: string, position: number, state: LessonState, unlocked = true): Unit["lessons"][number] {
  return {
    stable_key: `${unitKey}-l${position}`,
    title: `Lesson ${position}`,
    summary: "",
    position,
    href: `/lessons/${unitKey}-l${position}`,
    availability: "available",
    content_status: "draft",
    estimated_minutes: 10,
    learning_material_state: "ready",
    objectives: [],
    outcomes: [],
    progress_state: state,
    required_practice_count: 3,
    unlocked,
    unlock_reason: unlocked ? null : "prerequisite_not_proficient",
  };
}

/** A unit with `n` lessons; the first `done` are proficient, the next one in progress, the rest not started. */
function unit(key: string, position: number, n: number, done: number, checkpointQuestions = 8): Unit {
  const states = Array.from({ length: n }, (_, i): LessonState => (i < done ? "proficient" : i === done ? "in_progress" : "not_started"));
  return {
    stable_key: key,
    title: key,
    position,
    checkpoint_available: done >= n,
    checkpoint_question_count: checkpointQuestions,
    lessons: states.map((s, i) => lesson(key, i + 1, s, i <= done)),
  };
}

function course(stable_key: string, school_level: "secondary_1" | "secondary_2", units: Unit[]): CourseMap {
  return { stable_key, school_level, units, title: stable_key, description: "", subject: "mathematics", revision: 1, content_status: "draft", development_preview: false };
}

function home(over: Partial<LearningHome> = {}): LearningHome {
  return {
    unlock_all: false,
    learner_id: "l1",
    course_key: "g3-sec1-math",
    courses: [],
    lessons: [],
    checkpoints: [],
    next_action: { type: "start_lesson", title: "", description: "", href: "/learn", unit_key: null },
    next_retry_due_at: null,
    scheduled_retry_count: 0,
    unresolved_retry_count: 0,
    clock: { server_time: "2026-12-03T02:00:00Z", timezone: "Asia/Jakarta", local_date: "2026-12-03", week_start: "2026-11-30", policy_key: null },
    ...over,
  };
}

const lessonCount = (key: string) => ISLANDS.find((i) => i.key === key)!.lessons.length;
const sec1Unit = (code: string, position: number, done: number) => unit(`g3-sec1-${code}`, position, lessonCount(code), done);

describe("topicOf", () => {
  it("reads the syllabus code from a unit key", () => {
    expect(topicOf("g3-sec1-n3")).toBe("N3");
    expect(topicOf("g3-sec2-g4")).toBe("G4");
  });
});

describe("liveIslands", () => {
  it("joins units to islands by level and topic, whatever order the course lists them in", () => {
    /* Secondary 2 unlocks G2 before N2, the reverse of the drawing order */
    const sec2 = course("g3-sec2-math", "secondary_2", [unit("g3-sec2-g2", 1, 5, 0), unit("g3-sec2-n2", 2, 2, 0)]);
    const { islands, unmatched } = liveIslands([sec2], home());
    const g2 = islands.find((i) => i.key === "l2g2")!;
    const n2 = islands.find((i) => i.key === "l2n2")!;
    expect(g2.unitKey).toBe("g3-sec2-g2");
    expect(n2.unitKey).toBe("g3-sec2-n2");
    expect(g2.courseOrder).toBeLessThan(n2.courseOrder);
    expect(islands.find((i) => i.key === "n1")!.enrolled).toBe(false);
    expect(unmatched).toEqual([]);
  });

  it("keeps units it cannot place, so a renamed topic is never dropped silently", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [unit("g3-sec1-x9", 1, 2, 0)]);
    expect(liveIslands([sec1], home()).unmatched).toEqual(["g3-sec1-x9"]);
  });

  it("counts lessons done in a row from the first, and needs the checkpoint for a done island", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [sec1Unit("n1", 1, lessonCount("n1"))]);
    const before = liveIslands([sec1], home()).islands[0]!;
    expect(before.lessonsDone).toBe(lessonCount("n1"));
    expect(before.done).toBe(false);
    const passed = home({ checkpoints: [{ course_key: "g3-sec1-math", unit_key: "g3-sec1-n1", state: "passed", available: true, passing_percentage: 80, question_count: 8, last_percentage: 90, last_session_id: "s1" }] });
    expect(liveIslands([sec1], passed).islands[0]!.done).toBe(true);
  });

  it("carries the lock reason code and the lesson page for each lesson", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [sec1Unit("n1", 1, 0)]);
    const n1 = liveIslands([sec1], home()).islands[0]!;
    expect(n1.lessons[0]).toMatchObject({ unlocked: true, href: "/lessons/g3-sec1-n1-l1", done: false });
    expect(n1.lessons[1]).toMatchObject({ unlocked: false, unlockReason: "prerequisite_not_proficient" });
  });
});

describe("mathsProgress", () => {
  const passedN1 = home({ checkpoints: [{ course_key: "g3-sec1-math", unit_key: "g3-sec1-n1", state: "passed", available: true, passing_percentage: 80, question_count: 8, last_percentage: 100, last_session_id: null }] });

  it("puts a new learner on the first island with nothing done", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", ISLANDS.filter((i) => i.level === 1).map((i, n) => sec1Unit(i.code.toLowerCase(), n + 1, 0)));
    expect(mathsProgress(liveIslands([sec1], home()).islands, home())).toEqual({ island: 0, lessonsDone: 0, done: [] });
  });

  it("passes the server's staff unlock on, and only when the server says so", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [sec1Unit("n1", 1, 0)]);
    const staff = home({ unlock_all: true });
    expect(mathsProgress(liveIslands([sec1], staff).islands, staff)).toEqual({ island: 0, lessonsDone: 0, done: [], unlockAll: true });
    expect(mathsProgress(liveIslands([sec1], home()).islands, home())).not.toHaveProperty("unlockAll");
  });

  it("moves on to the next island once an island is done", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [sec1Unit("n1", 1, lessonCount("n1")), sec1Unit("n2", 2, 1)]);
    expect(mathsProgress(liveIslands([sec1], passedN1).islands, passedN1)).toEqual({ island: 1, lessonsDone: 1, done: [0] });
  });

  it("follows the API's next action when it points at another unfinished island", () => {
    const sec1 = course("g3-sec1-math", "secondary_1", [sec1Unit("n1", 1, 2), sec1Unit("n2", 2, 1)]);
    const h = home({ next_action: { type: "continue_lesson", title: "", description: "", href: "/lessons/x", unit_key: "g3-sec1-n2" } });
    expect(mathsProgress(liveIslands([sec1], h).islands, h).island).toBe(1);
  });

  it("goes to the first island of a level the learner is not enrolled in when every enrolled island is done", () => {
    const units = ISLANDS.filter((i) => i.level === 1).map((i, n) => sec1Unit(i.code.toLowerCase(), n + 1, i.lessons.length));
    const allPassed = home({ checkpoints: units.map((u) => ({ course_key: "g3-sec1-math", unit_key: u.stable_key, state: "passed" as const, available: true, passing_percentage: 80, question_count: 8, last_percentage: 100, last_session_id: null })) });
    const p = mathsProgress(liveIslands([course("g3-sec1-math", "secondary_1", units)], allPassed).islands, allPassed);
    expect(p.island).toBe(10);
    expect(p.done).toHaveLength(10);
  });

  it("orders the plan as the course unlocks, where you are first, without levels you are not enrolled in", () => {
    /* Secondary 2 only: drawn N2 (11th), G2 (15th), S2 (19th), unlocked G2, S2, N2 */
    const sec2 = course("g3-sec2-math", "secondary_2", [unit("g3-sec2-g2", 1, 5, 5), unit("g3-sec2-s2", 2, 2, 0), unit("g3-sec2-n2", 3, 2, 0)]);
    const { islands } = liveIslands([sec2], home({}));
    const at = (island: number) => planIslandOrder(islands, { island, lessonsDone: 0, done: [] }).map((i) => ISLANDS[i]!.key);
    expect(at(islands.findIndex((i) => i.key === "l2g2"))).toEqual(["l2g2", "l2s2", "l2n2"]);
    expect(at(islands.findIndex((i) => i.key === "l2n2"))).toEqual(["l2n2", "l2g2", "l2s2"]);
  });
});

describe("liveMap feeds the existing map builder", () => {
  it("shows Secondary 2 islands done in course order as done, not the ones drawn before them", () => {
    /* G2 (drawn 15th) is done; N2 (drawn 11th) is not started */
    const sec2 = course("g3-sec2-math", "secondary_2", [unit("g3-sec2-g2", 1, 5, 5), unit("g3-sec2-s2", 2, 2, 0), unit("g3-sec2-n2", 3, 2, 0)]);
    const h = home({ checkpoints: [{ course_key: "g3-sec2-math", unit_key: "g3-sec2-g2", state: "passed", available: true, passing_percentage: 80, question_count: 8, last_percentage: 100, last_session_id: null }] });
    const { progress } = liveMap([sec2], h);
    const state = (key: string) => {
      const place = buildMap(samplePlayer, progress).regions.maths.places.find((p) => p.kind === "island" && p.island.key === key);
      return place?.kind === "island" ? place.island.state : undefined;
    };
    expect(state("l2g2")).toBe("done");
    expect(state("l2s2")).toBe("current");
    expect(state("l2n2")).toBe("locked");
    expect(mathsTally(progress.maths)).toMatchObject({ islandsDone: 1, lessonsDone: 5 });
  });

  it("leaves the preview's sample journey unchanged when there is no done list", () => {
    expect(mathsTally({ island: 2, lessonsDone: 3 })).toMatchObject({ islandsDone: 2 });
  });
});
