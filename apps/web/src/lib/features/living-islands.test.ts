import { describe, expect, it } from "vitest";

import { livingIslandsEnabled } from "./living-islands";

describe("livingIslandsEnabled", () => {
  it("is on in development and off in production by default", () => {
    expect(livingIslandsEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(livingIslandsEnabled({ NODE_ENV: "production" })).toBe(false);
  });

  it("follows an explicit setting", () => {
    expect(livingIslandsEnabled({ NODE_ENV: "production", ASEAN_ACADEMY_LIVING_ISLANDS: "true" })).toBe(true);
    expect(livingIslandsEnabled({ NODE_ENV: "development", ASEAN_ACADEMY_LIVING_ISLANDS: "off" })).toBe(false);
  });
});
