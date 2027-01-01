import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { lessonFixture } from "@/lib/api/course";
import { ApiRequestError } from "@/lib/api/errors";
import type { PracticeSessionResponse } from "@/lib/api/practice";
import type {
  LessonProgressResponse,
  LessonSectionProgressResponse,
} from "@/lib/api/progress";

import { LessonPanel } from "./lesson-panel";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));

afterEach(cleanup);

// The generated fixture is published; draft behaviour is tested on a draft copy.
const draftLessonFixture = {
  ...lessonFixture,
  content_status: "draft",
  development_preview: true,
  learning_material_state: "pending",
  practice: {
    ...lessonFixture.practice,
    available: false,
    development_available: true,
    unavailable_reason: "content_not_reviewed",
  },
} satisfies typeof lessonFixture;

describe("LessonPanel", () => {
  it.each(["established", "nextscholar"] as const)(
    "explains a locked lesson and links to learning in %s",
    async (appearance) => {
      const startSession = vi.fn();
      const recordStart = vi
        .fn()
        .mockRejectedValue(new ApiRequestError("locked", 409, "lesson_locked"));
      render(
        <LessonPanel
          appearance={appearance}
          lessonKey="n1-lesson-02"
          loadLesson={vi.fn().mockResolvedValue(lessonFixture)}
          recordStart={recordStart}
          startSession={startSession}
        />,
      );
      expect(await screen.findByText("Lesson locked")).toBeInTheDocument();
      expect(screen.getByText(/prerequisite lesson/i)).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Go to learning" }),
      ).toHaveAttribute("href", "/learn");
      expect(
        screen.queryByRole("button", { name: /start.*practice/i }),
      ).not.toBeInTheDocument();
      expect(startSession).not.toHaveBeenCalled();
    },
  );

  it.each(["established", "nextscholar"] as const)(
    "keeps the lesson visible and allows retry after practice fails in %s",
    async (appearance) => {
      const startSession = vi
        .fn()
        .mockRejectedValueOnce(new Error("Please try again."));
      render(
        <LessonPanel
          appearance={appearance}
          lessonKey="n1-lesson-01"
          loadLesson={vi.fn().mockResolvedValue(lessonFixture)}
          recordStart={vi.fn().mockResolvedValue({})}
          startSession={startSession}
          sectionApi={{
            getProgress: vi
              .fn()
              .mockResolvedValue({ completed_section_keys: [] }),
            setCompletion: vi.fn(),
            checkRecall: vi.fn(),
          }}
        />,
      );
      fireEvent.click(
        await screen.findByRole("button", { name: "Start practice" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Please try again.",
      );
      expect(
        screen.getByRole("heading", { name: lessonFixture.title }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Start practice" }),
      ).toBeEnabled();
    },
  );

  it("allows reading with a warning when recording progress fails for a different reason", async () => {
    render(
      <LessonPanel
        appearance="nextscholar"
        lessonKey="n1-lesson-01"
        loadLesson={vi.fn().mockResolvedValue(lessonFixture)}
        recordStart={vi
          .fn()
          .mockRejectedValue(
            new ApiRequestError("Service unavailable", 503, "unavailable"),
          )}
        sectionApi={{
          getProgress: vi
            .fn()
            .mockResolvedValue({ completed_section_keys: [] }),
          setCompletion: vi.fn(),
          checkRecall: vi.fn(),
        }}
      />,
    );
    expect(
      await screen.findByRole("heading", { name: lessonFixture.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/progress could not be recorded/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Service unavailable/)).toBeInTheDocument();
  });

  it("allows a failed lesson load to be retried without recording a start first", async () => {
    const loadLesson = vi
      .fn()
      .mockRejectedValueOnce(new Error("Could not connect."))
      .mockResolvedValueOnce(lessonFixture);
    const recordStart = vi.fn().mockResolvedValue({});
    render(
      <LessonPanel
        appearance="nextscholar"
        lessonKey="n1-lesson-01"
        loadLesson={loadLesson}
        recordStart={recordStart}
        sectionApi={{
          getProgress: vi
            .fn()
            .mockResolvedValue({ completed_section_keys: [] }),
          setCompletion: vi.fn(),
          checkRecall: vi.fn(),
        }}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not connect.",
    );
    expect(recordStart).not.toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Back to learning" }),
    ).toHaveAttribute("href", "/learn");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: lessonFixture.title }),
    ).toBeInTheDocument();
    expect(recordStart).toHaveBeenCalledOnce();
  });
  it("renders the draft lesson note and opens development practice", async () => {
    const loadLesson = vi.fn().mockResolvedValue(draftLessonFixture);
    const session: PracticeSessionResponse = {
      session_id: "69284c2d-018f-4ddb-8935-51918af14954",
      status: "active",
      question_count: 9,
      lesson_key: "n1-lesson-01",
      mode: "guided_practice",
      development_drafts: true,
    };
    const startSession = vi.fn().mockResolvedValue(session);
    const progress: LessonProgressResponse = {
      course_key: "g3-sec1-math",
      lesson_key: "n1-lesson-01",
      lesson_title: "Primes and prime factorisation",
      position: 1,
      state: "in_progress",
      unlocked: true,
      question_count: 0,
      resolved_count: 0,
      correct_count: 0,
      gave_up_count: 0,
      retry_question_count: 0,
      eventual_correct_percentage: 0,
      checkpoint_passed: false,
      last_session_id: null,
      updated_at: "2026-09-24T00:00:00Z",
    };
    const recordStart = vi.fn().mockResolvedValue(progress);
    const sectionProgress: LessonSectionProgressResponse = {
      lesson_key: "n1-lesson-01",
      lesson_revision: 3,
      total_sections: 21,
      completed_count: 0,
      completed_section_keys: [],
    };
    const sectionApi = {
      getProgress: vi.fn().mockResolvedValue(sectionProgress),
      setCompletion: vi.fn().mockResolvedValue(sectionProgress),
      checkRecall: vi.fn(),
    };
    render(
      <LessonPanel
        lessonKey="n1-lesson-01"
        loadLesson={loadLesson}
        startSession={startSession}
        recordStart={recordStart}
        sectionApi={sectionApi}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: lessonFixture.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Key ideas: factors, primes and composite numbers",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Video lesson will be added here" }),
    ).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Start draft practice" });
    expect(button).toBeEnabled();
    await waitFor(() =>
      expect(recordStart).toHaveBeenCalledWith("n1-lesson-01"),
    );
    await waitFor(() =>
      expect(sectionApi.getProgress).toHaveBeenCalledWith("n1-lesson-01"),
    );

    fireEvent.click(button);

    await waitFor(() =>
      expect(startSession).toHaveBeenCalledWith("n1-lesson-01", 10),
    );
    expect(navigation.push).toHaveBeenCalledWith(
      "/practice/69284c2d-018f-4ddb-8935-51918af14954",
    );
    for (const objective of lessonFixture.objectives) {
      expect(screen.getByText(objective)).toBeInTheDocument();
    }
  });

  it("renders the B4.2 lesson presentation through the existing controller", async () => {
    const loadLesson = vi.fn().mockResolvedValue(lessonFixture);
    const startSession = vi.fn().mockResolvedValue({
      session_id: "69284c2d-018f-4ddb-8935-51918af14954",
      status: "active",
      question_count: 3,
      lesson_key: "n1-lesson-01",
      mode: "guided_practice",
      development_drafts: true,
    } satisfies PracticeSessionResponse);
    const recordStart = vi.fn().mockResolvedValue({
      course_key: "g3-sec1-math",
      lesson_key: "n1-lesson-01",
      lesson_title: lessonFixture.title,
      position: 1,
      state: "in_progress",
      unlocked: true,
      question_count: 0,
      resolved_count: 0,
      correct_count: 0,
      gave_up_count: 0,
      retry_question_count: 0,
      eventual_correct_percentage: 0,
      checkpoint_passed: false,
      last_session_id: null,
      updated_at: "2026-09-24T00:00:00Z",
    } satisfies LessonProgressResponse);
    const sectionProgress: LessonSectionProgressResponse = {
      lesson_key: "n1-lesson-01",
      lesson_revision: 2,
      total_sections: lessonFixture.sections.length,
      completed_count: 0,
      completed_section_keys: [],
    };
    const sectionApi = {
      getProgress: vi.fn().mockResolvedValue(sectionProgress),
      setCompletion: vi.fn().mockResolvedValue(sectionProgress),
      checkRecall: vi.fn(),
    };

    render(
      <LessonPanel
        appearance="nextscholar"
        lessonKey="n1-lesson-01"
        loadLesson={loadLesson}
        startSession={startSession}
        recordStart={recordStart}
        sectionApi={sectionApi}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: lessonFixture.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "By the end you can" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start practice" }),
    ).toBeEnabled();
    expect(screen.queryByText(/\bXP\b/i)).not.toBeInTheDocument();
  });
});
