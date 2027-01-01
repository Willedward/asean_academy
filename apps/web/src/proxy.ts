import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { ADMIN_PATH_HEADER, isAdminPath } from "@/lib/auth/admin-path";
import { newLearnerPath } from "@/lib/features/living-islands-ui";
import { updateSession } from "@/lib/supabase/proxy";

function betaKitIsDisabled(request: NextRequest): boolean {
  const isBetaKitRoute =
    request.nextUrl.pathname === "/beta-kit" ||
    request.nextUrl.pathname.startsWith("/beta-kit/");
  return (
    isBetaKitRoute &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_BETA_KIT !== "true"
  );
}

/**
 * The old Render address (*.onrender.com) sends GET and HEAD requests to the real domain, so
 * Google sign-in always starts and ends on the same address. Off until NEXT_PUBLIC_SITE_URL is set.
 */
function realDomainRedirect(request: NextRequest): URL | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return null;
  let site: URL;
  try {
    site = new URL(configured);
  } catch {
    return null;
  }
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host)
    .split(",")[0]
    ?.trim()
    .toLowerCase() ?? "";
  if (!host.endsWith(".onrender.com") || host === site.host.toLowerCase()) return null;
  return new URL(request.nextUrl.pathname + request.nextUrl.search, site.origin);
}

export async function proxy(request: NextRequest) {
  const realDomain = realDomainRedirect(request);
  if (realDomain) {
    return NextResponse.redirect(realDomain, {
      status: 308,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (betaKitIsDisabled(request)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const newPath =
    request.method === "GET" ? newLearnerPath(request.nextUrl.pathname) : null;
  if (newPath) {
    const url = request.nextUrl.clone();
    url.pathname = newPath;
    // Temporary: switching the setting back must bring the old pages back at once.
    return NextResponse.redirect(url, {
      status: 307,
      headers: { "Cache-Control": "no-store" },
    });
  }
  // Never trust the header from the browser; set it only for admin pages.
  request.headers.delete(ADMIN_PATH_HEADER);
  if (isAdminPath(request.nextUrl.pathname)) {
    request.headers.set(
      ADMIN_PATH_HEADER,
      request.nextUrl.pathname + request.nextUrl.search,
    );
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|healthz$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
