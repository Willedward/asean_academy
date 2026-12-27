import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanProps,
  isParentPublicPath,
  MAX_EVENTS_PER_PAGE,
  pageUrl,
  referrerOrigin,
  trackEvent,
  trackPageView,
} from "./umami";

afterEach(() => {
  delete (window as unknown as { umami?: unknown }).umami;
  window.history.replaceState(null, "", "/");
});

function fakeUmami() {
  const track = vi.fn();
  (window as unknown as { umami: { track: typeof track } }).umami = { track };
  return track;
}

describe("which pages are counted", () => {
  it.each(["/", "/join", "/plans", "/reading-at-home", "/parent", "/pay", "/pay/status"])("counts parent page %s", (path) => {
    expect(isParentPublicPath(path)).toBe(true);
  });

  it.each([
    "/home",
    "/home/english/essays/abc",
    "/home/lessons/n1",
    "/learn",
    "/onboarding",
    "/login",
    "/admin",
    "/ask-parent",
    "/gat-test",
    "/diagnostics/1",
    "/english/essays/1",
    "/joinx",
    "/payments",
  ])("never counts %s", (path) => {
    expect(isParentPublicPath(path)).toBe(false);
  });
});

describe("what is sent", () => {
  it("keeps only allowed keys with short slug values", () => {
    expect(
      cleanProps({ lang: "ID", source: "ig-bio", name: "Budi", field: "whatsapp", grade: "Primary 6", plan: "c0ffee12-3456-7890" }),
    ).toEqual({ lang: "id", source: "ig-bio", field: "whatsapp", grade: "primary-6" });
    expect(cleanProps({ source: "budi@example.com", who: "081234567890" })).toEqual({});
  });

  it("puts only the path and campaign tags in the page address", () => {
    expect(pageUrl("/join", { at: 0, utm_source: "instagram", utm_campaign: "reel01", source: "x" })).toBe(
      "/join?utm_source=instagram&utm_campaign=reel01",
    );
    expect(pageUrl("/plans", null)).toBe("/plans");
  });

  it("keeps only the referrer's site", () => {
    expect(referrerOrigin("https://l.instagram.com/?u=https%3A%2F%2Fnextscholar.id&e=abc")).toBe("https://l.instagram.com");
    expect(referrerOrigin("not a url")).toBe("");
  });
});

describe("tracking calls", () => {
  it("does nothing when Umami is not loaded", () => {
    expect(() => trackEvent("join_started", { lang: "id" })).not.toThrow();
  });

  it("sends a clean page view on a parent page and nothing on a child page", () => {
    const track = fakeUmami();
    trackPageView("/home", null);
    expect(track).not.toHaveBeenCalled();
    trackPageView("/join", { at: 0, utm_source: "ig" });
    expect(track).toHaveBeenCalledTimes(1);
    const build = track.mock.calls[0]?.[0] as (props: Record<string, unknown>) => Record<string, unknown>;
    expect(build({ website: "w", url: "/join?name=Budi" })).toMatchObject({ website: "w", url: "/join?utm_source=ig" });
  });

  it("sends events only on parent pages, with the source, and caps them per page", () => {
    const track = fakeUmami();
    window.history.replaceState(null, "", "/home");
    trackEvent("join_started", { lang: "en" });
    expect(track).not.toHaveBeenCalled();

    window.history.replaceState(null, "", "/join");
    trackPageView("/join", null);
    track.mockClear();
    for (let i = 0; i < MAX_EVENTS_PER_PAGE + 3; i += 1) trackEvent("join_error", { field: "name" }, { at: 0, source: "ig-bio" });
    expect(track).toHaveBeenCalledTimes(MAX_EVENTS_PER_PAGE);
    expect(track).toHaveBeenCalledWith("join_error", { source: "ig-bio", field: "name" });
  });
});
