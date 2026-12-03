import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { learnerGatMode } from "@/lib/server/gat-preview";

import { pilotDay } from "../../../pilot-day";
import { GatPracticeApp } from "./gat-practice-app";

export const metadata: Metadata = { title: "GAT practice" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One untimed GAT practice on one question type. The API answers 404 for another learner's. */
export default async function GatPracticePage({
  params,
}: PageProps<"/islands/gat/practice/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  if (!UUID.test(sessionId)) notFound();
  const learner = await requireEnrolledLearner(
    `/islands/gat/practice/${sessionId}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  /* practice exists only on the real routes, not in the test preview */
  if ((await learnerGatMode(session)) !== "live") notFound();

  return (
    <GatPracticeApp
      key={sessionId}
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      sessionId={sessionId}
    />
  );
}
