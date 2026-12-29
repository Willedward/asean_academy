import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/e2e-session", () => ({
  E2E_SESSION_COOKIE: "e2e-session",
  isE2EAuthenticationEnabled: vi.fn(() => false),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: { claims: { sub: "test" } } }), signOut: vi.fn() },
  }),
}));

import { POST } from "./route";
import { isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";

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
    const response = await POST({ url: "http://0.0.0.0:10000/auth/signout" } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "https://nextscholar-review-web.onrender.com/login",
    );
  });

  it("returns local browser tests to their running web server", async () => {
    vi.mocked(isE2EAuthenticationEnabled).mockReturnValueOnce(true);
    const response = await POST({ url: "http://127.0.0.1:3100/auth/signout" } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("http://127.0.0.1:3100/login");
  });

  it("sends the parent page's sign-out back to the parent page after signing in", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://nextscholar.example";
    const body = new FormData();
    body.set("next", "/parent?lang=id");
    const response = await POST({ url: "https://nextscholar.example/auth/signout", formData: async () => body } as never);
    expect(response.headers.get("location")).toBe("https://nextscholar.example/login?next=%2Fparent%3Flang%3Did");

    body.set("next", "https://evil.example/");
    const outside = await POST({ url: "https://nextscholar.example/auth/signout", formData: async () => body } as never);
    expect(outside.headers.get("location")).toBe("https://nextscholar.example/login?next=%2Fonboarding");
  });
});
