import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exchange: vi.fn(async () => ({ error: new Error("no verifier") as Error | null })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange } }),
}));

import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  mocks.exchange.mockClear();
});

describe("sign-in callback", () => {
  it("sends a failed sign-in to the public site, never the server's own address", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.nextscholar.app");
    const response = await GET(new Request("http://0.0.0.0:10000/auth/callback?code=x&next=%2Fhome"));
    expect(response.headers.get("location")).toBe(
      "https://www.nextscholar.app/login?error=auth_callback_failed&next=%2Fhome",
    );
  });

  it("sends a successful sign-in to the public site", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.nextscholar.app");
    mocks.exchange.mockResolvedValueOnce({ error: null });
    const response = await GET(new Request("http://0.0.0.0:10000/auth/callback?code=x&next=%2Fhome"));
    expect(response.headers.get("location")).toBe("https://www.nextscholar.app/home");
  });
});
