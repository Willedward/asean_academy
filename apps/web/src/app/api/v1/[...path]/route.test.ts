import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getVerifiedSession: vi.fn(),
  isAuthenticationConfigured: () => false,
}));

vi.mock("@/lib/server/learning-api-readiness", () => ({
  ensureLearningApiReady: vi.fn().mockResolvedValue(undefined),
}));

import { forwardedClientAddress } from "@/lib/server/client-address";

import { GET } from "./route";

describe("learning API proxy", () => {
  it("never caches authenticated diagrams across sign-out or permission changes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<svg></svg>", {
          headers: {
            "content-type": "image/svg+xml",
            "cache-control": "public, max-age=3600",
          },
        }),
      ),
    );
    const response = await GET(
      new NextRequest(
        "http://localhost/api/v1/content-assets/question/q/diagram",
      ),
      {
        params: Promise.resolve({
          path: ["content-assets", "question", "q", "diagram"],
        }),
      },
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    await expect(response.text()).resolves.toBe("<svg></svg>");
  });

  it("passes staff CSV downloads through with their file name", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("section,period_start\n", {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="ai-usage.csv"',
          },
        }),
      ),
    );
    const response = await GET(
      new NextRequest("http://localhost/api/v1/admin/ai-usage/csv"),
      { params: Promise.resolve({ path: ["admin", "ai-usage", "csv"] }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("ai-usage.csv");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.text()).resolves.toBe("section,period_start\n");
  });

  it("passes an empty 204 reply through instead of calling it a timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );
    const response = await GET(
      new NextRequest("http://localhost/api/v1/admin/deletion-requests/r1"),
      {
        params: Promise.resolve({
          path: ["admin", "deletion-requests", "r1"],
        }),
      },
    );
    expect(response.status).toBe(204);
    await expect(response.text()).resolves.toBe("");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not forward an upstream content-length after fetch decompression", async () => {
    const payload = { items: [{ stable_key: "g3-sec1-math" }] };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(payload), {
          headers: {
            "content-type": "application/json",
            "content-length": "5",
          },
        }),
      ),
    );

    const response = await GET(
      new NextRequest("http://localhost/api/v1/admin/content?limit=25"),
      { params: Promise.resolve({ path: ["admin", "content"] }) },
    );

    expect(response.headers.get("content-length")).toBeNull();
    await expect(response.json()).resolves.toEqual(payload);
  });

  it("sends a signed client address only when a secret is configured", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", { headers: { "content-type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const send = async () => {
      await GET(
        new NextRequest("http://localhost/api/v1/admin/content", {
          headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.7" },
        }),
        { params: Promise.resolve({ path: ["admin", "content"] }) },
      );
      const init = fetchMock.mock.lastCall?.at(1) as unknown as RequestInit;
      return init.headers as Headers;
    };

    vi.stubEnv("ASEAN_ACADEMY_ABUSE_HASH_SECRET", "");
    expect((await send()).get("x-academy-client-address")).toBeNull();

    vi.stubEnv("ASEAN_ACADEMY_ABUSE_HASH_SECRET", "test-secret");
    const headers = await send();
    expect(headers.get("x-academy-client-address")).toBe("203.0.113.7");
    expect(headers.get("x-academy-client-address-signature")).toBe(
      "2122bc91ce2ddbe6a40a41de2babfb9bb875f51ac727e452281448662dca27f5",
    );

    // The separate client-address secret wins over the old shared one once set.
    vi.stubEnv("ASEAN_ACADEMY_ABUSE_HASH_SECRET", "other-secret");
    vi.stubEnv("ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET", "test-secret");
    expect((await send()).get("x-academy-client-address-signature")).toBe(
      "2122bc91ce2ddbe6a40a41de2babfb9bb875f51ac727e452281448662dca27f5",
    );
  });

  it("revalidates lessons and the course list with the API's ETag", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 304,
          headers: { etag: '"abc"', "cache-control": "private, no-cache" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    for (const path of [["lessons", "n1-lesson-01"], ["courses"]]) {
      const response = await GET(
        new NextRequest(`http://localhost/api/v1/${path.join("/")}`, {
          headers: { "if-none-match": '"abc"' },
        }),
        { params: Promise.resolve({ path }) },
      );
      const init = fetchMock.mock.lastCall?.at(1) as unknown as RequestInit;
      expect((init.headers as Headers).get("if-none-match")).toBe('"abc"');
      expect(response.status).toBe(304);
      expect(response.headers.get("etag")).toBe('"abc"');
      expect(response.headers.get("cache-control")).toBe("private, no-cache");
      await expect(response.text()).resolves.toBe("");
    }
  });

  it("keeps every other path private, no-store and drops If-None-Match and ETag", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("{}", {
          headers: { "content-type": "application/json", etag: '"abc"' },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    for (const path of [
      ["courses", "g3-sec1-math", "map"],
      ["lessons", "n1-lesson-01", "history"],
      ["progress"],
      ["english", "lessons", "e1-lesson-01"],
    ]) {
      const response = await GET(
        new NextRequest(`http://localhost/api/v1/${path.join("/")}`, {
          headers: { "if-none-match": '"abc"' },
        }),
        { params: Promise.resolve({ path }) },
      );
      const init = fetchMock.mock.lastCall?.at(1) as unknown as RequestInit;
      expect((init.headers as Headers).get("if-none-match")).toBeNull();
      expect(response.headers.get("etag")).toBeNull();
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("keeps no-store on a lesson error even if the API sent an ETag", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            status: 403,
            headers: { "content-type": "application/json", etag: '"abc"' },
          }),
      ),
    );
    const response = await GET(
      new NextRequest("http://localhost/api/v1/lessons/n1-lesson-02"),
      { params: Promise.resolve({ path: ["lessons", "n1-lesson-02"] }) },
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("etag")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("ignores client-supplied leading X-Forwarded-For entries", () => {
    expect(forwardedClientAddress("1.2.3.4, 203.0.113.7")).toBe("203.0.113.7");
    expect(forwardedClientAddress("203.0.113.7")).toBe("203.0.113.7");
    expect(forwardedClientAddress("1.2.3.4, 203.0.113.7, 10.0.0.2", 2)).toBe(
      "203.0.113.7",
    );
    expect(forwardedClientAddress("203.0.113.7", 3)).toBe("203.0.113.7");
    expect(forwardedClientAddress(" , ")).toBeUndefined();
    expect(forwardedClientAddress(null)).toBeUndefined();
  });
});
