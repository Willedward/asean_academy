import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lessonFixture } from "@/lib/api/course";
import type {
  ActiveRecallAttemptResponse,
  LessonSectionProgressResponse,
} from "@/lib/api/progress";

import { LessonContent, type LessonContentApi } from "./lesson-content";

const initialProgress: LessonSectionProgressResponse = {
  lesson_key: "n1-lesson-01",
  lesson_revision: 3,
  total_sections: 21,
  completed_count: 0,
  completed_section_keys: [],
};

describe("LessonContent", () => {
  afterEach(cleanup);

  it("records explicit reading completion and checks active recall through the API", async () => {
    const firstCompleted: LessonSectionProgressResponse = {
      ...initialProgress,
      completed_count: 1,
      completed_section_keys: ["n1-01-key-ideas"],
    };
    const recallCompleted: LessonSectionProgressResponse = {
      ...initialProgress,
      completed_count: 2,
      completed_section_keys: ["n1-01-key-ideas", "n1-01-check-primes"],
    };
    const recallResult: ActiveRecallAttemptResponse = {
      correct: true,
      error: null,
      feedback: [
        { type: "text", text: "Correct. " },
        { type: "text", text: "There are 4 primes between 20 and 40." },
      ],
      progress: recallCompleted,
    };
    const api = {
      getProgress: vi.fn().mockResolvedValue(initialProgress),
      setCompletion: vi.fn().mockResolvedValue(firstCompleted),
      checkRecall: vi.fn().mockResolvedValue(recallResult),
    } satisfies LessonContentApi;

    render(
      <LessonContent
        api={api}
        lessonKey="n1-lesson-01"
        sections={lessonFixture.sections}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Learn the ideas, then practise them",
      }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.getProgress).toHaveBeenCalledWith("n1-lesson-01"),
    );

    const firstCompletionButton = screen
      .getAllByRole("button", { name: "Mark section complete" })
      .at(0);
    expect(firstCompletionButton).toBeDefined();
    fireEvent.click(firstCompletionButton!);
    await waitFor(() =>
      expect(api.setCompletion).toHaveBeenCalledWith(
        "n1-lesson-01",
        "n1-01-key-ideas",
        true,
      ),
    );

    fireEvent.change(screen.getAllByLabelText("Your answer")[0]!, {
      target: { value: "4" },
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: "Check answer" })[0]!,
    );

    await waitFor(() =>
      expect(api.checkRecall).toHaveBeenCalledWith(
        "n1-lesson-01",
        "n1-01-check-primes",
        "4",
      ),
    );
    expect(
      await screen.findByText("Correct", { selector: "p" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 of 21 sections complete")).toBeInTheDocument();
  });

  it("gives a wrong recall answer a message that fits any topic", async () => {
    const api = {
      getProgress: vi.fn().mockResolvedValue(initialProgress),
      setCompletion: vi.fn(),
      checkRecall: vi.fn().mockResolvedValue({
        correct: false,
        error: null,
        feedback: [],
        progress: initialProgress,
      } satisfies ActiveRecallAttemptResponse),
    } satisfies LessonContentApi;

    render(
      <LessonContent
        api={api}
        lessonKey="n1-lesson-01"
        sections={lessonFixture.sections}
      />,
    );

    fireEvent.change(screen.getAllByLabelText("Your answer")[0]!, {
      target: { value: "5" },
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: "Check answer" })[0]!,
    );

    expect(
      await screen.findByText(
        "That answer is not correct yet. Check your working and try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).not.toHaveTextContent(/prime factors/);
  });
});
