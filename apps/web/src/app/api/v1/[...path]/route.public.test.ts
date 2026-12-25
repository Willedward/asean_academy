import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getVerifiedSession: vi.fn().mockResolvedValue(null),
  isAuthenticationConfigured: () => true,
}));

vi.mock("@/lib/server/learning-api-readiness", () => ({
  ensureLearningApiReady: vi.fn().mockResolvedValue(undefined),
}));

import { getVerifiedSession } from "@/lib/auth/session";

import { POST } from "./route";

function post(path: string) {
  return POST(
    new NextRequest(`http://localhost/api/v1/${path}`, {
      method: "POST",
      body: JSON.stringify({ token: "t" }),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ path: path.split("/") }) },
  );
}

describe("learning API proxy without a signed-in session", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    "payments",
    "payments/amount",
    "payments/status",
    "payments/upgrade-options",
    "payments/upgrade",
  ])("forwards the parent payment path %s", async (path) => {
    const upstream = vi
      .fn()
      .mockResolvedValue(
        new Response("{}", { headers: { "content-type": "application/json" } }),
      );
    vi.stubGlobal("fetch", upstream);
    const response = await post(path);
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });

  it("refuses learner paths without a session", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const response = await post("practice/sessions");
    expect(upstream).not.toHaveBeenCalled();
    expect(response.status).toBe(401);
  });

  it("sends a signed-in parent's token with the amount request only", async () => {
    vi.mocked(getVerifiedSession).mockResolvedValue({
      accessToken: "parent-token",
    } as Awaited<ReturnType<typeof getVerifiedSession>>);
    const upstream = vi
      .fn()
      .mockResolvedValue(
        new Response("{}", { headers: { "content-type": "application/json" } }),
      );
    vi.stubGlobal("fetch", upstream);
    await post("payments/amount");
    await post("payments");
    const sent = upstream.mock.calls.map(
      ([, init]) => (init as RequestInit).headers as Headers,
    );
    expect(sent[0]?.get("authorization")).toBe("Bearer parent-token");
    expect(sent[1]?.get("authorization")).toBeNull();
    vi.mocked(getVerifiedSession).mockResolvedValue(null);
  });
});
