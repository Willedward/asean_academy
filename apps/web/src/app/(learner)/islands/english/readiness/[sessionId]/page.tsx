import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { EnglishCheckApp } from "./check-app";

export const metadata: Metadata = { title: "English check" };
export const dynamic = "force-dynamic";

/** An English readiness check or mock, then its result (port slice 7b). The session says which it is. */
export default async function Page({
  params,
}: PageProps<"/islands/english/readiness/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/english/readiness/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  return (
    <EnglishCheckApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      sessionId={sessionId}
    />
  );
}
