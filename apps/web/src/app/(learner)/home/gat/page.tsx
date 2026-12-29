import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { learnerGatMode } from "@/lib/server/gat-preview";
import {
  getServerGatAvailability,
  getServerGatForms,
  getServerGatHistory,
  getServerGatProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { gatHomeFromApi, gatLiveHomeFromApi } from "@/living-islands/api/gat";

import { pilotDay } from "../pilot-day";
import { GatHomeApp } from "./gat-home-app";
import { GatUnavailable } from "./gat-unavailable";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "GAT" };

/** The next GAT test, practice by type, and the tests already taken (port slice 10). */
export default async function GatHomePage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/gat");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="gat" />;

  let home;
  try {
    const mode = await learnerGatMode(session, { strict: true });
    if (!mode) notFound();
    home =
      mode === "live"
        ? gatLiveHomeFromApi(
            ...(await Promise.all([
              getServerGatAvailability(session),
              getServerGatHistory(session),
            ])),
          )
        : gatHomeFromApi(
            ...(await Promise.all([
              getServerGatForms(session),
              getServerGatProgress(session),
            ])),
          );
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    // The request ID stays in the server logs; learners get a retry, not a code.
    return <GatUnavailable retryHref="/home/gat" />;
  }

  return (
    <GatHomeApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      home={home}
    />
  );
}
