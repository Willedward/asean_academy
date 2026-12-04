import { describe, expect, it } from "vitest";

import { checkpointPlace, lessonForOutcome, neededToPass } from "./checkpoint-place";
import type { CourseMap } from "./maths-map";

const map = {
  stable_key: "g3-sec1-math", school_level: "secondary_1",
  units: [{
    stable_key: "g3-sec1-n1", title: "Numbers and their operations", position: 1, checkpoint_available: true, checkpoint_question_count: 8,
    lessons: [
      { stable_key: "n1-lesson-02", title: "HCF and LCM", position: 2, outcomes: ["1.2"] },
      { stable_key: "n1-lesson-01", title: "Primes", position: 1, outcomes: ["1.1"] },
    ],
  }],
} as unknown as CourseMap;

describe("checkpointPlace", () => {
  it("describes the island with the server's pass mark", () => {
    const progress = { checkpoints: [{ unit_key: "g3-sec1-n1", passing_percentage: 75, question_count: 8 }] } as never;
    const place = checkpointPlace(map, "g3-sec1-n1", progress)!;
    expect(place).toMatchObject({ n: 1, code: "N1", title: "Numbers and their operations", passingPct: 75, questionCount: 8, courseKey: "g3-sec1-math" });
    expect(place.islandLabel).toMatch(/^Island 1 · /);
    expect(place.lessons.map((l) => l.key)).toEqual(["n1-lesson-01", "n1-lesson-02"]);
    expect(checkpointPlace(map, "g3-sec1-x9", null)).toBeNull();
  });
  it("points a question back to its lesson by syllabus outcome", () => {
    const place = checkpointPlace(map, "g3-sec1-n1", null)!;
    expect(lessonForOutcome(place, "1.2")).toBe(1);
    expect(lessonForOutcome(place, "9.9")).toBe(-1);
    expect(lessonForOutcome(place, undefined)).toBe(-1);
  });
  it("rounds the pass mark up", () => {
    expect(neededToPass(8, 70)).toBe(6);
    expect(neededToPass(7, 70)).toBe(5);
  });
});
