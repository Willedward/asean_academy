import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerEnglishDiagnosticNext,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { pilotDay } from "../../pilot-day";
import { EnglishLoadError } from "../english-error";
import { EnglishCheckStart } from "./check-start";

export const metadata: Metadata = { title: "English check" };
export const dynamic = "force-dynamic";

/**
 * The English readiness check (port slice 7b). Opening this page never starts
 * a check: one in progress continues, otherwise the learner chooses.
 */
export default async function EnglishReadinessPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/islands/english/readiness");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let next;
  try {
    next = await getServerEnglishDiagnosticNext(session);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    return <EnglishLoadError requestId={error.requestId} />;
  }
  if (next.status === "resume" && next.session_id)
    redirect(
      `/islands/english/readiness/${encodeURIComponent(next.session_id)}`,
    );
  return (
    <EnglishCheckStart
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      next={next}
    />
  );
}
