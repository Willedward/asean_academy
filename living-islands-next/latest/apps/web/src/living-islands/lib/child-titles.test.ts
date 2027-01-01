import { describe, expect, it } from "vitest";

import { ISLANDS } from "../course";
import { ENGLISH_MODULES } from "./english-index";
import {
  ENGLISH_LESSON_TITLES, ENGLISH_MODULE_TITLES, MATHS_ISLAND_TITLES, MATHS_LESSON_TITLES, englishLessonTitle, englishModuleTitle,
  mathsIslandTitle, mathsLessonKey, mathsLessonTitle,
} from "./child-titles";

const ALL = { ...MATHS_LESSON_TITLES, ...MATHS_ISLAND_TITLES, ...ENGLISH_LESSON_TITLES, ...ENGLISH_MODULE_TITLES };

describe("child titles", () => {
  it.each(Object.entries(ALL))("%s is short: %s", (_key, title) => {
    expect(title.length).toBeLessThan(40);
    const words = title.split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(2);
    expect(words).toBeLessThanOrEqual(6);
  });

  it("every key points at a real lesson, island or module", () => {
    const mathsKeys = new Set(ISLANDS.flatMap((isl) => isl.lessons.map((_, i) => mathsLessonKey(isl.key, i))));
    for (const k of Object.keys(MATHS_LESSON_TITLES)) expect(mathsKeys.has(k), k).toBe(true);
    const islandKeys = new Set(ISLANDS.map((isl) => isl.key));
    for (const k of Object.keys(MATHS_ISLAND_TITLES)) expect(islandKeys.has(k), k).toBe(true);
    const lessonKeys = new Set(ENGLISH_MODULES.flatMap((m) => m.lessons.map((l) => l.stable_key)));
    for (const k of Object.keys(ENGLISH_LESSON_TITLES)) expect(lessonKeys.has(k), k).toBe(true);
    const codes = new Set(ENGLISH_MODULES.map((m) => m.module_code));
    for (const k of Object.keys(ENGLISH_MODULE_TITLES)) expect(codes.has(k), k).toBe(true);
  });

  it("every maths lesson title a student sees is under 40 characters", () => {
    for (const isl of ISLANDS) isl.lessons.forEach((full, i) => expect(mathsLessonTitle(isl.key, i, full).length, full).toBeLessThan(40));
  });

  it("maps the critique's examples", () => {
    expect(mathsLessonTitle("n3", 3, "Increasing or decreasing a quantity by a given percentage, including the concept of percentage point")).toBe("Percentage increase and decrease");
    expect(englishLessonTitle("e5-lesson-05", "Make bounded inferences")).toBe("Read between the lines");
    expect(englishLessonTitle("e5-lesson-02", "Track reference chains")).toBe("This, that, these, those");
  });

  it("falls back to the original title when there is no entry", () => {
    expect(mathsLessonTitle("n1", 5, "Inequalities")).toBe("Inequalities");
    expect(mathsLessonTitle("zz", 0, "Something new")).toBe("Something new");
    expect(mathsIslandTitle("n1", "Numbers and their operations")).toBe("Numbers and their operations");
    expect(englishLessonTitle(undefined, "Know the paper")).toBe("Know the paper");
    expect(englishModuleTitle("E99", "New module")).toBe("New module");
  });
});
