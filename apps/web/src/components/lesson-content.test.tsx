import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lessonFixture } from "@/lib/api/course";
import type {
  ActiveRecallAttemptResponse,
  LessonSectionProgressResponse,
} from "@/lib/api/progress";

import { LessonContent, type LessonContentApi } from "./lesson-content";

/* The fixture renders all 21 sections (KaTeX included); role queries over the
   whole page took most of the test's time and crossed vitest's 5 s timeout when
   the full suite ran in parallel. Each query is scoped to the one section it is about. */
function sectionArticle(stableKey: string) {
  const article = document.getElementById(stableKey);
  if (!article) throw new Error(`section ${stableKey} is not rendered`);
  return within(article);
}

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

    fireEvent.click(
      sectionArticle("n1-01-key-ideas").getByRole("button", {
        name: "Mark section complete",
      }),
    );
    await waitFor(() =>
      expect(api.setCompletion).toHaveBeenCalledWith(
        "n1-lesson-01",
        "n1-01-key-ideas",
        true,
      ),
    );

    const primesCheck = sectionArticle("n1-01-check-primes");
    fireEvent.change(primesCheck.getByLabelText("Your answer"), {
      target: { value: "4" },
    });
    fireEvent.click(primesCheck.getByRole("button", { name: "Check answer" }));

    await waitFor(() =>
      expect(api.checkRecall).toHaveBeenCalledWith(
        "n1-lesson-01",
        "n1-01-check-primes",
        "4",
      ),
    );
    expect(
      await primesCheck.findByText("Correct", { selector: "p" }),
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

    const primesCheck = sectionArticle("n1-01-check-primes");
    fireEvent.change(primesCheck.getByLabelText("Your answer"), {
      target: { value: "5" },
    });
    fireEvent.click(primesCheck.getByRole("button", { name: "Check answer" }));

    expect(
      await primesCheck.findByText(
        "That answer is not correct yet. Check your working and try again.",
      ),
    ).toBeInTheDocument();
    expect(primesCheck.getByRole("status")).not.toHaveTextContent(
      /prime factors/,
    );
  });
});
