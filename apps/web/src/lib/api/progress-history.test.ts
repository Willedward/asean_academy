import createClient from "openapi-fetch";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { paths } from "./schema";

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();

// openapi-fetch needs an absolute URL outside the browser.
vi.mock("./client", () => ({
  createApiClient: () =>
    createClient<paths>({
      baseUrl: "http://learning.test",
      fetch: (request: Request) => fetchMock(request),
    }),
}));

import { getLessonHistory, getPracticeDays } from "./progress-history";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubEnv("NEXT_PUBLIC_USE_API_FIXTURES", "false");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("progress history API helpers", () => {
  it("requests one lesson's history by key", async () => {
    const history = {
      learner_id: "learner",
      course_key: "g3-sec1-math",
      lesson_key: "n1-lesson-01",
      lesson_title: "Primes and prime factorisation",
      state: "proficient",
      progress_word: "Learned",
      sessions: [],
    };
    fetchMock.mockResolvedValue(json(history));

    await expect(getLessonHistory("n1-lesson-01")).resolves.toEqual(history);

    const request = fetchMock.mock.calls[0]![0];
    expect(request.method).toBe("GET");
    expect(new URL(request.url).pathname).toBe(
      "/api/v1/progress/lessons/n1-lesson-01/history",
    );
  });

  it("sends the requested local day range and nothing else", async () => {
    fetchMock.mockImplementation(async () =>
      json({
        learner_id: "learner",
        timezone: "Asia/Jakarta",
        today: "2026-12-03",
        from_date: "2026-11-01",
        to_date: "2026-11-30",
        source: "learning_activity",
        days: ["2026-11-10"],
      }),
    );

    const days = await getPracticeDays({ from: "2026-11-01", to: "2026-11-30" });
    await getPracticeDays();

    expect(days.days).toEqual(["2026-11-10"]);
    const ranged = new URL(fetchMock.mock.calls[0]![0].url);
    expect(ranged.pathname).toBe("/api/v1/progress/practice-days");
    expect(Object.fromEntries(ranged.searchParams)).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(new URL(fetchMock.mock.calls[1]![0].url).search).toBe("");
  });

  it("surfaces the API's message when a range is refused", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "practice_days_range_too_long",
            message: "Request at most 366 days at a time.",
            request_id: "request",
          },
        },
        422,
      ),
    );

    await expect(
      getPracticeDays({ from: "2025-01-01", to: "2026-12-31" }),
    ).rejects.toThrow("Request at most 366 days at a time.");
  });

  it("refuses to run against fixtures", async () => {
    vi.stubEnv("NEXT_PUBLIC_USE_API_FIXTURES", "true");

    await expect(getPracticeDays()).rejects.toThrow(
      "Learner progress requires the local learning API.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
