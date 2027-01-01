/*
 * One place for the Sentry settings used by the browser and the server.
 * Sentry is off unless a DSN is set: NEXT_PUBLIC_SENTRY_DSN for the browser,
 * SENTRY_DSN (or NEXT_PUBLIC_SENTRY_DSN) for the server.
 *
 * Free plan budget (Sentry Developer plan, about 5,000 errors a month):
 * - the browser sends 25% of errors by default and at most 5 per page load,
 * - the server sends every error (they are rarer and matter more),
 * - no performance tracing, no session replay, no profiling.
 * Change the rates with NEXT_PUBLIC_SENTRY_SAMPLE_RATE / SENTRY_SAMPLE_RATE (0 to 1).
 */
import type { Breadcrumb, ErrorEvent } from "@sentry/browser";

import { scrubBreadcrumb, scrubEvent } from "./scrub";

/** Noise from browser extensions and old phones that we cannot fix. */
export const IGNORE_ERRORS = [
  "ResizeObserver loop limit exceeded",
  "ResizeObserver loop completed with undelivered notifications",
  "Non-Error promise rejection captured",
  /^Script error\.?$/,
  /chrome-extension:\/\//,
  /moz-extension:\/\//,
];

export function sampleRate(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  return raw !== undefined && raw.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback;
}

export type SentryRuntime = "browser" | "server";

/** Settings shared by both runtimes. `dsn` must be non-empty: callers skip init otherwise. */
export function sentryOptions(runtime: SentryRuntime, env: Record<string, string | undefined>) {
  const browser = runtime === "browser";
  const dsn = (browser ? env.NEXT_PUBLIC_SENTRY_DSN : env.SENTRY_DSN || env.NEXT_PUBLIC_SENTRY_DSN)?.trim() ?? "";
  let sentThisPage = 0;
  return {
    dsn,
    environment: (browser ? env.NEXT_PUBLIC_SENTRY_ENVIRONMENT : env.SENTRY_ENVIRONMENT || env.NEXT_PUBLIC_SENTRY_ENVIRONMENT) || "preview",
    release: env.NEXT_PUBLIC_SENTRY_RELEASE || env.RENDER_GIT_COMMIT || undefined,
    sendDefaultPii: false,
    sampleRate: browser
      ? sampleRate(env.NEXT_PUBLIC_SENTRY_SAMPLE_RATE, 0.25)
      : sampleRate(env.SENTRY_SAMPLE_RATE, 1),
    maxBreadcrumbs: 30,
    ignoreErrors: IGNORE_ERRORS,
    beforeSend(event: ErrorEvent): ErrorEvent | null {
      if (browser) {
        if (sentThisPage >= 5) return null;
        sentThisPage += 1;
      }
      return scrubEvent(event);
    },
    beforeBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
      return scrubBreadcrumb(crumb);
    },
  };
}
