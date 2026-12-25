import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

import { E2E_SESSION_COOKIE, isE2EAuthenticationEnabled } from "@/lib/auth/e2e-session";
import { getSiteOrigin, safeNextPath } from "@/lib/auth/navigation";
import { createClient } from "@/lib/supabase/server";

/** The sign-in page, with where to go after signing in again when the form asked (the parent page does). */
async function loginPath(request: NextRequest): Promise<string> {
  let next: FormDataEntryValue | null | undefined;
  try {
    next = (await request.formData()).get("next");
  } catch {
    next = null; // No form body: plain sign-out.
  }
  return typeof next === "string" && next ? `/login?next=${encodeURIComponent(safeNextPath(next))}` : "/login";
}

export async function POST(request: NextRequest) {
  const login = await loginPath(request);
  if (isE2EAuthenticationEnabled()) {
    revalidatePath("/", "layout");
    const response = NextResponse.redirect(new URL(login, request.url), { status: 303 });
    response.cookies.delete(E2E_SESSION_COOKIE);
    return response;
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) await supabase.auth.signOut();

  revalidatePath("/", "layout");
  return NextResponse.redirect(new URL(login, getSiteOrigin()), { status: 303 });
}
