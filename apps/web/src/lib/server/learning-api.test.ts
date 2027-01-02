import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/learning-api-readiness", () => ({
  ensureLearningApiReady: vi.fn().mockResolvedValue(undefined),
}));

import type { VerifiedSession } from "@/lib/auth/session";

import {
  clearRevalidatedBodies,
  getServerLesson,
  getServerProgress,
  ServerLearningApiError,
} from "./learning-api";

const session = { accessToken: "token" } as VerifiedSession;
const lesson = { stable_key: "n1-lesson-01", revision: 3 };

function headersOf(fetchMock: ReturnType<typeof vi.fn>, call: number) {
  return (fetchMock.mock.calls[call]?.[1] as RequestInit).headers as Record<string, string>;
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearRevalidatedBodies();
});

describe("server lesson revalidation", () => {
  it("sends the remembered ETag and reuses the body on 304", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(lesson), {
          headers: { "content-type": "application/json", etag: '"v3"' },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 304, headers: { etag: '"v3"' } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getServerLesson(session, "n1-lesson-01")).resolves.toEqual(lesson);
    expect(headersOf(fetchMock, 0)["If-None-Match"]).toBeUndefined();
    await expect(getServerLesson(session, "n1-lesson-01")).resolves.toEqual(lesson);
    expect(headersOf(fetchMock, 1)["If-None-Match"]).toBe('"v3"');
    expect(headersOf(fetchMock, 1).Authorization).toBe("Bearer token");
  });

  it("takes a new body when the revision changed and still surfaces access errors", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(lesson), { headers: { etag: '"v3"' } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...lesson, revision: 4 }), { headers: { etag: '"v4"' } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "plan_upgrade_required", message: "x" } }), {
          status: 403,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await getServerLesson(session, "n1-lesson-01");
    await expect(getServerLesson(session, "n1-lesson-01")).resolves.toMatchObject({ revision: 4 });
    await expect(getServerLesson(session, "n1-lesson-01")).rejects.toBeInstanceOf(
      ServerLearningApiError,
    );
    expect(headersOf(fetchMock, 2)["If-None-Match"]).toBe('"v4"');
  });

  it("never revalidates learner-specific reads", async () => {
    const fetchMock = vi.fn(
      async () => new Response("{}", { headers: { etag: '"p"' } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await getServerProgress(session);
    await getServerProgress(session);
    expect(headersOf(fetchMock, 1)["If-None-Match"]).toBeUndefined();
  });
});
