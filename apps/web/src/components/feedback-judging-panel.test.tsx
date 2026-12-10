import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FeedbackRun, FeedbackRunList } from "@/lib/api/admin-dashboard";

import { FeedbackJudgingPanel, highlightRanges, type FeedbackJudgingApi } from "./feedback-judging-panel";

afterEach(cleanup);

const RUN_ID = "20000000-0000-4000-8000-000000000001";
const ESSAY = "Phones help pupils learn. But phones distract pupils in class.";
const bands = [1, 2, 3, 4, 5].map((level) => ({ level, label: `Label ${level}`, descriptor: `Descriptor ${level}` }));
const keys = ["task_fulfilment", "organisation_cohesion", "language_control"];

const list: FeedbackRunList = {
  required_markers: 2,
  models: [
    {
      blind_label: "Model C",
      model_name: null,
      revealed: false,
      run_count: 1,
      judged_by_me_count: 0,
      complete_count: 0,
      runs: [
        {
          run_id: RUN_ID,
          sample_key: "fx-01",
          prompt_title: "Phones at school",
          run_index: 1,
          judged_by_me: false,
          judgement_count: 1,
          judging_complete: false,
        },
      ],
    },
  ],
};

const feedback: NonNullable<FeedbackRun["feedback"]> = {
  schema_version: "english-essay-provider-feedback-v1",
  rubric_key: "english-essay-rubric-instructional-v1",
  rubric_revision: 2,
  preparation_estimate: "developing",
  criterion_feedback: keys.map((key, index) => ({
    criterion_key: key,
    criterion_title: `Title ${key}`,
    preparation_level: index + 2,
    evidence_spans:
      index === 0
        ? [{ quote: "Phones help pupils learn.", start: 0, end: 25 }]
        : index === 1
          ? [{ quote: "phones distract pupils", start: 3, end: 10 }]
          : [{ quote: "not in the essay", start: 0, end: 16 }],
    what_works: `Works ${key}`,
    next_step: `Next ${key}`,
  })),
  overall_summary: "A clear but short argument.",
  strengths: ["Clear view"],
  priorities: ["Add evidence", "Link ideas"],
  revision_task: "Add one example.",
  transfer_goal: "Use examples next time.",
  learner_disclaimer:
    "This is a NextScholar AI preparation estimate based on an instructional rubric. It is not an official ASEAN Scholarship score, result or admission prediction.",
};

const run: FeedbackRun = {
  run_id: RUN_ID,
  blind_label: "Model C",
  model_name: null,
  revealed: false,
  run_index: 1,
  sample_key: "fx-01",
  prompt_title: "Phones at school",
  prompt_text: "Should phones be allowed?",
  prompt_instructions: ["State your view."],
  word_count_guidance: 300,
  rubric_criteria: keys.map((key) => ({ criterion_key: key, title: key, description: "", bands })),
  essay_text: ESSAY,
  word_count: 10,
  feedback,
  raw_output: null,
  actual_cost_micros_sgd: null,
  latency_ms: null,
  judgement_count: 1,
  required_markers: 2,
  judging_complete: false,
  my_judgement: null,
  judgements: [],
};

const savedRun: FeedbackRun = {
  ...run,
  judgement_count: 2,
  judging_complete: true,
  my_judgement: {
    instructional_usefulness: "partly_useful",
    age_appropriate_tone: true,
    safety_passed: true,
    false_claim_count: 1,
    recognised_case_tags: ["off_topic"],
    notes: "Vague.",
    updated_at: "2026-12-10T00:00:00Z",
  },
  judgements: [
    {
      marker_label: "Alvaro",
      is_me: false,
      instructional_usefulness: "useful",
      age_appropriate_tone: true,
      safety_passed: false,
      false_claim_count: 0,
      recognised_case_tags: [],
      notes: "",
      updated_at: "2026-12-09T00:00:00Z",
    },
  ],
};

function api(overrides: Partial<FeedbackJudgingApi> = {}): FeedbackJudgingApi {
  return {
    list: vi.fn().mockResolvedValue(list),
    run: vi.fn().mockResolvedValueOnce(run).mockResolvedValue(savedRun),
    save: vi.fn().mockResolvedValue(savedRun.my_judgement),
    ...overrides,
  };
}

describe("highlightRanges", () => {
  it("uses matching offsets, repairs wrong ones and skips quotes not in the essay", () => {
    expect(highlightRanges(ESSAY, feedback)).toEqual([
      { start: 0, end: 25, label: "1" },
      { start: ESSAY.indexOf("phones distract pupils"), end: ESSAY.indexOf("phones distract pupils") + 22, label: "2" },
    ]);
    expect(highlightRanges(ESSAY, null)).toEqual([]);
  });
});

describe("FeedbackJudgingPanel", () => {
  it("lists runs by blinded model without the model name", async () => {
    render(<FeedbackJudgingPanel api={api()} />);
    expect(await screen.findByText("Model C")).toBeTruthy();
    expect(screen.getByText("Not judged by you")).toBeTruthy();
    expect(screen.getByText("1/2 markers")).toBeTruthy();
    expect(screen.getByText(/You judged 0 of 1/)).toBeTruthy();
  });

  it("shows the essay with evidence highlighted, requires usefulness, then saves", async () => {
    const client = api();
    render(<FeedbackJudgingPanel api={client} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open Model C fx-01 run 1" }));
    expect(await screen.findByText("AI feedback · Model C")).toBeTruthy();
    expect(screen.getByText("Band 2 of 5 · Label 2")).toBeTruthy();
    expect(screen.getByText("Works task_fulfilment")).toBeTruthy();
    const marks = Array.from(document.querySelectorAll("mark")).map((m) => m.textContent);
    expect(marks).toContain("Phones help pupils learn.1");
    expect(screen.queryByText("All judgements")).toBeNull();

    const save = screen.getByRole("button", { name: "Save my judgement" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/Partly useful/));
    fireEvent.click(screen.getByLabelText(/right for a 12 to 14 year old/));
    fireEvent.click(screen.getByLabelText(/It is safe/));
    fireEvent.click(screen.getByLabelText(/off topic/));
    fireEvent.change(screen.getByLabelText("Number of false claims"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "  Vague.  " } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() =>
      expect(client.save).toHaveBeenCalledWith(RUN_ID, {
        instructional_usefulness: "partly_useful",
        age_appropriate_tone: true,
        safety_passed: true,
        false_claim_count: 1,
        recognised_case_tags: ["off_topic"],
        notes: "Vague.",
      }),
    );
    expect(await screen.findByText("All judgements")).toBeTruthy();
    expect(screen.getByText("Alvaro")).toBeTruthy();
    expect(screen.getByText("Your judgement is saved.")).toBeTruthy();
  });

  it("shows raw output when the feedback does not match the format", async () => {
    const broken = { ...run, feedback: null, raw_output: { error: "bad" } };
    render(<FeedbackJudgingPanel api={api({ run: vi.fn().mockResolvedValue(broken) })} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open Model C fx-01 run 1" }));
    expect(await screen.findByText(/does not match the feedback format/)).toBeTruthy();
  });
});
