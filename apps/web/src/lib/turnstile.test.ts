import { afterEach, describe, expect, it, vi } from "vitest";

import { turnstileFailedText, turnstileSiteKey, turnstileToken } from "./turnstile";

afterEach(() => vi.unstubAllEnvs());

describe("turnstile", () => {
  it("is off without a site key, so the forms send what they sent before", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    expect(turnstileSiteKey()).toBeNull();
    await expect(turnstileToken("id")).resolves.toBeNull();
    expect(document.querySelector('script[src*="challenges.cloudflare.com"]')).toBeNull();
  });

  it("speaks both languages when it fails", () => {
    expect(turnstileFailedText("id")).toMatch(/robot/);
    expect(turnstileFailedText("en")).toMatch(/Reload the page/);
  });
});
