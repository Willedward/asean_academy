import { beforeEach, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
vi.mock("./client", () => ({ createApiClient: () => ({ POST: post }) }));

import { ApiRequestError } from "./errors";
import { createPracticeSession } from "./practice";
import { startLesson } from "./progress";

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({
    error: {
      error: {
        code: "lesson_locked",
        message: "Complete the prerequisite.",
        request_id: "req-1",
      },
    },
    response: { status: 409 },
  });
});

it.each([
  ["lesson", () => startLesson("n1-lesson-02")],
  ["practice", () => createPracticeSession("n1-lesson-02")],
])("preserves the API error code for %s start", async (_kind, start) => {
  const error = await start().catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ApiRequestError);
  expect(error).toMatchObject({
    code: "lesson_locked",
    status: 409,
    requestId: "req-1",
  });
});
