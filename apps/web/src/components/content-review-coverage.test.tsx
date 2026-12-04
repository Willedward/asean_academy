import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import type { ContentPreview } from "@/lib/api/admin-dashboard";
import { ReviewerPreview } from "./content-review-panel";

afterEach(cleanup);

const rubric = {
  stable_key: "synthetic-rubric",
  revision: 1,
  title: "Synthetic rubric",
  purpose: "Check instructional feedback.",
  learner_disclaimer: "Not an official score.",
  criteria: [
    {
      criterion_key: "ideas",
      title: "Ideas",
      description: "Relevant examples",
      weight_percent: 100,
      bands: [1, 2, 3, 4, 5].map((level) => ({
        level,
        label: `Band ${level}`,
        descriptor: `Descriptor ${level}`,
      })),
    },
  ],
};

function preview(
  kind: ContentPreview["content_kind"],
  content: Record<string, unknown>,
): ContentPreview {
  return {
    content_kind: kind,
    stable_key: "synthetic",
    revision: 1,
    review_fingerprint: "a".repeat(64),
    batch_id: null,
    review_content: content,
  };
}

it("renders essay instructions and the pinned rubric dependency", () => {
  render(
    <ReviewerPreview
      preview={preview("english_essay_prompt", {
        title: "A memorable journey",
        prompt_text: "Describe a surprising journey.",
        instructions: ["Explain what changed."],
        time_limit_minutes: 50,
        word_count_guidance: 300,
        word_count_status: "guidance",
        rubric_key: "synthetic-rubric",
        rubric_revision: 1,
        review_dependencies: [
          { kind: "english_essay_rubric", content: rubric },
        ],
      })}
    />,
  );
  expect(
    screen.getByText("Describe a surprising journey."),
  ).toBeInTheDocument();
  expect(screen.getByText("Explain what changed.")).toBeInTheDocument();
  expect(screen.getByText(/Descriptor 5/)).toBeInTheDocument();
  expect(screen.getByText("Not an official score.")).toBeInTheDocument();
});

it("renders every instructional rubric band without treating it as a course", () => {
  render(<ReviewerPreview preview={preview("english_essay_rubric", rubric)} />);
  expect(
    screen.getByRole("heading", { name: "Synthetic rubric" }),
  ).toBeInTheDocument();
  for (const level of [1, 2, 3, 4, 5])
    expect(screen.getByText(`Band ${level}`)).toBeInTheDocument();
});

it("renders protected assessment order and referenced passage content", () => {
  render(
    <ReviewerPreview
      preview={preview("english_assessment_form", {
        form_type: "baseline",
        form_key: "synthetic-form",
        title: "Baseline form",
        revision: 1,
        expected_scored_part_count: 43,
        paired_form_key: "synthetic-endline",
        mastery_lesson_keys: [],
        task_part_distribution: { reading_comprehension: 1 },
        question_keys: ["synthetic-question"],
        review_dependencies: [
          {
            kind: "english_passage",
            content: {
              stable_key: "synthetic-passage",
              title: "River passage",
              revision: 1,
              text_type: "factual",
              paragraphs: ["The river rises after heavy rain."],
              attribution: "Original fixture",
              content_sha256: "b".repeat(64),
            },
          },
        ],
      })}
    />,
  );
  expect(screen.getByText("synthetic-question")).toBeInTheDocument();
  expect(
    screen.getByText("The river rises after heavy rain."),
  ).toBeInTheDocument();
});

it("shows a GAT question with its pictures, alt text, answer and explanation", () => {
  render(
    <ReviewerPreview
      preview={preview("gat_question", {
        stable_key: "gat-q-1",
        revision: 1,
        pool: "test",
        type_name: "Shape patterns",
        difficulty: 3,
        prompt: "Which tile completes the pattern?",
        picture: {
          asset_key: "puzzle",
          alt_text: "A grid of nine shapes.",
          svg: '<svg fill="#fff"/>',
        },
        choices: [
          {
            key: "A",
            text: "One dot",
            picture: { asset_key: "choice-a", svg: "<svg/>" },
          },
          { key: "B", text: "Two dots", picture: null },
        ],
        correct_choice: "B",
        explanation: "Each row adds one dot.",
        provenance: { generator: { kind: "synthetic", seed: 7 } },
      })}
    />,
  );
  expect(
    screen.getByRole("img", { name: "A grid of nine shapes." }),
  ).toHaveAttribute(
    "src",
    "data:image/svg+xml;charset=utf-8,%3Csvg%20fill%3D%22%23fff%22%2F%3E",
  );
  expect(screen.getByRole("img", { name: "One dot" })).toBeInTheDocument();
  expect(screen.getByText("Read out as: One dot")).toBeInTheDocument();
  const answer = screen.getByText("Right answer: B");
  expect(answer).not.toBeVisible();
  fireEvent.click(screen.getByText(/^Show the right answer/));
  expect(answer).toBeVisible();
  expect(screen.getByText("Each row adds one dot.")).toBeInTheDocument();
});

it("shows which questions a GAT set would release", () => {
  render(
    <ReviewerPreview
      preview={preview("gat_set", {
        title: "Set 1",
        instructions: "Choose one answer.",
        pool: "test",
        rotation: 1,
        duration_seconds: 1080,
        items: [{}, {}],
        review_dependencies: [
          {
            stable_key: "gat-q-1",
            pinned_revision: 2,
            content: {
              type_name: "Shape patterns",
              difficulty: 3,
              correct_choice: "B",
            },
          },
        ],
      })}
    />,
  );
  expect(screen.getByText(/2 questions in 18 minutes/)).toBeInTheDocument();
  expect(screen.getByText("gat-q-1")).toBeInTheDocument();
});
