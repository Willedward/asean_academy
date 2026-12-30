import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  EnglishEssayDraftResponse,
  EnglishEssayPreSubmitResponse,
  EnglishEssaySubmissionResponse,
} from "@/lib/api/english";

import { EnglishEssayDraftApiError } from "@/lib/api/english";
import { EssayLearnerViewContext } from "@/components/essay-learner-view";

import {
  countEssayWords,
  EnglishEssayDraftEditor,
  learnerCheckText,
} from "./english-essay-draft-editor";

const updateDraft = vi.fn();
const getDraft = vi.fn();
const preSubmitDraft = vi.fn();
const createSubmission = vi.fn();
const getLatestSubmission = vi.fn();
const getSelfReviewWorkspace = vi.fn();
const createSelfReview = vi.fn();
const getMarking = vi.fn();
const createMarking = vi.fn();
const getAllowance = vi.fn();

vi.mock("@/lib/api/english", () => ({
  EnglishEssayDraftApiError: class EnglishEssayDraftApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  },
  updateEnglishEssayDraft: (...args: unknown[]) => updateDraft(...args),
  getEnglishEssayDraft: (...args: unknown[]) => getDraft(...args),
  preSubmitEnglishEssayDraft: (...args: unknown[]) => preSubmitDraft(...args),
  createEnglishEssaySubmission: (...args: unknown[]) =>
    createSubmission(...args),
  getLatestEnglishEssaySubmission: (...args: unknown[]) =>
    getLatestSubmission(...args),
  getEnglishEssaySelfReviewWorkspace: (...args: unknown[]) =>
    getSelfReviewWorkspace(...args),
  createEnglishEssaySelfReview: (...args: unknown[]) =>
    createSelfReview(...args),
  getEnglishEssayMarkingWorkspace: (...args: unknown[]) => getMarking(...args),
  createEnglishEssayMarkingJob: (...args: unknown[]) => createMarking(...args),
  getEnglishEssayFeedbackAllowance: (...args: unknown[]) =>
    getAllowance(...args),
}));

vi.mock("@/components/english-essay-feedback-report", () => ({
  EnglishEssayFeedbackReport: ({
    currentSubmissionId,
  }: {
    currentSubmissionId: string;
  }) => <div>Feedback history for {currentSubmissionId}</div>,
}));

const initialDraft: EnglishEssayDraftResponse = {
  draft_id: "d209255d-a66c-44a3-b6cd-381f8be70441",
  body: "",
  word_count: 0,
  edit_revision: 1,
  created_at: "2026-10-30T01:00:00Z",
  updated_at: "2026-10-30T01:00:00Z",
  submission_available: true,
  ai_feedback_available: false,
  prompt: {
    stable_key: "english-essay-prompt-school-learning-transfer-v1",
    revision: 1,
    title: "Using school learning beyond the classroom",
    prompt_family: "reflective_personal_expository",
    prompt_text:
      "Describe something useful you learned at school and explain how you could use it elsewhere.",
    instructions: ["Develop one clear central response."],
    time_limit_minutes: 30,
    time_limit_evidence: "candidate_reported",
    word_count_guidance: 300,
    word_count_status: "guidance",
    content_status: "draft",
    development_preview: true,
  },
};

beforeEach(() => {
  window.localStorage.clear();
  updateDraft.mockReset();
  getDraft.mockReset();
  preSubmitDraft.mockReset();
  createSubmission.mockReset();
  getLatestSubmission.mockReset();
  getLatestSubmission.mockResolvedValue({ submission: null });
  getSelfReviewWorkspace.mockReset();
  createSelfReview.mockReset();
  getMarking.mockReset();
  createMarking.mockReset();
  getAllowance.mockReset();
  getMarking.mockResolvedValue({
    submission_id: "dfdb118f-b09d-4baf-a7e0-64f582729351",
    job: null,
    feedback: null,
    learner_disclaimer: "Development fixture only.",
  });
  getAllowance.mockResolvedValue({
    live_feedback_available: false,
    availability: "provider_not_released",
    monthly_feedback_limit: 4,
    monthly_feedback_remaining: 0,
    resets_at: "2026-12-01T00:00:00Z",
    fixture_feedback_consumes_allowance: false,
    learner_notice:
      "Development fixture feedback is free and does not use the future live-feedback allowance.",
  });
});

afterEach(cleanup);

const conflict = () =>
  new (EnglishEssayDraftApiError as unknown as new (m: string, s: number) => Error)("conflict", 409);

describe("EnglishEssayDraftEditor", () => {
  // Generous waits: the full suite runs ~200 files at once and the 800 ms save delay can stretch on a busy CI runner.
  it("saves again by itself when the browser is back online", { timeout: 40000 }, async () => {
    updateDraft
      .mockRejectedValueOnce(new Error("Failed to fetch"))
      .mockResolvedValue({ ...initialDraft, body: "Offline words.", edit_revision: 2 });
    render(
      <EssayLearnerViewContext.Provider value={true}>
        <EnglishEssayDraftEditor initialDraft={initialDraft} />
      </EssayLearnerViewContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText("Your essay"), { target: { value: "Offline words." } });
    expect(
      await screen.findByText(/We'll save it online when you're back/, undefined, { timeout: 15000 }),
    ).toBeInTheDocument();
    window.dispatchEvent(new Event("online"));
    expect(await screen.findByText("Saved", undefined, { timeout: 15000 })).toBeInTheDocument();
    expect(updateDraft).toHaveBeenCalledTimes(2);
  });

  it("lets the losing tab keep its own words on top of the newer copy", async () => {
    updateDraft
      .mockRejectedValueOnce(conflict())
      .mockResolvedValue({ ...initialDraft, body: "Tab two words.", edit_revision: 4 });
    getDraft.mockResolvedValue({ ...initialDraft, body: "Tab one words.", edit_revision: 3 });
    render(<EnglishEssayDraftEditor initialDraft={initialDraft} />);
    fireEvent.change(screen.getByLabelText("Your essay"), { target: { value: "Tab two words." } });
    fireEvent.click(
      await screen.findByRole("button", { name: "Keep this tab's text" }, { timeout: 2000 }),
    );
    await waitFor(
      () => expect(updateDraft).toHaveBeenLastCalledWith(initialDraft.draft_id, "Tab two words.", 3),
      { timeout: 2000 },
    );
    expect(await screen.findByText("Saved remotely")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Tab two words.")).toBeInTheDocument();
  });

  it("words the pre-submit checks for learners without staff terms", () => {
    const review = { word_count: 212, paragraph_count: 4 };
    const texts = [
      ["revision_snapshot", "pass"],
      ["word_count_integrity", "pass"],
      ["response_length", "info"],
      ["timing_context", "info"],
    ].map(([check_key, status]) =>
      learnerCheckText({ check_key, status, message: "staff text" } as never, review, 30),
    );
    expect(texts).toEqual([
      "We keep a copy of this version. You can keep writing afterwards.",
      "We counted 212 words.",
      "This version has 212 words.",
      "30 minutes is a guide for practice. We don't time your writing.",
    ]);
    expect(texts.join(" ")).not.toMatch(/snapshot|immutable|revision|server/i);
    expect(learnerCheckText({ check_key: "new_check", status: "pass", message: "As sent." } as never, review, 30)).toBe("As sent.");
  });

  it("backs up every change locally and autosaves it using the current edit revision", async () => {
    updateDraft.mockResolvedValue({
      ...initialDraft,
      body: "Planning helps me outside school.",
      word_count: 5,
      edit_revision: 2,
      updated_at: "2026-10-30T01:01:00Z",
    });
    render(<EnglishEssayDraftEditor initialDraft={initialDraft} />);

    fireEvent.change(screen.getByLabelText("Your essay"), {
      target: { value: "Planning helps me outside school." },
    });

    await waitFor(() =>
      expect(
        window.localStorage.getItem(
          `nextscholar:english-essay-draft:${initialDraft.draft_id}`,
        ),
      ).toContain("Planning helps me outside school."),
    );
    expect(screen.getByText("5 words")).toBeInTheDocument();
    await waitFor(
      () =>
        expect(updateDraft).toHaveBeenCalledWith(
          initialDraft.draft_id,
          "Planning helps me outside school.",
          1,
        ),
      { timeout: 2000 },
    );
    expect(await screen.findByText("Saved remotely")).toBeInTheDocument();
    expect(
      window.localStorage.getItem(
        `nextscholar:english-essay-draft:${initialDraft.draft_id}`,
      ),
    ).toBeNull();
  });

  it("restores an unsent device backup after refresh without claiming it was remotely saved", async () => {
    window.localStorage.setItem(
      `nextscholar:english-essay-draft:${initialDraft.draft_id}`,
      JSON.stringify({
        text: "My recovered local paragraph.",
        baseEditRevision: 1,
        savedAt: "2026-10-30T01:02:00Z",
      }),
    );
    updateDraft.mockImplementation(() => new Promise(() => undefined));

    render(<EnglishEssayDraftEditor initialDraft={initialDraft} />);

    expect(
      await screen.findByDisplayValue("My recovered local paragraph."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Backed up on this device|Saving/),
    ).toBeInTheDocument();
  });

  it("requires deterministic review and explicit confirmation before creating a permanent snapshot", async () => {
    const body =
      "Planning helps me beyond school.\n\nI use it before every team project.";
    const readyDraft = {
      ...initialDraft,
      body,
      word_count: 12,
      edit_revision: 2,
    };
    const preSubmit: EnglishEssayPreSubmitResponse = {
      draft_id: readyDraft.draft_id,
      edit_revision: 2,
      prompt_key: readyDraft.prompt.stable_key,
      prompt_revision: 1,
      rubric_key: "english-essay-rubric-instructional-v1",
      rubric_revision: 1,
      word_count: 12,
      paragraph_count: 2,
      body_sha256: "a".repeat(64),
      prompt_time_limit_minutes: 30,
      time_limit_evidence: "candidate_reported",
      continuous_timing_observed: false,
      can_submit: true,
      checks: [
        {
          check_key: "revision_snapshot",
          status: "pass",
          message: "The saved draft revision is ready to snapshot.",
        },
      ],
    };
    const submitted: EnglishEssaySubmissionResponse = {
      submission_id: "dfdb118f-b09d-4baf-a7e0-64f582729351",
      draft_id: readyDraft.draft_id,
      prompt_key: readyDraft.prompt.stable_key,
      prompt_revision: 1,
      rubric_key: preSubmit.rubric_key,
      rubric_revision: 1,
      draft_edit_revision: 2,
      submission_revision: 1,
      body,
      body_sha256: preSubmit.body_sha256,
      word_count: 12,
      paragraph_count: 2,
      deterministic_checks: preSubmit.checks,
      draft_created_at: readyDraft.created_at,
      draft_updated_at: readyDraft.updated_at,
      draft_age_seconds: 120,
      submitted_at: "2026-10-30T01:02:00Z",
      immutable: true,
      ai_feedback_available: false,
      official_score_available: false,
    };
    preSubmitDraft.mockResolvedValue(preSubmit);
    createSubmission.mockResolvedValue(submitted);
    getSelfReviewWorkspace.mockResolvedValue({
      submission: submitted,
      rubric_title: "NextScholar instructional composition rubric",
      rubric_purpose: "Formative reflection only.",
      rubric_key: submitted.rubric_key,
      rubric_revision: 1,
      learner_disclaimer:
        "This is not an official ASEAN Scholarship score or prediction.",
      criteria: [],
      self_review: null,
    });

    render(<EnglishEssayDraftEditor initialDraft={readyDraft} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Review before submitting" }),
    );

    expect(
      await screen.findByText("The saved draft revision is ready to snapshot."),
    ).toBeInTheDocument();
    const submitButton = screen.getByRole("button", {
      name: "Submit saved revision",
    });
    expect(submitButton).toBeDisabled();
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /I understand that this creates a permanent snapshot/,
      }),
    );
    expect(submitButton).toBeEnabled();
    fireEvent.click(submitButton);

    expect(
      await screen.findByText("Submission revision 1 is saved permanently."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No AI feedback or official score was generated/),
    ).toBeInTheDocument();
    expect(preSubmitDraft).toHaveBeenCalledWith(readyDraft.draft_id, 2);
    expect(createSubmission).toHaveBeenCalledWith(readyDraft.draft_id, 2);
  });

  it("restores the latest immutable submission and self-review workspace after reload", async () => {
    const submitted: EnglishEssaySubmissionResponse = {
      submission_id: "dfdb118f-b09d-4baf-a7e0-64f582729351",
      draft_id: initialDraft.draft_id,
      prompt_key: initialDraft.prompt.stable_key,
      prompt_revision: 1,
      rubric_key: "english-essay-rubric-instructional-v1",
      rubric_revision: 1,
      draft_edit_revision: 1,
      submission_revision: 1,
      body: "Planning helps me beyond school.",
      body_sha256: "a".repeat(64),
      word_count: 5,
      paragraph_count: 1,
      deterministic_checks: [],
      draft_created_at: initialDraft.created_at,
      draft_updated_at: initialDraft.updated_at,
      draft_age_seconds: 120,
      submitted_at: "2026-10-30T01:02:00Z",
      immutable: true,
      ai_feedback_available: false,
      official_score_available: false,
    };
    getLatestSubmission.mockResolvedValue({ submission: submitted });
    getSelfReviewWorkspace.mockResolvedValue({
      submission: submitted,
      rubric_title: "NextScholar instructional composition rubric",
      rubric_purpose: "Formative reflection only.",
      rubric_key: submitted.rubric_key,
      rubric_revision: 1,
      learner_disclaimer:
        "This is not an official ASEAN Scholarship score or prediction.",
      criteria: [],
      self_review: null,
    });

    render(<EnglishEssayDraftEditor initialDraft={initialDraft} />);

    expect(
      await screen.findByText("Submission revision 1 is saved permanently."),
    ).toBeInTheDocument();
    expect(await screen.findByText("Submitted essay")).toBeInTheDocument();
    expect(screen.getByText(submitted.body)).toBeInTheDocument();
    expect(getLatestSubmission).toHaveBeenCalledWith(initialDraft.draft_id);
    expect(getSelfReviewWorkspace).toHaveBeenCalledWith(
      submitted.submission_id,
    );
  });
});

it("uses the same bounded English word-token rule as the API", () => {
  expect(
    countEssayWords("I can't ignore evidence-based planning—it works."),
  ).toBe(7);
});
