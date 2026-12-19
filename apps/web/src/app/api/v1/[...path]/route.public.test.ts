import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getVerifiedSession: vi.fn().mockResolvedValue(null),
  isAuthenticationConfigured: () => true,
}));

vi.mock("@/lib/server/learning-api-readiness", () => ({
  ensureLearningApiReady: vi.fn().mockResolvedValue(undefined),
}));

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
});
