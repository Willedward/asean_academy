import { describe, expect, it } from "vitest";

import { ISLANDS } from "../course";
import { MOCK_CARDS } from "../screens/mocks/mock-cards";
import { pickMathsMock, questionMarks } from "../screens/mocks/maths-mock-rules";
import * as summary from "./course-summary";
import * as full from "./sample-course";

/* perf P-01: the map reads content/course-summary.json instead of the full content. If this fails, the content
 * changed: run `cd preview && node scripts/make-course-summary.mjs`. */
describe("course summary (made by preview/scripts/make-course-summary.mjs)", () => {
  const S = summary.courseSummary;

  it("comes from the same snapshot and has every island of the content", () => {
    expect(S.source).toBe(full.sampleCourse.source);
    expect(S.islands.map((i) => i.code)).toEqual(full.sampleCourse.checkpoints.map((c) => c.code));
    expect(S.islands.map((i) => i.lessons.map((l) => l?.key ?? null))).toEqual(full.sampleCourse.islands.map((keys, i) => keys.map((k, j) => (full.lessonAt(i, j) ? k : null))));
  });

  it("gives the same lesson titles, practice counts and checkpoint sizes as the full content, on every island", () => {
    for (let i = 0; i < ISLANDS.length + 2; i++) {
      expect(summary.checkpointSize(i), `checkpoint ${i}`).toBe(full.checkpointSize(i));
      for (let k = 0; k < (ISLANDS[i]?.lessons.length ?? 3) + 1; k++) {
        expect(summary.practiceCount(i, k), `practice ${i}.${k}`).toBe(full.practiceCount(i, k));
        expect(summary.lessonTitle(i, k), `title ${i}.${k}`).toBe(full.lessonAt(i, k)?.title ?? null);
      }
    }
  });

  it("has one pass rule (sample-course re-exports it)", () => {
    expect(full.needToPass).toBe(summary.needToPass);
    expect([8, 7].map(summary.needToPass)).toEqual([6, 5]);
  });

  it("has the maths mock lengths the mock itself picks", () => {
    for (const v of ["sec1", "sec3"] as const) {
      const p = pickMathsMock(v, 1);
      expect(S.mocks[v]).toEqual({ questions: p.length, marks: p.reduce((a, q) => a + questionMarks(q), 0) });
      expect(MOCK_CARDS.find((c) => c.key === `maths-${v}`)!.length).toBe(`2 hours · ${p.length} questions · ${S.mocks[v].marks} marks`);
    }
  });
});
