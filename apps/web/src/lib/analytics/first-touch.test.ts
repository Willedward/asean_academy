import { describe, expect, it } from "vitest";

import {
  captureFirstTouch,
  cleanTag,
  FIRST_TOUCH_KEY,
  readFirstTouch,
  sourceSlug,
  tagsFromSearch,
} from "./first-touch";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

const DAY = 86_400_000;

describe("first touch", () => {
  it("reads all five utm tags and our own source", () => {
    expect(
      tagsFromSearch(
        "?utm_source=Instagram&utm_medium=social&utm_campaign=Reel 01&utm_content=hook-a&utm_term=beasiswa&source=ig-bio&x=1",
        5,
      ),
    ).toEqual({
      at: 5,
      utm_source: "instagram",
      utm_medium: "social",
      utm_campaign: "reel-01",
      utm_content: "hook-a",
      utm_term: "beasiswa",
      source: "ig-bio",
    });
  });

  it("returns null when the link has no tags", () => {
    expect(tagsFromSearch("?lang=id", 1)).toBeNull();
  });

  it("drops values that look like an email or phone number", () => {
    expect(cleanTag("budi@example.com")).toBeUndefined();
    expect(cleanTag("+62 812 3456 7890")).toBeUndefined();
    expect(cleanTag("reel-2027")).toBe("reel-2027");
  });

  it("keeps the first link for 30 days, then takes a new one", () => {
    const storage = memoryStorage();
    captureFirstTouch("?utm_source=instagram&utm_campaign=reel01", storage, 0);
    expect(captureFirstTouch("?utm_source=whatsapp", storage, 10 * DAY)?.utm_source).toBe("instagram");
    expect(captureFirstTouch("?utm_source=whatsapp", storage, 31 * DAY)?.utm_source).toBe("whatsapp");
  });

  it("does not store anything when there are no tags", () => {
    const storage = memoryStorage();
    expect(captureFirstTouch("", storage, 0)).toBeNull();
    expect(storage.data.has(FIRST_TOUCH_KEY)).toBe(false);
  });

  it("survives broken or blocked storage", () => {
    const storage = memoryStorage();
    storage.setItem(FIRST_TOUCH_KEY, "{not json");
    expect(readFirstTouch(storage, 0)).toBeNull();
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(captureFirstTouch("?utm_source=ig", blocked, 0)?.utm_source).toBe("ig");
    expect(captureFirstTouch("?utm_source=ig", null, 0)?.utm_source).toBe("ig");
  });
});

describe("sourceSlug", () => {
  it("prefers our own source, then utm_source and campaign", () => {
    expect(sourceSlug({ at: 0, source: "ig-bio", utm_source: "instagram" })).toBe("ig-bio");
    expect(sourceSlug({ at: 0, utm_source: "instagram", utm_campaign: "reel_01.v2" })).toBe("instagram-reel-01-v2");
    expect(sourceSlug(null)).toBeUndefined();
  });

  it("always matches the waitlist pattern", () => {
    const slug = sourceSlug({ at: 0, utm_source: "a".repeat(39), utm_campaign: "b".repeat(30) });
    expect(slug).toMatch(/^[a-z0-9-]{1,40}$/);
    expect(slug?.endsWith("-")).toBe(false);
  });
});
