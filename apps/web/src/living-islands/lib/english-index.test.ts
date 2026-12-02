import { describe, expect, it } from "vitest";

import * as full from "./english-course";
import * as index from "./english-index";

/* perf P-02: the map reads content/english-index.json instead of the 750 kB course. If this fails, the course
 * changed: run `cd preview && node scripts/make-course-summary.mjs`. */
describe("English index (made by preview/scripts/make-course-summary.mjs)", () => {
  it("comes from the same course and has the same modules and lessons", () => {
    expect(index.ENGLISH_INDEX_SOURCE).toBe(full.ENGLISH_SOURCE);
    expect(index.ENGLISH_MODULES).toEqual(full.ENGLISH_MODULES);
    for (const m of full.ENGLISH_MODULES) expect(index.englishModule(m.module_code)).toEqual(full.englishModule(m.module_code));
    expect(index.englishModule("E99")).toBeUndefined();
  });

  it("knows which lessons are written", () => {
    const lessons = full.ENGLISH_MODULES.flatMap((m) => m.lessons);
    for (const l of lessons) expect(index.lessonWritten(l.stable_key), l.stable_key).toBe(!!full.englishLesson(l.stable_key));
    expect(lessons.filter((l) => index.lessonWritten(l.stable_key)).length).toBeGreaterThan(0);
  });

  it("has one set of nicknames, one for each module", () => {
    expect(full.MODULE_NICKNAME).toBe(index.MODULE_NICKNAME);
    expect(Object.keys(index.MODULE_NICKNAME)).toEqual(full.ENGLISH_MODULES.map((m) => m.module_code));
  });
});
