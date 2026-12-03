import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { gatPreviewAvailable } from "@/lib/server/gat-preview";
import {
  getServerGatForms,
  getServerGatProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { gatHomeFromApi } from "@/living-islands/api/gat";

import { pilotDay } from "../pilot-day";
import { GatHomeApp } from "./gat-home-app";

export const metadata: Metadata = { title: "GAT tests" };

/** The GAT tests a test learner can take, and the ones already taken (port slice 10). */
export default async function GatHomePage() {
  if (!livingIslandsUiEnabled() || !gatPreviewAvailable()) notFound();
  const learner = await requireEnrolledLearner("/islands/gat");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let home;
  try {
    const [forms, progress] = await Promise.all([
      getServerGatForms(session),
      getServerGatProgress(session),
    ]);
    home = gatHomeFromApi(forms, progress);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    return (
      <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-xl font-bold">We could not open the GAT tests</h1>
        <p className="mt-2">
          Your saved answers are safe.{" "}
          <a className="underline" href="/islands">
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
