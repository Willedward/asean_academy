import { describe, expect, it } from "vitest";

import { COMING_SOON, islandsHref, liveRoute, liveSupports } from "./live-routes";
import type { LearningHome, LiveIsland } from "./maths-map";

const lesson = (n: number, over: Partial<LiveIsland["lessons"][number]> = {}) => ({
  key: `g3-sec1-n1-l${n}`, title: `Lesson ${n}`, href: `/lessons/g3-sec1-n1-l${n}`, done: false, unlocked: true, unlockReason: null, available: true, ...over,
});
const n1: LiveIsland = {
  index: 0, key: "n1", enrolled: true, courseKey: "g3-sec1-math", unitKey: "g3-sec1-n1", courseOrder: 0, lessonsDone: 1, done: false,
  lessons: [lesson(1, { done: true }), lesson(2), lesson(3, { unlocked: false, unlockReason: "prerequisite_not_proficient" }), lesson(4, { available: false })],
  checkpoint: { questions: 8, state: "locked", sessionId: null },
};
const l2: LiveIsland = { ...n1, index: 10, key: "l2n2", enrolled: false, courseKey: null, unitKey: null, lessons: [] };
const islands = [n1, l2];
/* only next_action matters here; a learner with nothing to resume has a start_lesson action without a unit */
const home = (next?: LearningHome["next_action"]) => ({ next_action: next ?? { type: "start_lesson", title: "", description: "", href: "/learn", unit_key: null } } as LearningHome);

describe("liveRoute", () => {
  it("opens an unlocked lesson in the new UI", () => {
    expect(liveRoute("lesson:n1:1", islands, home())).toEqual({ href: "/islands/lessons/g3-sec1-n1-l2" });
    expect(liveRoute("practise:n1:0", islands, home())).toEqual({ href: "/islands/lessons/g3-sec1-n1-l1" });
  });
  it("explains locked and not-enrolled lessons, and still opens one whose notes are pending", () => {
    expect(liveRoute("lesson:n1:2", islands, home())).toEqual({ say: "Get the lesson before this one to Learned first." });
    expect(liveRoute("lesson:n1:3", islands, home())).toEqual({ href: "/islands/lessons/g3-sec1-n1-l4" });
    expect(liveRoute("lesson:l2n2:0", islands, home())).toEqual({ say: "This level opens when it is added to your course." });
  });
  it("opens the checkpoint in the new UI once every lesson is Learned, and explains when it can't", () => {
    expect(liveRoute("checkpoint:n1", islands, home())).toEqual({ say: "Get every lesson on this island to Learned first." });
    const ready = { ...n1, lessonsDone: n1.lessons.length, checkpoint: { questions: 8, state: "available" as const, sessionId: null } };
    expect(liveRoute("checkpoint:n1", [ready, l2], home())).toEqual({ href: "/islands/checkpoints/start/g3-sec1-n1" });
    const resume = { type: "resume_checkpoint", unit_key: "g3-sec1-n1", href: "/checkpoints/s7", title: "", description: "" } as LearningHome["next_action"];
    expect(liveRoute("checkpoint:n1", [ready, l2], home(resume))).toEqual({ href: "/islands/checkpoints/s7" });
    const open = { ...ready, checkpoint: { questions: 8, state: "in_progress" as const, sessionId: "s8" } };
    expect(liveRoute("checkpoint-answers:n1", [open, l2], home())).toEqual({ href: "/islands/checkpoints/s8" });
    const passed = { ...ready, checkpoint: { questions: 8, state: "passed" as const, sessionId: "s8" } };
    expect(liveRoute("checkpoint:n1", [passed, l2], home())).toEqual({ say: "This checkpoint is passed. Every lesson here is at least Learned." });
    const unwritten = { ...ready, checkpoint: { questions: 0, state: null, sessionId: null } };
    expect(liveRoute("checkpoint:n1", [unwritten, l2], home())).toEqual({ say: "This island's checkpoint questions are still being written." });
  });
  it("leaves review to the shell and the app: the Try again page is live, Start review is done by the app", () => {
    for (const t of ["review", "review-list", "try-again"]) expect(liveRoute(t, islands, home())).toBeNull();
  });
  it("lets the shell handle the map and bare words", () => {
    for (const t of ["map", "island:n1", "lesson", "checkpoint", "warm-up", "practise"]) expect(liveRoute(t, islands, home())).toBeNull();
  });
  it("lets the shell open Me, says when English did not load, and opens the readiness check", () => {
    expect(liveRoute("page:me", islands, home())).toBeNull();
    expect(liveRoute("page:me:progress", islands, home())).toBeNull();
    expect(liveRoute("page:me:league", islands, home())).toEqual({ say: COMING_SOON });
    expect(liveRoute("english-lesson:E1:1", islands, home())).toEqual({ say: "English couldn't be loaded. Try again in a moment." });
    expect(liveRoute("readiness", islands, home())).toEqual({ href: "/islands/readiness" });
    expect(liveRoute("final-check", islands, home())).toEqual({ href: "/islands/readiness" });
    expect(liveRoute("page:me:readiness", islands, home())).toBeNull();
  });
  it("keeps English and gated GAT routes when both slices are active", () => {
    const english = [{ code: "E1", title: "Vocabulary", purpose: "", stage: "", lessons: [], checkpoint: null, done: false }];
    const extras = { gat: "preview" as const, league: false };
    expect(liveRoute("english-lesson:E1", islands, home(), extras, english)).toEqual({ href: "/islands/english/E1" });
    expect(liveRoute("gat-home", islands, home(), extras, english)).toEqual({ href: "/islands/gat" });
    expect(liveRoute("league", islands, home(), extras, english)).toEqual({ say: COMING_SOON });
  });
  it("says 'coming' for everything not built yet, never a sample screen", () => {
    for (const t of ["page:group", "gat-daily", "league", "billing", "tutoring", "quests", "parent-view:report"]) {
      expect(liveRoute(t, islands, home())).toEqual({ say: COMING_SOON });
    }
  });
});

describe("question reports (slice 9)", () => {
  it("open the learner's own list", () => expect(liveRoute("question-reports", islands, home())).toEqual({ href: "/islands/reports" }));
});

describe("the league", () => {
  it("opens only for a learner who has one, and never its demo states", () => {
    expect(liveRoute("league", islands, home())).toEqual({ say: COMING_SOON });
    expect(liveRoute("league", islands, home(), { league: true })).toBeNull();
    expect(liveRoute("page:me:league", islands, home(), { league: true })).toBeNull();
    expect(liveRoute("league:promoted", islands, home(), { league: true })).toEqual({ say: COMING_SOON });
  });
});

describe("GAT (slice 10)", () => {
  const ALL = ["gat-home", "rules", "gat-mock:2024", "gat-daily", "gat-lesson:odd", "gat-drill:odd"];
  it("is still being built for real learners, and never opens the preview's generated puzzles", () => {
    for (const t of ALL) expect(liveRoute(t, islands, home())).toEqual({ say: COMING_SOON });
    for (const t of ALL) expect(liveRoute(t, islands, home(), { gat: "preview" })).not.toBeNull();
  });
  it("opens practice by type from the same page, on the real GAT only", () => {
    expect(liveRoute("gat-drill:odd", islands, home(), { gat: "live" })).toEqual({ href: "/islands/gat" });
    for (const t of ["gat-daily", "gat-lesson:odd"]) expect(liveRoute(t, islands, home(), { gat: "live" })).toEqual({ say: COMING_SOON });
  });
  it("opens the timed tests only when the server has them; the rest has no backend", () => {
    for (const t of ["gat-home", "rules", "gat-mock:2024"]) expect(liveRoute(t, islands, home(), { gat: "preview" })).toEqual({ href: "/islands/gat" });
    for (const t of ["gat-daily", "gat-lesson:odd", "gat-drill:odd"]) expect(liveRoute(t, islands, home(), { gat: "preview" })).toEqual({ say: COMING_SOON });
  });
});

describe("liveSupports", () => {
  it("only offers links that open something real", () => {
    expect(liveSupports("review", islands, home())).toBe(true);
    expect(liveSupports("gat-daily", islands, home())).toBe(false);
  });
});

describe("islandsHref", () => {
  it("opens practice and checkpoint sessions in the new UI and leaves other pages alone", () => {
    expect(islandsHref("/practice/abc")).toBe("/islands/practice/abc");
    expect(islandsHref("/checkpoints/abc")).toBe("/islands/checkpoints/abc");
    expect(islandsHref("/progress")).toBe("/progress");
  });
});
