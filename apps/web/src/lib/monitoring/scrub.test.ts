import type { ErrorEvent } from "@sentry/browser";
import { describe, expect, it } from "vitest";

import { ERROR_REPORTS_OPT_IN_KEY, browserReportsAllowed, sampleRate, sentryOptions } from "./sentry-options";
import { scrubBreadcrumb, scrubEvent, scrubText, scrubUrl } from "./scrub";

const CHILD_ESSAY = "My name is Budi Santoso and my dream is to study in Singapore";

function richEvent(): ErrorEvent {
  return {
    type: undefined,
    message: "Failed for budi@example.com on +62 812 3456 7890",
    user: { id: "learner-1", email: "budi@example.com", username: "Budi", ip_address: "1.2.3.4" },
    extra: { essay: CHILD_ESSAY, answer: "42" },
    server_name: "render-host",
    tags: { route: "/home/english/essays", who: "parent wa 081234567890" },
    request: {
      url: "https://nextscholar.id/pay/status?token=abc&utm_source=instagram&utm_campaign=reel01#status=SECRETTOKEN",
      method: "POST",
      data: { parent_name: "Ibu Sari", child_email: "budi@example.com", essay: CHILD_ESSAY },
      cookies: { "sb-access-token": "jwt" },
      headers: { cookie: "sb=1", referer: "https://nextscholar.id/join?name=Budi", "user-agent": "x" },
      query_string: "token=abc&name=Budi",
      env: { REMOTE_ADDR: "1.2.3.4" },
    },
    contexts: {
      os: { name: "Android" },
      browser: { name: "Chrome" },
      state: { state: { type: "zustand", value: { draft: CHILD_ESSAY } } },
      form: { answer: "x = 7" },
    },
    exception: {
      values: [
        {
          type: "Error",
          value: `Could not save essay for budi@example.com: ${CHILD_ESSAY.slice(0, 20)}`,
          stacktrace: {
            frames: [
              {
                filename: "app:///_next/static/chunks/essay.js",
                abs_path: "https://nextscholar.id/_next/static/chunks/essay.js?v=1&name=Budi",
                vars: { essay: CHILD_ESSAY, answer: "x = 7" },
              },
            ],
          },
        },
      ],
    },
    breadcrumbs: [
      { category: "ui.input", message: "input[name=answer] typed 'x = 7'" },
      { category: "ui.click", message: "button.submit 'Send to tutor'" },
      { category: "console", message: CHILD_ESSAY },
      {
        category: "fetch",
        message: "POST /api/v1/tutor",
        data: { method: "POST", status_code: 500, url: "/api/v1/tutor?message=help+me&utm_medium=social", body: CHILD_ESSAY },
      },
      { category: "navigation", data: { from: "/join?name=Budi&utm_source=ig", to: "/pay#token=SECRET" } },
    ],
  };
}

describe("scrubEvent", () => {
  const clean = scrubEvent(richEvent());
  const json = JSON.stringify(clean);

  it("drops the user, extras and server name", () => {
    expect(clean.user).toBeUndefined();
    expect(clean.extra).toBeUndefined();
    expect(clean.server_name).toBeUndefined();
  });

  it("keeps only the path, utm tags and method of the request", () => {
    expect(clean.request).toEqual({
      url: "https://nextscholar.id/pay/status?utm_source=instagram&utm_campaign=reel01",
      method: "POST",
    });
  });

  it("keeps device contexts and drops app state and form contexts", () => {
    expect(Object.keys(clean.contexts ?? {}).sort()).toEqual(["browser", "os"]);
  });

  it("removes stack frame variables and cleans frame addresses", () => {
    const frame = clean.exception?.values?.[0]?.stacktrace?.frames?.[0];
    expect(frame?.vars).toBeUndefined();
    expect(frame?.abs_path).toBe("https://nextscholar.id/_next/static/chunks/essay.js");
  });

  it("drops click, typing and console breadcrumbs and cleans the rest", () => {
    expect(clean.breadcrumbs?.map((crumb) => crumb.category)).toEqual(["fetch", "navigation"]);
    expect(clean.breadcrumbs?.[0]?.data).toEqual({ method: "POST", status_code: 500, url: "/api/v1/tutor?utm_medium=social" });
    expect(clean.breadcrumbs?.[1]?.data).toEqual({ from: "/join?utm_source=ig", to: "/pay" });
  });

  it("never sends names, emails, phone numbers, essays, answers, cookies or tokens", () => {
    for (const secret of [
      "budi@example.com",
      "Budi Santoso",
      "Ibu Sari",
      "812 3456 7890",
      "081234567890",
      "my dream",
      "x = 7",
      "sb-access-token",
      "SECRETTOKEN",
      "token=abc",
      "name=Budi",
      "1.2.3.4",
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it("masks emails and numbers inside the error message and tags", () => {
    expect(clean.message).toBe("Failed for [email] on [number]");
    expect(clean.tags?.who).toBe("parent wa [number]");
  });
});

describe("scrub helpers", () => {
  it("masks long tokens and cuts long text", () => {
    expect(scrubText("token eyJhbGciOiJIUzI1NiJ9abcdefghijklmnopqrstuvwxyz.payload.sig")).toBe("token [token]");
    expect(scrubText("a".repeat(400)).length).toBeLessThanOrEqual(301);
  });

  it("handles relative and broken URLs", () => {
    expect(scrubUrl("/home?answer=7")).toBe("/home");
    expect(scrubUrl(undefined)).toBeUndefined();
  });

  it("keeps other breadcrumbs without their data", () => {
    expect(scrubBreadcrumb({ category: "sentry.event", message: "mail budi@example.com", data: { essay: "x" } })).toEqual({
      category: "sentry.event",
      message: "mail [email]",
      data: undefined,
    });
  });
});

describe("sentryOptions", () => {
  it("is off without a DSN and never sends default personal data", () => {
    const browser = sentryOptions("browser", {});
    expect(browser.dsn).toBe("");
    expect(browser.sendDefaultPii).toBe(false);
    expect("replaysSessionSampleRate" in browser).toBe(false);
    expect("tracesSampleRate" in browser).toBe(false);
  });

  it("samples browser errors at 25% and caps them at 5 per page", () => {
    const browser = sentryOptions("browser", { NEXT_PUBLIC_SENTRY_DSN: "https://k@o1.ingest.sentry.io/1" });
    expect(browser.sampleRate).toBe(0.25);
    const sent = Array.from({ length: 8 }, () => browser.beforeSend(richEvent())).filter(Boolean);
    expect(sent).toHaveLength(5);
  });

  it("sends every server error by default and reads SENTRY_DSN", () => {
    const server = sentryOptions("server", { SENTRY_DSN: " https://k@o1.ingest.sentry.io/2 " });
    expect(server.dsn).toBe("https://k@o1.ingest.sentry.io/2");
    expect(server.sampleRate).toBe(1);
  });

  it("reports from learner pages only after the learner opts in", () => {
    const store = (value: string | null) => ({ getItem: (key: string) => (key === ERROR_REPORTS_OPT_IN_KEY ? value : null) });
    expect(browserReportsAllowed("/join", null)).toBe(true);
    expect(browserReportsAllowed("/home", null)).toBe(false);
    expect(browserReportsAllowed("/home", store(null))).toBe(false);
    expect(browserReportsAllowed("/login", store("off"))).toBe(false);
    expect(browserReportsAllowed("/home", store("on"))).toBe(true);
    expect(browserReportsAllowed("/home", { getItem: () => { throw new Error("blocked"); } })).toBe(false);
  });

  it("accepts only sample rates from 0 to 1", () => {
    expect(sampleRate("0.1", 1)).toBe(0.1);
    expect(sampleRate("2", 1)).toBe(1);
    expect(sampleRate("", 0.5)).toBe(0.5);
    expect(sampleRate("abc", 0.5)).toBe(0.5);
  });
});
