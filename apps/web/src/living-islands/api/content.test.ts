import { describe, expect, it } from "vitest";

import { assetResolver, lessonFromApi, lessonHasNotes, questionFromApi, questionsAssetResolver, SERVER_MARKED, type ApiLesson, type ApiQuestion } from "./content";

const text = (t: string) => [{ type: "text", text: t }];

const question: ApiQuestion = {
  stable_key: "n1-l1-001",
  revision: 3,
  title: "Prime factors of 360",
  difficulty: 2,
  calculator_allowed: false,
  total_marks: 2,
  primary_outcome: "1.1",
  source_status: "draft",
  stem: text("Write 360 as a product of primes."),
  assets: [{ asset_key: "tree", alt_text: "A factor tree", format: "svg", height: 100, width: 100, kind: "image", path: "x.svg" }],
  parts: [
    { position: 2, label: "b", prompt: text("How many factors?"), marks: 1, response_type: "numeric", input_placeholder: "A number", exact_form: false },
    { position: 1, label: "a", prompt: text("Index form"), marks: 1, response_type: "algebraic_expression", input_placeholder: "e.g. 2^3", exact_form: true },
  ],
} as ApiQuestion;

describe("questionFromApi", () => {
  it("keeps what the screen draws and the revision the attempt needs, in part order", () => {
    const q = questionFromApi(question);
    expect(q).toMatchObject({ key: "n1-l1-001", revision: 3, title: "Prime factors of 360", difficulty: 2, calc: false, marks: 2, outcome: "1.1" });
    expect(q.parts.map((p) => p.label)).toEqual(["a", "b"]);
    expect(q.parts[1]).toMatchObject({ marks: 1, placeholder: "A number", response: { type: "numeric", comparison_mode: SERVER_MARKED } });
  });

  it("marks an exact answer (√ and π allowed) so the screen can offer those keys", () => {
    const q = questionFromApi(question);
    expect(q.parts[0]!.response.exact).toBe(true);
    expect(q.parts[1]!.response.exact).toBeUndefined();
  });

  it("carries no answer of any kind (audit F-02)", () => {
    const json = JSON.stringify(questionFromApi(question));
    for (const field of ["canonical_answer", "accepted_answers", "canonical_expression", "canonical_latex", "solution", "hints"]) {
      expect(json).not.toContain(field);
    }
  });

  it("attaches unlocked hints by stage and the released solution by part", () => {
    const q = questionFromApi(question, {
      hints: [
        { stage: 2, parts: [{ position: 1, content: text("Divide by 2 three times.") }] },
        { stage: 1, parts: [{ position: 1, content: text("Start with 2.") }, { position: 2, content: [] }] },
      ],
      solution: { stable_key: "n1-l1-001", revision: 3, parts: [{ position: 1, label: "a", canonical_answer: "2^3*3^2*5", canonical_latex: "", steps: [{ content: text("360 = 2^3 x 3^2 x 5") }] }] },
    });
    expect(q.parts[0]!.hints?.map((h) => h.stage)).toEqual([1, 2]);
    expect(q.parts[1]!.hints).toBeUndefined();
    expect(q.parts[0]!.solution).toEqual([{ position: 1, content: text("360 = 2^3 x 3^2 x 5") }]);
  });
});

describe("lessonFromApi", () => {
  const lesson = {
    stable_key: "n1-lesson-01", unit_key: "g3-sec1-n1", title: "Primes", summary: "Primes and factors", content_status: "draft",
    estimated_minutes: 12, objectives: ["Find prime factors"], learning_material_state: "ready", revision: 1, course_key: "g3-sec1-math",
    development_preview: true, outcomes: [], position: 1, assets: [],
    practice: { available: true, lesson_key: "n1-lesson-01", question_count: 9 },
    sections: [
      { type: "active_recall", stable_key: "r1", position: 3, title: "Check yourself", prompt: text("2 x 3 = ?"), response_type: "numeric" },
      { type: "explanation", stable_key: "e1", position: 1, title: "Primes", blocks: text("A prime has two factors.") },
      { type: "worked_example", stable_key: "w1", position: 2, title: "Example", prompt: text("Factorise 12"), steps: [{ position: 2, content: text("= 2^2 x 3") }, { position: 1, content: text("12 = 2 x 6") }], verification_note: "Check by multiplying." },
    ],
  } as unknown as ApiLesson;

  it("maps the lesson and keeps the API's section order", () => {
    const l = lessonFromApi(lesson);
    expect(l).toMatchObject({ key: "n1-lesson-01", unit: "g3-sec1-n1", status: "draft", minutes: 12, required_practice: 9 });
    expect(l.sections.map((s) => s.stable_key)).toEqual(["e1", "w1", "r1"]);
    const worked = l.sections[1]!;
    expect(worked.type === "worked_example" && worked.steps.map((s) => s.position)).toEqual([1, 2]);
  });

  it("gives Check yourself only the input type: the server marks it and sends the feedback", () => {
    const recall = lessonFromApi(lesson).sections[2]!;
    expect(recall).toEqual({ stable_key: "r1", type: "active_recall", title: "Check yourself", prompt: text("2 x 3 = ?"), responseType: "numeric" });
  });

  it("knows when notes are still being written", () => {
    expect(lessonHasNotes(lesson)).toBe(true);
    expect(lessonHasNotes({ ...lesson, learning_material_state: "pending" })).toBe(false);
  });
});

describe("asset resolvers", () => {
  it("serve diagrams through the authenticated asset route", () => {
    const r = assetResolver("question", "n1-l1-001", question.assets);
    expect(r("tree")).toEqual({ src: "/api/v1/content-assets/question/n1-l1-001/tree", alt: "A factor tree" });
    expect(r("missing")).toBeNull();
  });
  it("find a diagram among several questions", () => {
    const other = { ...question, stable_key: "n1-l1-002", assets: [{ ...question.assets[0]!, asset_key: "graph" }] };
    expect(questionsAssetResolver([question, other])("graph")?.src).toBe("/api/v1/content-assets/question/n1-l1-002/graph");
  });
});
