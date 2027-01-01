/*
 * The browser half of Sentry, loaded only when NEXT_PUBLIC_SENTRY_DSN is set.
 * Named imports from @sentry/browser (not the whole @sentry/nextjs bundle) keep the
 * download small for pupils on cheap phones. No replay, no tracing, no feedback widget.
 */
import {
  breadcrumbsIntegration,
  browserApiErrorsIntegration,
  dedupeIntegration,
  eventFiltersIntegration,
  functionToStringIntegration,
  globalHandlersIntegration,
  init,
  linkedErrorsIntegration,
} from "@sentry/browser";

import type { sentryOptions } from "./sentry-options";

export function startBrowserSentry(options: ReturnType<typeof sentryOptions>) {
  init({
    ...options,
    defaultIntegrations: false,
    integrations: [
      eventFiltersIntegration(),
      functionToStringIntegration(),
      browserApiErrorsIntegration(),
      // dom: false, so no clicks or typed text are recorded. The console integration is left out too.
      breadcrumbsIntegration({ dom: false }),
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
      dedupeIntegration(),
    ],
  });
}
