import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  StudentPanel,
  UsersPanel,
  QuestionsPanel,
  OperationsPanel,
  ReportsPanel,
} from "./admin-dashboard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const user = {
  learner_id: "00000000-0000-4000-8000-000000000001",
  email: "student@example.test",
  display_name: "Student",
  role: "student",
  updated_at: "2026-09-27T00:00:00Z",
  enrolments: [],
};

describe("administrator dashboard", () => {
  it("shows English lesson and checkpoint evidence on student detail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(
              url.includes("gat-progress") ? { learner_id: user.learner_id, available: true, draft_preview_only: true, purposes: [] } : url.includes("diagnostics")
                ? {
                    learner_id: user.learner_id,
                    history: [],
                    baseline: null,
                    endline: null,
                  }
                : {
                    student: {
                      ...user,
                      target_track: "g3-sec1-math",
                      enrolment_status: "active",
                      course_keys: ["g3-sec1-math"],
                      enrolled_at: "2026-10-01T00:00:00Z",
                      last_activity_at: "2026-10-29T00:00:00Z",
                      lessons_started: 0,
                      lessons_proficient: 0,
                      lessons_mastered: 0,
                      practice_sessions: 0,
                      attempts: 0,
                      correct_attempts: 0,
                      accuracy_percentage: 0,
                      retry_question_count: 0,
                    },
                    lessons: [],
                    difficulty_performance: [],
                    english_lessons: [
                      {
                        lesson_key: "e1-lesson-01",
                        state: "proficient",
                        question_count: 6,
                        resolved_count: 6,
                        correct_count: 5,
                        incorrect_count: 1,
                        retry_question_count: 1,
                        updated_at: "2026-10-29T00:00:00Z",
                      },
                    ],
                    english_checkpoints: [
                      {
                        module_code: "E1",
                        state: "not_passed",
                        attempt_count: 2,
                        last_session_id: "00000000-0000-4000-8000-000000000023",
                        last_form_key: "english-checkpoint-e1-vocabulary-b-v1",
                        last_percentage: 60,
                        updated_at: "2026-10-29T00:00:00Z",
                      },
                    ],
                  },
            ),
          ),
      ),
    );

    render(<StudentPanel learnerId={user.learner_id} />);

    expect(
      await screen.findByRole("heading", { name: "English lesson progress" }),
    ).toBeInTheDocument();
    expect(screen.getByText("E1 LESSON 01")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "English module checkpoints" }),
    ).toBeInTheDocument();
    expect(screen.getByText("not passed")).toBeInTheDocument();
    expect(screen.getByText("60%")).toBeInTheDocument();
    for (const name of [
      "English lesson progress table",
      "English module checkpoints table",
    ]) {
      expect(screen.getByRole("region", { name })).toHaveAttribute(
        "tabindex",
        "0",
      );
    }
  });

  it("requires an explicit confirmation before changing a role", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ users: [user], total: 1, limit: 25, offset: 0 }),
        ),
      );
    fetcher.mockImplementation(
      async (_url: string, init: RequestInit) =>
        new Response(
          JSON.stringify(
            init.method === "PATCH"
              ? { ...user, role: "content_admin" }
              : { users: [user], total: 1, limit: 25, offset: 0 },
          ),
        ),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<UsersPanel selfId="another-user" />);
    const role = await screen.findByRole("combobox", {
      name: "Role for student@example.test",
    });
    fireEvent.change(role, { target: { value: "content_admin" } });
    expect(
      fetcher.mock.calls.filter((call) => call[1].method === "PATCH"),
    ).toHaveLength(0);
    fireEvent.click(screen.getByText("Review role change"));
    fireEvent.click(screen.getByText("Confirm role change"));
    await waitFor(() =>
      expect(
        fetcher.mock.calls.filter((call) => call[1].method === "PATCH"),
      ).toHaveLength(1),
    );
  });

  it("does not offer confirmation for a blocked curriculum preview", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(
              url.includes("curriculum-preview")
                ? {
                    learner_id: user.learner_id,
                    course_key: "g3-sec1-math",
                    from_revision: 1,
                    target_revision: 2,
                    target_hash: "a".repeat(64),
                    active_sessions: 1,
                    incompatible_lessons: [],
                    allowed: false,
                    blockers: [
                      "Finish active practice/checkpoint sessions before moving.",
                    ],
                  }
                : {
                    users: [
                      {
                        ...user,
                        enrolments: [
                          {
                            course_key: "g3-sec1-math",
                            course_revision: 1,
                            status: "active",
                          },
                        ],
                      },
                    ],
                    total: 1,
                  },
            ),
          ),
      ),
    );
    render(<UsersPanel selfId="another-user" />);
    fireEvent.click(await screen.findByText("Preview course update"));
    await screen.findByText(
      "Finish active practice/checkpoint sessions before moving.",
    );
    expect(screen.queryByText("Confirm course update")).not.toBeInTheDocument();
  });

  it("sends difficulty and outcome filters to the backend", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ questions: [], total: 0, limit: 25, offset: 0 }),
        ),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<QuestionsPanel />);
    fireEvent.change(screen.getByLabelText("Difficulty"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Outcome"), {
      target: { value: "1.1" },
    });
    fireEvent.click(screen.getByText("Apply filters"));
    await waitFor(() =>
      expect(fetcher).toHaveBeenCalledWith(
        expect.stringContaining("difficulty=2&outcome=1.1"),
        expect.anything(),
      ),
    );
  });

  it("records a learner-visible report resolution without a browser prompt", async () => {
    const report = {
      report_id: "30000000-0000-4000-8000-000000000001",
      learner_id: user.learner_id,
      learner_email: user.email,
      session_id: null,
      question_key: "n1-l1-01",
      question_revision: 1,
      question_title: "Prime factorisation of 360",
      category: "possible_error",
      comment: "The wording may be ambiguous.",
      status: "in_review",
      resolution: null,
      created_at: "2026-09-30T00:00:00Z",
      updated_at: "2026-09-30T00:00:00Z",
      resolved_at: null,
    };
    const fetcher = vi.fn(
      async (_url: string, init: RequestInit) =>
        new Response(
          JSON.stringify(
            init.method === "PATCH"
              ? {
                  ...report,
                  status: "resolved",
                  resolution: "Confirmed and corrected in revision 2.",
                }
              : { reports: [report], total: 1 },
          ),
        ),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<ReportsPanel />);

    fireEvent.click(await screen.findByRole("button", { name: "Resolve" }));
    const confirmation = screen.getByRole("button", {
      name: "Confirm resolution",
    });
    expect(confirmation).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Resolution shown to the learner"), {
      target: { value: "Confirmed and corrected in revision 2." },
    });
    fireEvent.click(confirmation);

    await waitFor(() =>
      expect(
        fetcher.mock.calls.filter((call) => call[1].method === "PATCH"),
      ).toHaveLength(1),
    );
    const patch = fetcher.mock.calls.find((call) => call[1].method === "PATCH");
    expect(JSON.parse(String(patch?.[1].body))).toEqual({
      status: "resolved",
      resolution: "Confirmed and corrected in revision 2.",
    });
  });

  it("shows actionable content errors independently of system status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "content_out_of_sync",
                message: "Import required",
                request_id: "req-123",
              },
            }),
            { status: 503 },
          ),
      ),
    );
    render(<OperationsPanel />);
    await waitFor(() =>
      expect(
        screen.getAllByText("Import required Request ID: req-123"),
      ).toHaveLength(2),
    );
  });

  it("does not ask a content admin's browser for readiness evidence it may not see", async () => {
    const fetcher = vi.fn(async (url: string) =>
      new Response(
        JSON.stringify(
          url.includes("gat-progress")
            ? { learner_id: user.learner_id, available: true, draft_preview_only: true, purposes: [] }
            : {
                student: { ...user, attempts: 0, accuracy_percentage: 0, lessons_mastered: 0, retry_question_count: 0 },
                lessons: [], difficulty_performance: [], english_lessons: [], english_checkpoints: [],
              },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<StudentPanel learnerId={user.learner_id} />);
    expect(
      await screen.findByText("Only academic administrators can see readiness evidence."),
    ).toBeInTheDocument();
    expect(fetcher.mock.calls.some(([url]) => String(url).includes("diagnostics"))).toBe(false);
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("says plainly when no student has the id, and shows nothing else", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ error: { code: "student_not_found", message: "The requested student was not found.", request_id: "r1" } }),
          { status: 404 },
        ),
      ),
    );
    render(
      <StudentPanel academic learnerId={user.learner_id}>
        <p>AI tutor usage</p>
      </StudentPanel>,
    );
    expect(await screen.findByText(/No student has this id/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to students" })).toHaveAttribute("href", "/admin/students");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    expect(screen.queryByText("AI tutor usage")).not.toBeInTheDocument();
  });

  it("shows a parent as a parent, with no role picker", async () => {
    const parent = { ...user, learner_id: "00000000-0000-4000-8000-000000000009", email: "parent@example.test", role: "guardian" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ users: [parent], total: 1, limit: 25, offset: 0 }))),
    );
    render(<UsersPanel selfId="another-user" />);
    expect(await screen.findByText(/Parent account/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Role for parent@example.test" })).not.toBeInTheDocument();
  });
});

