import { describe, expect, it } from "vitest";

import type { QuestionBankItem } from "@/lib/api/question-bank";

import {
  parseStoredFilter,
  EMPTY_FILTER,
  activeFilterCount,
  emptyState,
  filtersToQuery,
  isNarrowed,
  pickLesson,
  pickLevel,
  pickTopic,
  practiseKeys,
  practiseLabel,
  resultLine,
  toggleDifficulty,
} from "./question-bank-rules";

const item = (key: string, locked = false): QuestionBankItem => ({
  question_key: key,
  revision: 1,
  title: key,
  difficulty: 2,
  difficulty_band: "easy",
  calculator_allowed: false,
  total_marks: 2,
  course_key: "g3-sec1-math",
  level: 1,
  unit_key: "g3-sec1-n1",
  topic_title: "Numbers",
  lesson_key: "n1-lesson-01",
  lesson_title: "Primes",
  progress: "not_tried",
  saved: false,
  locked,
});

describe("question bank rules", () => {
  it("sends only the filters that are on", () => {
    expect(filtersToQuery(EMPTY_FILTER)).toEqual({ courseKey: undefined, unitKey: undefined, lessonKey: undefined, difficulty: undefined, calculator: undefined, tab: "all", q: undefined, cursor: undefined, limit: 20 });
    const f = { ...EMPTY_FILTER, difficulty: ["hard" as const], q: "  ratio ", tab: "missed" as const };
    expect(filtersToQuery(f, "20")).toMatchObject({ difficulty: ["hard"], q: "ratio", tab: "missed", cursor: "20" });
  });

  it("topic and lesson picks", () => {
    const t = pickTopic(EMPTY_FILTER, "u1");
    expect(t.unitKey).toBe("u1");
    expect(pickTopic(t, "u1").unitKey).toBeNull();
    const l = pickLesson(EMPTY_FILTER, "u1", "l1");
    expect(l).toMatchObject({ unitKey: "u1", lessonKey: "l1" });
    expect(pickLesson(l, "u1", "l1")).toMatchObject({ unitKey: "u1", lessonKey: null });
    expect(pickTopic(l, "u2")).toMatchObject({ unitKey: "u2", lessonKey: null });
    expect(pickLevel(l, "g3-sec2-math")).toMatchObject({ courseKey: "g3-sec2-math", unitKey: null, lessonKey: null });
  });

  it("difficulty toggles, and all three is no filter", () => {
    let f = toggleDifficulty(EMPTY_FILTER, "hard");
    f = toggleDifficulty(f, "easy");
    expect(f.difficulty).toEqual(["easy", "hard"]);
    expect(toggleDifficulty(f, "medium").difficulty).toEqual([]);
    expect(toggleDifficulty(f, "hard").difficulty).toEqual(["easy"]);
  });

  it("counts filters and knows when the list is narrowed", () => {
    expect(isNarrowed(EMPTY_FILTER)).toBe(false);
    expect(isNarrowed({ ...EMPTY_FILTER, tab: "saved" })).toBe(false);
    expect(isNarrowed({ ...EMPTY_FILTER, q: "x" })).toBe(true);
    expect(activeFilterCount({ ...EMPTY_FILTER, unitKey: "u", lessonKey: "l", calculator: "allowed", q: "x" })).toBe(2);
  });

  it("practise these takes open questions, at most the limit", () => {
    const items = [item("a"), item("b", true), ...Array.from({ length: 12 }, (_, i) => item(`c${i}`))];
    const keys = practiseKeys(items, 10);
    expect(keys).toHaveLength(10);
    expect(keys).not.toContain("b");
    expect(keys[0]).toBe("a");
    expect(practiseLabel(1)).toBe("Practise this question");
    expect(practiseLabel(10)).toBe("Practise these 10");
  });

  it("result and empty lines", () => {
    expect(resultLine(0, 0)).toBe("No questions");
    expect(resultLine(1, 1)).toBe("1 question");
    expect(resultLine(134, 20)).toBe("20 of 134 questions shown");
    expect(emptyState({ ...EMPTY_FILTER, tab: "saved" }).title).toBe("No saved questions yet");
    expect(emptyState({ ...EMPTY_FILTER, tab: "missed" }).title).toBe("Nothing missed yet");
    expect(emptyState({ ...EMPTY_FILTER, q: "zz" }).title).toContain("zz");
    expect(emptyState({ ...EMPTY_FILTER, q: "zz", unitKey: "u" }).body).toContain("fewer filters");
  });
});

describe("stored filter", () => {
  it("reads back a stored filter and drops what does not fit", () => {
    expect(parseStoredFilter(null)).toEqual(EMPTY_FILTER);
    expect(parseStoredFilter("not json")).toEqual(EMPTY_FILTER);
    const f = parseStoredFilter(JSON.stringify({ unitKey: "g3-sec1-n3", difficulty: ["medium", "silly"], calculator: "nope", tab: "saved", q: "ratio" }));
    expect(f).toEqual({ ...EMPTY_FILTER, unitKey: "g3-sec1-n3", difficulty: ["medium"], tab: "saved", q: "ratio" });
    expect(parseStoredFilter(JSON.stringify({ tab: "secret" })).tab).toBe("all");
  });
});
