import { describe, expect, it } from "vitest";

import { guessDevice } from "./landing";

const h = (values: Record<string, string>) => ({ get: (name: string) => values[name.toLowerCase()] ?? null });

describe("guessDevice", () => {
  it("guesses phone from the mobile client hint", () => {
    expect(guessDevice(h({ "sec-ch-ua-mobile": "?1" }))).toBe("phone");
  });
  it("guesses phone from an Android or iPhone user agent", () => {
    expect(guessDevice(h({ "user-agent": "Mozilla/5.0 (Linux; Android 11; moto g power) Chrome/130 Mobile Safari/537.36" }))).toBe("phone");
    expect(guessDevice(h({ "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148" }))).toBe("phone");
  });
  it("keeps desktop for tablets, desktops and missing headers", () => {
    expect(guessDevice(h({ "user-agent": "Mozilla/5.0 (Linux; Android 13; SM-X200) Chrome/130 Safari/537.36" }))).toBe("desktop");
    expect(guessDevice(h({ "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15", "sec-ch-ua-mobile": "?0" }))).toBe("desktop");
    expect(guessDevice(h({}))).toBe("desktop");
  });
});
