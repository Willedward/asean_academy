import { createHmac } from "node:crypto";

import { type NextRequest, NextResponse } from "next/server";

import {
  getVerifiedSession,
  isAuthenticationConfigured,
} from "@/lib/auth/session";
import { forwardedClientAddress } from "@/lib/server/client-address";
import { ensureLearningApiReady } from "@/lib/server/learning-api-readiness";

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "content-type",
  "idempotency-key",
  "x-request-id",
  // The free lesson's short-lived visitor token (try_lesson.py); it is not an account session.
  "x-try-lesson-token",
] as const;
const FORWARDED_RESPONSE_HEADERS = [
  "content-disposition",
  "content-type",
  "content-security-policy",
  "retry-after",
  "x-content-type-options",
  "x-request-id",
] as const;
// The landing page posts sign-ups before anyone has an account, and parents pay without one.
const PUBLIC_PATHS = new Set([
  "health",
  // Active mentors' approved public profiles (no slots, no contact details).
  "mentors",
  "waitlist",
  "payments",
  "payments/amount",
  "payments/options",
  "payments/qris-image",
  "payments/status",
  "payments/status/screenshot",
  // The private status link carries the token these check; parents need no account.
  "payments/upgrade",
  "payments/upgrade-options",
  // Try a free lesson before signing up; the visitor token is checked by the API. Claiming needs an account.
  "try-lesson",
  "try-lesson/start",
  "try-lesson/answer",
  "try-lesson/finish",
]);

// Content reads that are the same for every learner allowed to see them. The API sends an
// ETag and checks access on every request, so the browser may keep a private copy and
// revalidate it (304, no body). Everything else stays private, no-store.
const REVALIDATED_PATHS = [/^courses$/, /^lessons\/[a-z0-9-]+$/];
const REVALIDATED_CACHE_CONTROL = "private, no-cache";

function isRevalidatedRead(method: string, relativePath: string): boolean {
  return (
    method === "GET" &&
    REVALIDATED_PATHS.some((pattern) => pattern.test(relativePath))
  );
}

// Public, but a signed-in parent's holds are kept per account rather than per network.
const OPTIONAL_AUTH_PATHS = new Set(["payments/amount"]);

type Context = { params: Promise<{ path: string[] }> };

// The API sees this server's address, so per-address limits need the learner's own.
function setClientAddress(request: NextRequest, headers: Headers) {
  // Its own secret; the old shared one until ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET is set.
  const secret =
    process.env.ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET ||
    process.env.ASEAN_ACADEMY_ABUSE_HASH_SECRET;
  const address = forwardedClientAddress(
    request.headers.get("x-forwarded-for"),
    Number(process.env.ASEAN_ACADEMY_TRUSTED_PROXY_HOPS ?? "1"),
  );
  if (!secret || !address) return;
  headers.set("x-academy-client-address", address);
  headers.set(
    "x-academy-client-address-signature",
    createHmac("sha256", secret)
      .update(`client-address:${address}`)
      .digest("hex"),
  );
}

function learningApiBaseUrl(): string {
  return (process.env.LEARNING_API_URL ?? "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
}

function authenticationError() {
  const requestId = crypto.randomUUID();
  return NextResponse.json(
    {
      error: {
        code: "authentication_required",
        message: "Sign in before using the learning application.",
        request_id: requestId,
        details: null,
      },
    },
    {
      status: 401,
      headers: {
        "Cache-Control": "private, no-store",
        "WWW-Authenticate": "Bearer",
        "X-Request-ID": requestId,
      },
    },
  );
}

function invalidUpstreamResponse(upstream: Response, requestId: string) {
  return NextResponse.json(
    {
      error: {
        code: "learning_api_invalid_response",
        message:
          "The learning service timed out or restarted. Please try again.",
        request_id: requestId,
        details: null,
      },
    },
    {
      status: upstream.ok ? 502 : upstream.status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    },
  );
}

async function forward(
  request: NextRequest,
  context: Context,
): Promise<Response> {
  const { path } = await context.params;
  const relativePath = path.join("/");
  const baseUrl = learningApiBaseUrl();
  const target = new URL(`/api/v1/${relativePath}`, baseUrl);
  target.search = request.nextUrl.search;

  const headers = new Headers();
  FORWARDED_REQUEST_HEADERS.forEach((name) => {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  });
  setClientAddress(request, headers);
  const revalidated = isRevalidatedRead(request.method, relativePath);
  if (revalidated) {
    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch) headers.set("if-none-match", ifNoneMatch);
  }

  if (isAuthenticationConfigured() && !PUBLIC_PATHS.has(relativePath)) {
    const session = await getVerifiedSession();
    if (!session) return authenticationError();
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  } else if (isAuthenticationConfigured() && OPTIONAL_AUTH_PATHS.has(relativePath)) {
    const session = await getVerifiedSession();
    if (session) headers.set("Authorization", `Bearer ${session.accessToken}`);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let upstream: Response;
  try {
    await ensureLearningApiReady(baseUrl);
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    const requestId = headers.get("x-request-id") ?? crypto.randomUUID();
    return NextResponse.json(
      {
        error: {
          code: "learning_api_unavailable",
          message: "The learning service could not be reached.",
          request_id: requestId,
          details: null,
        },
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
      },
    );
  }

  const contentType = upstream.headers.get("content-type")?.toLowerCase() ?? "";
  // 204 and 304 carry no body by definition (for example closing a deletion request).
  const emptyBody = upstream.status === 204 || upstream.status === 304;
  if (
    !emptyBody &&
    !contentType.includes("application/json") &&
    !contentType.startsWith("image/") &&
    // Staff CSV downloads (Admin > Tutor usage).
    !contentType.startsWith("text/csv")
  ) {
    return invalidUpstreamResponse(
      upstream,
      upstream.headers.get("x-request-id") ??
        headers.get("x-request-id") ??
        crypto.randomUUID(),
    );
  }

  const responseHeaders = new Headers({
    "Cache-Control": "private, no-store",
  });
  FORWARDED_RESPONSE_HEADERS.forEach((name) => {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  });
  const etag = upstream.headers.get("etag");
  if (
    revalidated &&
    etag &&
    (upstream.status === 200 || upstream.status === 304)
  ) {
    responseHeaders.set("ETag", etag);
    responseHeaders.set("Cache-Control", REVALIDATED_CACHE_CONTROL);
  }
  return new Response(emptyBody ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
export const HEAD = forward;
export const OPTIONS = forward;
