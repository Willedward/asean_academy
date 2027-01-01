/*
 * Browser error reports (Sentry). Off unless NEXT_PUBLIC_SENTRY_DSN is set at build time, and on the learner side
 * also off unless the learner opted in (browserReportsAllowed in lib/monitoring/sentry-options.ts).
 * The SDK is loaded only when it is on, so pupils on cheap phones download nothing extra otherwise.
 * No session replay, no tracing, and no click or typing breadcrumbs. See lib/monitoring/scrub.ts.
 */
import { browserReportsAllowed, sentryOptions } from "@/lib/monitoring/sentry-options";

const options = sentryOptions("browser", {
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
  NEXT_PUBLIC_SENTRY_RELEASE: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
  NEXT_PUBLIC_SENTRY_SAMPLE_RATE: process.env.NEXT_PUBLIC_SENTRY_SAMPLE_RATE,
});

function storage(): Pick<Storage, "getItem"> | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

if (options.dsn && browserReportsAllowed(window.location.pathname, storage())) {
  import("@/lib/monitoring/sentry-browser")
    .then(({ startBrowserSentry }) => startBrowserSentry(options))
    .catch(() => {
      /* Error reporting must never break the page. */
    });
}
