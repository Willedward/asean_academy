import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/e2e-session", () => ({
  E2E_SESSION_COOKIE: "e2e-session",
  isE2EAuthenticationEnabled: () => false,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "test" } } }), signOut: vi.fn() },
  }),
}));

import { POST } from "./route";

const previousSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const previousRenderUrl = process.env.RENDER_EXTERNAL_URL;

afterEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = previousSiteUrl;
  process.env.RENDER_EXTERNAL_URL = previousRenderUrl;
});

describe("hosted sign-out", () => {
  it("redirects to Render's public origin instead of its internal host", async () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.RENDER_EXTERNAL_URL = "https://nextscholar-review-web.onrender.com";
    const response = await POST();

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "https://nextscholar-review-web.onrender.com/login",
    );
  });
});
