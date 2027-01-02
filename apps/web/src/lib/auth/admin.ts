import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getServerLearner, ServerLearningApiError } from "@/lib/server/learning-api";
import { ADMIN_PATH_HEADER, isAdminPath } from "./admin-path";
import { requireVerifiedSession } from "./session";

export async function requireAdministrator() {
  const requested = (await headers()).get(ADMIN_PATH_HEADER);
  const session = await requireVerifiedSession(
    requested && isAdminPath(new URL(requested, "https://app.invalid").pathname) ? requested : "/admin",
  );
  if (!session) return null;

  let learner;
  try {
    learner = await getServerLearner(session);
  } catch (error) {
    if (
      error instanceof ServerLearningApiError &&
      error.status === 403 &&
      error.code === "onboarding_required"
    ) {
      redirect("/onboarding");
    }
    throw error;
  }

  if (!["content_admin", "academic_admin"].includes(learner.profile.role)) {
    redirect("/not-staff");
  }
  return learner;
}

/**
 * Pages with family details (students, invitations, waiting list, deletion requests, AI usage, audit history)
 * are for academic administrators only; the API refuses content administrators too (security audit M1).
 */
export async function requireAcademicAdministrator() {
  const administrator = await requireAdministrator();
  if (administrator && administrator.profile.role !== "academic_admin") redirect("/admin");
  return administrator;
}
