/*
 * Server error reports (Sentry). Off unless SENTRY_DSN (or NEXT_PUBLIC_SENTRY_DSN) is set.
 * Every report passes through lib/monitoring/scrub.ts first: no cookies, bodies, headers or users.
 */
import type { Instrumentation } from "next";

import { sentryOptions } from "@/lib/monitoring/sentry-options";

function serverDsnSet(): boolean {
  return Boolean((process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN)?.trim());
}

export async function register() {
  if (!serverDsnSet()) return;
  if (process.env.NEXT_RUNTIME !== "nodejs" && process.env.NEXT_RUNTIME !== "edge") return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    ...sentryOptions("server", process.env),
    // Never attach local variables to stack frames: they can hold answers or essays.
    includeLocalVariables: false,
  });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!serverDsnSet()) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
