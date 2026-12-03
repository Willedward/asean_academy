import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerDiagnosticNext,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { pilotDay } from "../pilot-day";
import { ReadinessStart } from "./readiness-start";

export const metadata: Metadata = { title: "Readiness check" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/**
 * The readiness check's front door in the Living Islands UI (port slice 5).
 * The API says what comes next: resume a check in progress, see a submitted
 * check's report, or start one. Starting is a button, never a page visit.
 */
export default async function LivingIslandsReadinessPage() {
  if (!livingIslandsUiEnabled()) notFound();

  const learner = await requireEnrolledLearner("/islands/readiness");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let next;
  try {
    next = await getServerDiagnosticNext(session);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open the readiness check</h1>
        <p className="mt-2">
          Your answers are safe.{" "}
          <a className="underline" href="/islands">
            Back to the map
          </a>
        </p>
        <p className="mt-2 text-sm">Reference: {error.requestId}</p>
      </main>
    );
  }

  if (next.status === "resume" && next.session_id)
    redirect(`/islands/readiness/${encodeURIComponent(next.session_id)}`);
  if (
    (next.status === "completed" || next.status === "baseline_complete") &&
    next.result_session_id
  )
    redirect(`/islands/readiness/${encodeURIComponent(next.result_session_id)}`);

  return (
    <ReadinessStart
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      next={next}
    />
  );
}
