import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../../../pilot-day";
import { EnglishPracticeApp } from "./practice-app";

export const metadata: Metadata = { title: "English practice" };
export const dynamic = "force-dynamic";

/** An English practice paper; the server picks and marks each question (port slice 7a). */
export default async function EnglishPracticePage({
  params,
}: PageProps<"/islands/english/practice/[sessionId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { sessionId } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/english/practice/${encodeURIComponent(sessionId)}`,
  );
  if (!learner) return null;
  return (
    <EnglishPracticeApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      sessionId={sessionId}
    />
  );
}
