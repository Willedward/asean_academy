import { describe, expect, it } from "vitest";

import { ISLANDS } from "../course";
import { islandKeyFor, liveFromApi, liveHref, tryAgainFromHome, type ApiCourseMap, type ApiHome, type ApiProfile } from "./live-learner";

const NOW = new Date("2026-12-02T09:00:00Z");
const profile: ApiProfile = { display_name: "Siti Rahma", email: "siti@example.com", target_track: null };

/** A Level 1 course in the API's shape, with every lesson in `state` unless `states` says otherwise. */
function sec1(states: Record<string, string[]> = {}): ApiCourseMap {
  return {
    stable_key: "g3-sec1-math",
    units: ISLANDS.filter((i) => i.level === 1).map((isl, u) => ({
      stable_key: `g3-sec1-${isl.key}`,
      position: u + 1,
      title: isl.title,
      checkpoint_available: false,
      lessons: isl.lessons.map((title, k) => ({
        stable_key: `${isl.key}-lesson-${String(k + 1).padStart(2, "0")}`,
        position: k + 1,
        title,
        progress_state: states[isl.key]?.[k] ?? "not_started",
        href: `/lessons/${isl.key}-lesson-${String(k + 1).padStart(2, "0")}`,
        unlocked: true,
      })),
    })),
  };
}

function home(over: Partial<ApiHome> = {}): ApiHome {
  return { next_action: { href: "/lessons/n1-lesson-01", type: "start_lesson", title: "Start" }, checkpoints: [], unresolved_retry_count: 0, scheduled_retry_count: 0, next_retry_due_at: null, ...over };
}

describe("islandKeyFor", () => {
  it("maps the API's unit keys to the island keys", () => {
    expect(islandKeyFor("g3-sec1-n1")).toBe("n1");
    expect(islandKeyFor("g3-sec1-g5")).toBe("g5");
    expect(islandKeyFor("g3-sec2-n2")).toBe("l2n2");
    expect(islandKeyFor("english-e1")).toBeNull();
  });
  it("every Level 1 island has a matching unit key", () => {
    for (const isl of ISLANDS) expect(islandKeyFor(`g3-sec${isl.level}-${isl.key.replace(/^l2/, "")}`)).toBe(isl.key);
  });
});

describe("liveFromApi", () => {
  it("a new learner is on Island 1 with no lessons done", () => {
    const live = liveFromApi({ profile, courses: [sec1()], home: home(), now: NOW });
    expect(live.maths).toEqual({ island: 0, lessonsDone: 0 });
    expect(live.firstName).toBe("Siti");
    expect(live.fullName).toBe("Siti Rahma");
    expect(live.track).toBe("sec1");
    expect(live.matched).toBe(10);
    expect(live.links.next).toBe("/lessons/n1-lesson-01");
  });

  it("counts proficient and mastered lessons on the island you are on", () => {
    const live = liveFromApi({ profile, courses: [sec1({ n1: ["mastered", "proficient", "in_progress"] })], home: home(), now: NOW });
    expect(live.maths).toEqual({ island: 0, lessonsDone: 2 });
  });

  it("an island needs every lesson done and its checkpoint passed before you move on", () => {
    const allN1 = { n1: ISLANDS[0]!.lessons.map(() => "proficient") };
    expect(liveFromApi({ profile, courses: [sec1(allN1)], home: home(), now: NOW }).maths).toEqual({ island: 0, lessonsDone: 7 });
    const passed = home({ checkpoints: [{ unit_key: "g3-sec1-n1", state: "passed" }] });
    expect(liveFromApi({ profile, courses: [sec1(allN1)], home: passed, now: NOW }).maths).toEqual({ island: 1, lessonsDone: 0 });
  });

  it("a Level 1 learner who finished everything is on the first Level 2 island (not in their course yet)", () => {
    const states = Object.fromEntries(ISLANDS.filter((i) => i.level === 1).map((i) => [i.key, i.lessons.map(() => "mastered")]));
    const checkpoints = ISLANDS.filter((i) => i.level === 1).map((i) => ({ unit_key: `g3-sec1-${i.key}`, state: "passed" }));
    expect(liveFromApi({ profile, courses: [sec1(states)], home: home({ checkpoints }), now: NOW }).maths).toEqual({ island: 10, lessonsDone: 0 });
  });

  it("falls back to the email name and reads a Sec 3 track", () => {
    const live = liveFromApi({ profile: { display_name: null, email: "budi@example.com", target_track: "sec3" }, courses: [], home: home(), now: NOW });
    expect(live.firstName).toBe("budi");
    expect(live.track).toBe("sec3");
    expect(live.matched).toBe(0);
  });
});

describe("tryAgainFromHome", () => {
  it("nothing waiting", () => {
    expect(tryAgainFromHome(home(), NOW)).toEqual({ due: 0, scheduled: 0, next: null });
  });
  it("questions due now count as due today", () => {
    expect(tryAgainFromHome(home({ unresolved_retry_count: 3, scheduled_retry_count: 3, next_retry_due_at: "2026-12-01T10:00:00Z" }), NOW)).toEqual({ due: 3, scheduled: 3, next: "today" });
  });
  it("questions due later are scheduled, not due", () => {
    expect(tryAgainFromHome(home({ unresolved_retry_count: 2, scheduled_retry_count: 2, next_retry_due_at: "2026-12-03T10:00:00Z" }), NOW)).toEqual({ due: 0, scheduled: 2, next: "tomorrow" });
    expect(tryAgainFromHome(home({ unresolved_retry_count: 2, scheduled_retry_count: 2, next_retry_due_at: "2026-12-05T10:00:00Z" }), NOW).next).toBe("in 3 days");
  });
});

describe("liveHref", () => {
  const live = liveFromApi({ profile, courses: [sec1()], home: home(), now: NOW });
  it("lesson, notes, practice and Try again open the real lesson page", () => {
    expect(liveHref(live, "lesson:n1:0")).toBe("/lessons/n1-lesson-01");
    expect(liveHref(live, "notes:n3:2")).toBe("/lessons/n3-lesson-03");
    expect(liveHref(live, "practise:n2:1")).toBe("/lessons/n2-lesson-02");
    expect(liveHref(live, "retry:n2:1")).toBe("/lessons/n2-lesson-02");
  });
  it("a checkpoint opens the course page", () => {
    expect(liveHref(live, "checkpoint:g1")).toBe("/courses/g3-sec1-math");
  });
  it("islands the API doesn't have stay in the app", () => {
    expect(liveHref(live, "lesson:l2n2:0")).toBeNull();
    expect(liveHref(live, "island:n1")).toBeNull();
    expect(liveHref(live, "lesson")).toBeNull();
  });
});
