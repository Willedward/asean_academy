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

  const mode = await learnerGatMode(session);
  if (!mode) notFound();

  let home;
  try {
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
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open the GAT tests</h1>
        <p className="mt-2">
          Your saved answers are safe.{" "}
          <a className="underline" href="/home">
            Back to the map
          </a>
        </p>
        <p className="mt-2 text-sm">Reference: {error.requestId}</p>
      </main>
    );
  }

  return (
    <GatHomeApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      home={home}
    />
  );
}
