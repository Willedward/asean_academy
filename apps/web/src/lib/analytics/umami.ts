/*
 * Cookieless visitor stats (Umami) for parent and public pages only.
 *
 * Rules (from the 24 Dec site audit, TRK-1 and the "minimum event set"):
 * - Never on a page a child uses. Only the paths in PARENT_PUBLIC_PATHS are counted.
 *   Automatic tracking is off, so moving from a parent page into the app counts nothing.
 * - No personal data: page views carry only the path and campaign tags; event
 *   properties are short slugs from a fixed list of keys.
 * - Off unless NEXT_PUBLIC_UMAMI_WEBSITE_ID is set.
 *
 * Free plan budget (Umami Cloud Hobby, about 100,000 events a month): each visit sends
 * one page view plus at most 3 form events, and MAX_EVENTS_PER_PAGE caps a page load.
 */
import { type FirstTouch, sourceSlug } from "./first-touch";

/** Exact paths (and their sub-paths) where stats may run. Everything else is off. */
export const PARENT_PUBLIC_PATHS = ["/", "/join", "/plans", "/reading-at-home", "/parent", "/pay"] as const;

/** Paths that must never be counted, even if they start like an allowed one. */
const NEVER = [/^\/home(\/|$)/, /^\/admin(\/|$)/, /^\/onboarding(\/|$)/, /^\/login(\/|$)/];

export function isParentPublicPath(pathname: string): boolean {
  if (NEVER.some((pattern) => pattern.test(pathname))) return false;
  return PARENT_PUBLIC_PATHS.some((path) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
  );
}

export type AnalyticsEvent = "join_started" | "join_error" | "join_completed" | "payment_started";

const ALLOWED_PROPS = new Set(["lang", "source", "field", "grade", "who", "plan", "method", "status"]);
export const MAX_EVENTS_PER_PAGE = 10;

/** Keeps allowed keys with short slug values. Drops anything that could be personal. */
export function cleanProps(props: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(props ?? {})) {
    if (!ALLOWED_PROPS.has(key)) continue;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const text = String(value).toLowerCase();
    if (text.includes("@") || (text.match(/\d/g)?.length ?? 0) >= 6) continue;
    const slug = text.replace(/[^a-z0-9._-]+/g, "-").slice(0, 40);
    if (slug) out[key] = slug;
  }
  return out;
}

/** The address Umami records: the path plus campaign tags, nothing else. */
export function pageUrl(pathname: string, touch: FirstTouch | null): string {
  const params = new URLSearchParams();
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const) {
    if (touch?.[key]) params.set(key, touch[key]!);
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

type UmamiPayload = Record<string, unknown> & { url?: string; referrer?: string };
type Umami = {
  track: {
    (callback: (props: UmamiPayload) => UmamiPayload): void;
    (event: string, data?: Record<string, string>): void;
  };
};

function umami(): Umami | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as unknown as { umami?: Umami }).umami;
  return candidate && typeof candidate.track === "function" ? candidate : null;
}

let eventsThisPage = 0;

export function resetEventBudget() {
  eventsThisPage = 0;
}

/** Records a page view of the current parent page with only the path and campaign tags. */
export function trackPageView(pathname: string, touch: FirstTouch | null) {
  const tracker = umami();
  if (!tracker || !isParentPublicPath(pathname)) return;
  resetEventBudget();
  const referrer = typeof document === "undefined" ? "" : referrerOrigin(document.referrer);
  tracker.track((props) => ({ ...props, url: pageUrl(pathname, touch), referrer }));
}

/** Records a funnel event on a parent page. Does nothing elsewhere or when stats are off. */
export function trackEvent(name: AnalyticsEvent, props?: Record<string, unknown>, touch?: FirstTouch | null) {
  const tracker = umami();
  if (!tracker || typeof window === "undefined" || !isParentPublicPath(window.location.pathname)) return;
  if (eventsThisPage >= MAX_EVENTS_PER_PAGE) return;
  eventsThisPage += 1;
  const source = sourceSlug(touch);
  tracker.track(name, cleanProps({ ...(source ? { source } : {}), ...props }));
}

/** Only the site the visitor came from (e.g. https://l.instagram.com), never its path or query. */
export function referrerOrigin(referrer: string): string {
  try {
    return referrer ? new URL(referrer).origin : "";
  } catch {
    return "";
  }
}
