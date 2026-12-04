import { describe, expect, it } from "vitest";

import { lessonPlace } from "./lesson-place";
import type { CourseMap } from "./maths-map";

const map = {
  school_level: "secondary_1",
  units: [{ stable_key: "g3-sec1-n3", title: "Percentage", lessons: [{ stable_key: "b", position: 2 }, { stable_key: "a", position: 1 }, { stable_key: "c", position: 3 }] }],
} as unknown as CourseMap;

describe("lessonPlace", () => {
  it("names the island and numbers the lesson within it", () => {
    expect(lessonPlace(map, "g3-sec1-n3", "b")).toEqual({ islandLabel: "Island 3 · Percentage", position: 2, count: 3 });
  });
  it("falls back gracefully for a unit it cannot place", () => {
    expect(lessonPlace(map, "g3-sec1-x9", "zz")).toEqual({ islandLabel: "your island", position: 1, count: 1 });
  });
});
