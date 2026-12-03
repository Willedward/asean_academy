import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { gatPreviewAvailable } from "@/lib/server/gat-preview";

import { pilotDay } from "../../pilot-day";
import { GatTestApp } from "./gat-test-app";

export const metadata: Metadata = { title: "GAT test" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One timed GAT test, or its result (port slice 10). The browser loads it, so
 * the countdown starts from its own request and never shows extra time. The API
 * answers 404 for another learner's test.
 */
export default async function GatTestPage({
  params,
}: PageProps<"/islands/gat/[sessionId]">) {
  if (!livingIslandsUiEnabled() || !gatPreviewAvailable()) notFound();
  const { sessionId } = await params;
  if (!UUID.test(sessionId)) notFound();
  const learner = await requireEnrolledLearner(`/islands/gat/${sessionId}`);
  if (!learner) return null;

  return (
    <GatTestApp
      key={sessionId}
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      sessionId={sessionId}
    />
  );
}
