/*
 * Strips personal data from Sentry error reports before they leave the app.
 *
 * NextScholar is used by children. A report must never carry a child's name, email,
 * answers, essays, tutor chat, the parent's WhatsApp number or a payment screenshot.
 * So we keep only what helps find the bug: the error type and message (with emails,
 * phone numbers and tokens masked), the stack, the page path and a few safe
 * breadcrumbs. Everything else is dropped, even if it looks harmless.
 */
import type { Breadcrumb, ErrorEvent } from "@sentry/browser";

/** Query parameters we keep: campaign tags only. Every other parameter is dropped. */
const KEEP_PARAM = /^utm_(source|medium|campaign|content|term)$/;

/** Context blocks that describe the device or runtime, never the person. */
const SAFE_CONTEXTS = new Set(["os", "browser", "device", "runtime", "app", "trace", "culture", "cloud_resource", "nextjs"]);

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/* Phone numbers such as +62 812 3456 7890 or 081234567890 (8 or more digits, with spaces or dashes). */
const PHONE = /\+?\d[\d\s().-]{6,}\d/g;
/* Long opaque strings: session tokens, JWTs, status links. */
const TOKEN = /\b[A-Za-z0-9_-]{32,}(?:\.[A-Za-z0-9_-]+){0,2}\b/g;
const MAX_TEXT = 300;

/** Masks emails, phone numbers and tokens, and cuts long text. */
export function scrubText(value: string): string {
  const masked = value.replace(EMAIL, "[email]").replace(TOKEN, "[token]").replace(PHONE, "[number]");
  return masked.length > MAX_TEXT ? `${masked.slice(0, MAX_TEXT)}…` : masked;
}

/** Keeps the address and path, drops the fragment and every query parameter except utm_*. */
export function scrubUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  try {
    const absolute = /^[a-z][a-z0-9+.-]*:/i.test(raw);
    const url = new URL(raw, "http://relative.invalid");
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (KEEP_PARAM.test(key)) kept.set(key, value.slice(0, 60));
    });
    const base = absolute ? `${url.origin}${url.pathname}` : url.pathname;
    const query = kept.toString();
    return scrubText(base) + (query ? `?${query}` : "");
  } catch {
    return "[url removed]";
  }
}

/** Keeps network and page-change breadcrumbs with clean addresses; drops clicks, typing and console lines. */
export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  const category = crumb.category ?? "";
  if (category.startsWith("ui.") || category === "console") return null;
  const data = (crumb.data ?? {}) as Record<string, unknown>;
  if (category === "fetch" || category === "xhr" || category === "http") {
    return {
      ...crumb,
      message: undefined,
      data: {
        method: typeof data.method === "string" ? data.method : undefined,
        status_code: typeof data.status_code === "number" ? data.status_code : undefined,
        url: scrubUrl(typeof data.url === "string" ? data.url : undefined),
      },
    };
  }
  if (category === "navigation") {
    return {
      ...crumb,
      message: undefined,
      data: {
        from: scrubUrl(typeof data.from === "string" ? data.from : undefined),
        to: scrubUrl(typeof data.to === "string" ? data.to : undefined),
      },
    };
  }
  return { ...crumb, message: crumb.message ? scrubText(crumb.message) : undefined, data: undefined };
}

/** The Sentry beforeSend hook: returns a copy of the event with personal data removed. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const clean: ErrorEvent = { ...event };

  delete clean.user;
  delete clean.extra;
  delete clean.server_name;

  if (clean.request) {
    clean.request = { url: scrubUrl(clean.request.url), method: clean.request.method };
  }

  if (clean.contexts) {
    clean.contexts = Object.fromEntries(
      Object.entries(clean.contexts).filter(([name]) => SAFE_CONTEXTS.has(name)),
    );
  }

  if (clean.tags) {
    clean.tags = Object.fromEntries(
      Object.entries(clean.tags).map(([key, value]) => [key, typeof value === "string" ? scrubText(value) : value]),
    );
  }

  if (clean.message) clean.message = scrubText(clean.message);
  if (clean.logentry) clean.logentry = { message: clean.logentry.message ? scrubText(clean.logentry.message) : undefined };
  if (clean.transaction) clean.transaction = scrubUrl(clean.transaction);

  if (clean.exception?.values) {
    clean.exception = {
      ...clean.exception,
      values: clean.exception.values.map((value) => ({
        ...value,
        value: value.value ? scrubText(value.value) : value.value,
        stacktrace: value.stacktrace
          ? {
              ...value.stacktrace,
              frames: value.stacktrace.frames?.map((frame) => {
                const rest = { ...frame };
                delete rest.vars;
                return { ...rest, abs_path: rest.abs_path?.startsWith("http") ? scrubUrl(rest.abs_path) : rest.abs_path };
              }),
            }
          : value.stacktrace,
      })),
    };
  }

  if (clean.breadcrumbs) {
    clean.breadcrumbs = clean.breadcrumbs.map(scrubBreadcrumb).filter((crumb): crumb is Breadcrumb => crumb !== null);
  }

  return clean;
}
