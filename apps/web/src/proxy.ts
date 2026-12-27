import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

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

export async function proxy(request: NextRequest) {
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
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|healthz$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
