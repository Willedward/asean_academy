import { describe, expect, it } from "vitest";

import { deviceForWidth, isCompact } from "./viewport";

describe("device from the app box width", () => {
  it("splits phone, tablet and desktop", () => {
    expect(deviceForWidth(390)).toBe("phone");
    expect(deviceForWidth(820)).toBe("tablet");
    expect(deviceForWidth(1280)).toBe("desktop");
    expect(isCompact("tablet")).toBe(true);
    expect(isCompact("desktop")).toBe(false);
  });
});
