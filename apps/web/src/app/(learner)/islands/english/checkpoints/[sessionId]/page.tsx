import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { EnglishCheckpointApp } from "./checkpoint-app";

export const metadata: Metadata = { title: "English checkpoint" };
export const dynamic = "force-dynamic";

/** An English checkpoint; the server marks it and decides the pass (port slice 7b). */
export default async function Page({
  params,
}: PageProps<"/islands/english/checkpoints/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/english/checkpoints/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  return (
    <EnglishCheckpointApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      sessionId={sessionId}
    />
  );
}
