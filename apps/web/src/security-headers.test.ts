import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "../security-headers";

describe("security headers", () => {
  const byKey = Object.fromEntries(securityHeaders().map((h) => [h.key, h.value]));

  it("sets the enforced headers", () => {
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(byKey["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(byKey["Permissions-Policy"]).toContain("camera=()");
    expect(byKey["Permissions-Policy"]).toContain("microphone=()");
    expect(byKey["Permissions-Policy"]).toContain("geolocation=()");
    expect(byKey["Strict-Transport-Security"]).toMatch(/max-age=\d+/);
  });

  it("only reports the CSP for now, and lets Turnstile and Supabase through", () => {
    expect(byKey["Content-Security-Policy"]).toBeUndefined();
    const csp = contentSecurityPolicy(false);
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com");
    expect(csp).toContain("frame-src 'self' https://challenges.cloudflare.com");
    expect(csp).toContain("https://*.supabase.co");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("unsafe-eval");
  });
});
