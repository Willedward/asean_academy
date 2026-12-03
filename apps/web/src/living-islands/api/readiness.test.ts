import { describe, expect, it } from "vitest";

import type { LiveIsland } from "./maths-map";
import { answersForApi, finalFromApi, formFromApi, kindOf, readinessFromApi, runFromApi, savedAnswers, type ApiDiagnosticResult, type ApiDiagnosticSession } from "./readiness";

const text = (t: string) => [{ type: "text", text: t }];
const part = (position: number) => ({ position, label: position === 1 ? null : "b", prompt: text(`Part ${position}`), marks: 1, response_type: "numeric" as const, input_placeholder: "A number" });
const item = (position: number, parts: number[], saved: Record<string, string> | null = null) => ({
  position,
  outcome_code: `1.${position}`,
  weight: 1,
  saved_answers: saved,
  saved_at: saved ? "2026-12-03T01:00:00Z" : null,
  question: { stable_key: `n1-d-${position}`, revision: 1, title: `Q${position}`, difficulty: 1, calculator_allowed: false, total_marks: parts.length, stem: text("Stem"), assets: [], parts: parts.map(part) },
});
const session = (items: ReturnType<typeof item>[], over: Partial<ApiDiagnosticSession> = {}): ApiDiagnosticSession => ({
  session_id: "s1", purpose: "baseline", state: "in_progress", form_key: "g3-sec1-2-math-baseline-v1", form_revision: 1, title: "Readiness check",
  instructions: "", estimated_minutes: 60, started_at: "2026-12-03T00:00:00Z", submitted_at: null, items, ...over,
} as ApiDiagnosticSession);

describe("formFromApi and runFromApi", () => {
  const s = session([item(2, [1, 2], { "1": "4", "2": "5" }), item(1, [1]), item(3, [1])]);

  it("orders questions by position, without topic groups or any answer", () => {
    const form = formFromApi(s);
    expect(form.items.map((q) => q.key)).toEqual(["n1-d-1", "n1-d-2", "n1-d-3"]);
    expect(form.items[1]).toMatchObject({ group: "", outcome: "1.2" });
    expect(JSON.stringify(form)).not.toMatch(/canonical|accepted_answers/);
  });
  it("restores saved answers by part and resumes at the first unanswered question", () => {
    expect(savedAnswers(s)).toEqual([[""], ["4", "5"], [""]]);
    expect(runFromApi(s)).toMatchObject({ step: "intro", started: true, n: 0 });
  });
  it("opens a fresh session straight on question 1, and a submitted one waits for its report", () => {
    expect(runFromApi(session([item(1, [1])]))).toMatchObject({ step: "q", started: false, n: 0 });
    expect(runFromApi(session([item(1, [1], { "1": "3" })], { state: "submitted" })).step).toBe("marking");
  });
  it("reads endline sessions as the final check", () => {
    expect(kindOf("endline")).toBe("final");
    expect(kindOf("baseline")).toBe("first");
  });
});

describe("answersForApi", () => {
  const s = session([item(1, [1, 2])]);
  it("keys a complete answer by part position, trimmed", () => {
    expect(answersForApi(s, 0, [" 4", "5 "])).toEqual({ "1": "4", "2": "5" });
  });
  it("saves nothing while a part is empty (the API only takes complete answers)", () => {
    expect(answersForApi(s, 0, ["4", " "])).toBeNull();
    expect(answersForApi(s, 5, ["4"])).toBeNull();
  });
});

const result: ApiDiagnosticResult = {
  session_id: "s1", purpose: "baseline", form_key: "f", form_revision: 1, band: "on_track", band_policy_version: "v1", recommendation_policy_version: "v1",
  score: 21.5, max_score: 38, percentage: 56.58, submitted_at: "2026-12-03T02:00:00Z", strengths: ["1.1"], priorities: [],
  outcome_scores: [
    { outcome_code: "1.1", score: 2, max_score: 2, percentage: 100 },
    { outcome_code: "1.2", score: 0.5, max_score: 2, percentage: 25 },
    { outcome_code: "2.4", score: 0, max_score: 2, percentage: 0 },
  ],
  topic_scores: [
    { topic_group_key: "g3-sec1-n1", topic_code: "N1", title: "Numbers and their operations", school_level: "secondary_1", score: 2.5, max_score: 4, percentage: 62.5, outcome_codes: ["1.1", "1.2"] },
    { topic_group_key: "g3-sec2-n2", topic_code: "N2", title: "Ratio and proportion", school_level: "secondary_2", score: 0, max_score: 2, percentage: 0, outcome_codes: ["2.4"] },
    { topic_group_key: "g3-sec1-g1", topic_code: "G1", title: "Angles, triangles and polygons", school_level: "secondary_1", score: 4, max_score: 4, percentage: 100, outcome_codes: [] },
  ],
  recommendations: [
    { rank: 2, topic_group_key: "g3-sec1-n1", topic_code: "N1", topic_title: "Numbers and their operations", school_level: "secondary_1", course_key: "g3-sec1-math", unit_key: "g3-sec1-n1", lesson_key: "n1-lesson-02", lesson_title: "HCF and LCM", score: 2.5, max_score: 4, percentage: 62.5, reason: "" },
    { rank: 1, topic_group_key: "g3-sec2-n2", topic_code: "N2", topic_title: "Ratio and proportion", school_level: "secondary_2", course_key: "g3-sec2-math", unit_key: "g3-sec2-n2", lesson_key: "n2-sec2-lesson-01", lesson_title: "Map scales", score: 0, max_score: 2, percentage: 0, reason: "" },
  ],
} as ApiDiagnosticResult;

describe("readinessFromApi", () => {
  const n1 = { unitKey: "g3-sec1-n1", lessons: [{ key: "n1-lesson-01" }, { key: "n1-lesson-02" }] } as unknown as LiveIsland;
  const r = readinessFromApi(result, [n1]);

  it("keeps the server's score, band and topic titles", () => {
    expect(r).toMatchObject({ got: 21.5, max: 38, pct: 56.6, band: "on_track" });
    expect(r.groups.map((g) => [g.g, g.pct, g.t?.title])).toEqual([
      ["g3-sec1-n1", 63, "Numbers and their operations"],
      ["g3-sec2-n2", 0, "Ratio and proportion"],
      ["g3-sec1-g1", 100, "Angles, triangles and polygons"],
    ]);
  });
  it("lists the outcomes missed in each topic", () => {
    expect(r.groups[0]!.wrong).toEqual(["1.2"]);
  });
  it("keeps the server's ranking and starts on the first Level 1 recommendation", () => {
    expect(r.recs.map((x) => x.lessonKey)).toEqual(["n2-sec2-lesson-01", "n1-lesson-02"]);
    expect(r.start).toMatchObject({ lessonKey: "n1-lesson-02", lk: 1, isl: 0, lesson: "HCF and LCM" });
  });
  it("counts topics at 80% or more as strengths", () => {
    expect(r.strengths.map((t) => t.code)).toEqual(["G1"]);
  });
  it("falls back to the top recommendation without a Level 1 one, and lesson 1 without the course maps", () => {
    const only2 = readinessFromApi({ ...result, recommendations: [result.recommendations[1]!] });
    expect(only2.start).toMatchObject({ lessonKey: "n2-sec2-lesson-01", lk: 0 });
  });
});

describe("finalFromApi", () => {
  it("gives the final check's score and topics", () => {
    expect(finalFromApi({ ...result, purpose: "endline" })).toMatchObject({ got: 21.5, max: 38, pct: 56.6, band: "on_track" });
  });
});
