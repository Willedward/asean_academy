import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  AttemptResponse,
  GiveUpResponse,
  HintResponse,
  NextQuestionResponse,
} from "@/lib/api/practice";
import type { TutorSessionResponse } from "@/lib/api/tutor";

vi.mock("@/lib/api/tutor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/tutor")>();
  return {
    ...actual,
    createTutorSession: vi.fn(),
    getTutorSession: vi.fn(),
    sendTutorMessage: vi.fn(),
    closeTutorSession: vi.fn(),
  };
});

import * as tutorApi from "@/lib/api/tutor";

import { PracticePlayer } from "./practice-player";

const current: NextQuestionResponse = {
  status: "active",
  session: {
    session_id: "69284c2d-018f-4ddb-8935-51918af14954",
    status: "active",
    question_count: 3,
    assigned_count: 1,
    resolved_count: 0,
    correct_count: 0,
    gave_up_count: 0,
    incorrect_count: 0,
    lesson_key: "n1-lesson-01",
    mode: "guided_practice",
    development_drafts: true,
  },
  position: 1,
  selection_reason: "configured_lesson_pool",
  stage: "guided",
  attempt_count: 0,
  highest_hint_stage: 0,
  solution_available: false,
  question: {
    stable_key: "n1-l1-01",
    revision: 1,
    title: "Prime factorisation of 360",
    difficulty: 1,
    primary_outcome: "1.1",
    calculator_allowed: true,
    total_marks: 2,
    source_status: "draft",
    stem: [],
    parts: [
      {
        position: 1,
        label: null,
        prompt: [
          { type: "text", text: "Express " },
          { type: "inline_math", latex: "360" },
          { type: "text", text: " as a product of prime factors." },
        ],
        marks: 2,
        response_type: "algebraic_expression",
        input_placeholder: "Enter a product of prime factors",
        exact_form: false,
      },
    ],
    assets: [],
  },
};

const unreadable: AttemptResponse = {
  attempt_number: 0,
  correct: false,
  format_error: true,
  parts: [
    {
      position: 1,
      correct: false,
      error: "Use only prime factors, multiplication, and positive powers.",
      marks_awarded: 0,
      marks_available: 2,
    },
  ],
  marks_awarded: 0,
  marks_available: 2,
  question_finished: false,
  solution_available: false,
};

const correct: AttemptResponse = {
  attempt_number: 1,
  correct: true,
  format_error: false,
  parts: [
    {
      position: 1,
      correct: true,
      error: null,
      marks_awarded: 2,
      marks_available: 2,
    },
  ],
  marks_awarded: 2,
  marks_available: 2,
  question_finished: true,
  solution_available: false,
};

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.clearAllMocks();
});

describe("PracticePlayer", () => {
  it.each(["established", "nextscholar"] as const)(
    "advances after a final wrong checkpoint answer (%s)",
    async (appearance) => {
      const checkpoint = {
        ...current,
        session: { ...current.session, mode: "checkpoint" as const },
      };
      const api = {
        getNextQuestion: vi.fn(async () => checkpoint),
        submitAttempt: vi.fn(async () => ({
          ...correct,
          correct: false,
          question_finished: true,
          parts: correct.parts.map((part) => ({
            ...part,
            correct: false,
            marks_awarded: 0,
          })),
          marks_awarded: 0,
        })),
        revealHint: vi.fn(
          async () => ({ stage: 1, parts: [] }) as HintResponse,
        ),
        giveUp: vi.fn(
          async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
        ),
      };
      render(
        <PracticePlayer
          api={api}
          appearance={appearance}
          sessionId={current.session.session_id}
        />,
      );
      fireEvent.change(await screen.findByRole("textbox"), {
        target: { value: "12" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Check final answer" }),
      );
      expect(
        await screen.findByRole("button", { name: "Continue" }),
      ).toBeEnabled();
      expect(screen.queryByText("Try again")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Check final answer" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("textbox")).toBeDisabled();
    },
  );

  it.each(["established", "nextscholar"] as const)(
    "restores opened help and keeps it after a format error (%s)",
    async (appearance) => {
      const hint: HintResponse = {
        stage: 1,
        parts: [
          {
            position: 1,
            content: [{ type: "text", text: "Previously opened hint." }],
          },
        ],
      };
      const api = {
        getNextQuestion: vi.fn(async () => ({
          ...current,
          highest_hint_stage: 1,
          solution_available: true,
          attempt_count: 2,
          unlocked_hints: [hint],
        })),
        submitAttempt: vi.fn(async () => unreadable),
        revealHint: vi.fn(async () => hint),
        giveUp: vi.fn(
          async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
        ),
      };
      render(
        <PracticePlayer
          api={api}
          appearance={appearance}
          sessionId={current.session.session_id}
        />,
      );
      expect(
        await screen.findByText("Previously opened hint."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Hint 1" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Hint 2" }),
      ).toBeEnabled();
      expect(
        screen.getByRole("button", { name: "Give up and show solution" }),
      ).toBeVisible();
      fireEvent.change(screen.getByRole("textbox"), {
        target: { value: "bad format" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Check final answer" }),
      );
      await screen.findByText("Check your answer");
      expect(
        screen.getByRole("button", { name: "Give up and show solution" }),
      ).toBeVisible();
      expect(api.revealHint).not.toHaveBeenCalled();
    },
  );

  it("collects a typed final answer and sends it for backend marking", async () => {
    const api = {
      getNextQuestion: vi.fn(async () => current),
      submitAttempt: vi.fn(async () => correct),
      revealHint: vi.fn(async () => ({ stage: 1, parts: [] }) as HintResponse),
      giveUp: vi.fn(
        async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        api={api}
        sessionId="69284c2d-018f-4ddb-8935-51918af14954"
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Prime factorisation of 360",
      }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Final answer"), {
      target: { value: "2^3 * 3^2 * 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));

    await waitFor(() =>
      expect(api.submitAttempt).toHaveBeenCalledWith(
        "69284c2d-018f-4ddb-8935-51918af14954",
        "n1-l1-01",
        1,
        { "1": "2^3 * 3^2 * 5" },
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "Correct" }),
    ).toBeInTheDocument();
    expect(screen.getByText("You earned 2 of 2 marks.")).toBeInTheDocument();
  });

  it("uses the live B4.2 view without inventing rewards", async () => {
    const api = {
      getNextQuestion: vi.fn(async () => current),
      submitAttempt: vi.fn(async () => correct),
      revealHint: vi.fn(async () => ({ stage: 1, parts: [] }) as HintResponse),
      giveUp: vi.fn(
        async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        appearance="nextscholar"
        api={api}
        sessionId="69284c2d-018f-4ddb-8935-51918af14954"
      />,
    );

    expect(
      await screen.findByRole("heading", { name: "Question 1 of 3" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Your answer/), {
      target: { value: "2^3 * 3^2 * 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));

    expect(
      await screen.findByText("You earned 2 of 2 marks."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\bXP\b/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/league/i)).not.toBeInTheDocument();
  });

  it("preserves authored hint sequencing and the give-up solution flow", async () => {
    const incorrect: AttemptResponse = {
      attempt_number: 1,
      correct: false,
      format_error: false,
      parts: [
        {
          position: 1,
          correct: false,
          error: null,
          marks_awarded: 0,
          marks_available: 2,
        },
      ],
      marks_awarded: 0,
      marks_available: 2,
      question_finished: false,
      solution_available: true,
    };
    const api = {
      getNextQuestion: vi.fn(async () => current),
      submitAttempt: vi.fn(async () => incorrect),
      revealHint: vi.fn(
        async (_sessionId: string, _questionKey: string, stage: 1 | 2) =>
          ({
            stage,
            parts: [
              {
                position: 1,
                content: [
                  {
                    type: "text",
                    text:
                      stage === 1
                        ? "Start with the smallest prime."
                        : "Divide repeatedly by 2.",
                  },
                ],
              },
            ],
          }) as HintResponse,
      ),
      giveUp: vi.fn(
        async () =>
          ({
            status: "gave_up",
            solution: {
              stable_key: "n1-l1-01",
              revision: 1,
              parts: [
                {
                  position: 1,
                  label: null,
                  canonical_answer: "2^3 * 3^2 * 5",
                  canonical_latex: "2^3 \\times 3^2 \\times 5",
                  steps: [
                    {
                      position: 1,
                      content: [
                        {
                          type: "text",
                          text: "Divide 360 by successive prime numbers.",
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        appearance="nextscholar"
        api={api}
        sessionId="69284c2d-018f-4ddb-8935-51918af14954"
      />,
    );

    await screen.findByRole("heading", { name: "Question 1 of 3" });
    fireEvent.click(screen.getByRole("button", { name: "Hint 1" }));
    expect(
      await screen.findByText("Start with the smallest prime."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hint 2" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Hint 2" }));
    expect(
      await screen.findByText("Divide repeatedly by 2."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Your answer/), {
      target: { value: "12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));
    expect(
      await screen.findByText(
        "That final answer is not correct yet. Retry it or open an authored hint.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Give up and show solution" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Worked solution" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Divide 360 by successive prime numbers."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /ask the hornbill/i }),
    ).toBeInTheDocument();
    expect(api.giveUp).toHaveBeenCalledWith(
      "69284c2d-018f-4ddb-8935-51918af14954",
      "n1-l1-01",
    );
  });

  it("offers the tutor after a wrong try and pins it to the live question", async () => {
    const incorrect: AttemptResponse = {
      attempt_number: 1,
      correct: false,
      format_error: false,
      parts: [
        {
          position: 1,
          correct: false,
          error: null,
          marks_awarded: 0,
          marks_available: 2,
        },
      ],
      marks_awarded: 0,
      marks_available: 2,
      question_finished: false,
      solution_available: true,
    };
    const tutorSession: TutorSessionResponse = {
      session_id: "6b0f8d0e-1c2b-4d3e-9f40-5a6b7c8d9e0f",
      anchor: "question",
      off_topic_state: "open",
      practice_session_id: current.session.session_id,
      question_key: current.question!.stable_key,
      question_revision: current.question!.revision,
      status: "active",
      answer_lock_state: { answer_locked: true, solution_locked: true },
      model_policy_version: "v1",
      messages: [],
      created_at: "2026-10-10T02:00:00Z",
      closed_at: null,
    };
    vi.mocked(tutorApi.createTutorSession).mockResolvedValue(tutorSession);
    vi.mocked(tutorApi.closeTutorSession).mockResolvedValue({
      ...tutorSession,
      status: "closed",
      closed_at: "2026-10-10T02:01:00Z",
    });
    const api = {
      getNextQuestion: vi.fn(async () => current),
      submitAttempt: vi.fn(async () => incorrect),
      revealHint: vi.fn(async () => ({ stage: 1, parts: [] }) as HintResponse),
      giveUp: vi.fn(
        async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        appearance="nextscholar"
        api={api}
        sessionId={current.session.session_id}
      />,
    );

    await screen.findByRole("heading", { name: "Question 1 of 3" });
    expect(
      screen.queryByRole("button", { name: /ask the hornbill/i }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Your answer/), {
      target: { value: "12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));
    fireEvent.click(
      await screen.findByRole("button", { name: /ask the hornbill/i }),
    );

    await screen.findByRole("dialog", { name: "Hornbill" });
    await waitFor(() =>
      expect(tutorApi.createTutorSession).toHaveBeenCalledWith(
        {
          practice_session_id: current.session.session_id,
          question_key: current.question!.stable_key,
          question_revision: current.question!.revision,
        },
        undefined,
      ),
    );
  });

  it("lets the learner fix an unreadable answer without counting the check", async () => {
    const api = {
      getNextQuestion: vi.fn(async () => current),
      submitAttempt: vi
        .fn<() => Promise<AttemptResponse>>()
        .mockResolvedValueOnce(unreadable)
        .mockResolvedValueOnce(correct),
      revealHint: vi.fn(async () => ({ stage: 1, parts: [] }) as HintResponse),
      giveUp: vi.fn(
        async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        api={api}
        sessionId="69284c2d-018f-4ddb-8935-51918af14954"
      />,
    );

    fireEvent.change(await screen.findByLabelText("Final answer"), {
      target: { value: "2^3 3^2 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));

    expect(
      await screen.findByRole("heading", { name: "Check your answer" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/this check was not counted/)).toBeInTheDocument();
    expect(
      screen.getByText(
        "Use only prime factors, multiplication, and positive powers.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/not correct yet/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Give up and show solution" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Final answer")).toBeEnabled();

    fireEvent.change(screen.getByLabelText("Final answer"), {
      target: { value: "2^3 * 3^2 * 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));
    expect(
      await screen.findByText("You earned 2 of 2 marks."),
    ).toBeInTheDocument();
    expect(api.submitAttempt).toHaveBeenCalledTimes(2);
  });

  it("keeps a checkpoint question open after an unreadable answer", async () => {
    const checkpoint: NextQuestionResponse = {
      ...current,
      stage: "checkpoint",
      session: { ...current.session, mode: "checkpoint", lesson_key: null },
    };
    const api = {
      getNextQuestion: vi.fn(async () => checkpoint),
      submitAttempt: vi.fn(async () => unreadable),
      revealHint: vi.fn(async () => ({ stage: 1, parts: [] }) as HintResponse),
      giveUp: vi.fn(
        async () => ({ status: "gave_up", solution: {} }) as GiveUpResponse,
      ),
    };

    render(
      <PracticePlayer
        appearance="nextscholar"
        api={api}
        sessionId="69284c2d-018f-4ddb-8935-51918af14954"
      />,
    );

    fireEvent.change(await screen.findByLabelText(/Your answer/), {
      target: { value: "2^3 3^2 5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check final answer" }));

    expect(await screen.findByText("Check your answer")).toBeInTheDocument();
    expect(screen.getByText("Check format")).toBeInTheDocument();
    expect(screen.queryByText("Not yet")).not.toBeInTheDocument();
    expect(screen.queryByText("Try again")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Continue" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Check final answer" }),
    ).toBeEnabled();
    expect(screen.getByLabelText(/Your answer/)).toBeEnabled();
  });
});
