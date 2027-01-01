import { describe, expect, it } from "vitest";

import { config } from "@/proxy";

import { GET, HEAD } from "./route";

describe("/healthz", () => {
  it("answers ok without caching", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ status: "ok", service: "web" });
    expect(HEAD().status).toBe(200);
  });

  it("skips the sign-in session check, so monitors never touch Supabase", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/healthz")).toBe(false);
    expect(matcher.test("/home")).toBe(true);
    expect(matcher.test("/healthz-extra")).toBe(true);
  });
});
