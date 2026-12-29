import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerEnglishLesson,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

import { pilotDay } from "../../../pilot-day";
import { EnglishLoadError } from "../../english-error";
import { EnglishLessonApp } from "./lesson-app";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "English lesson" };
export const dynamic = "force-dynamic";

/** An English lesson's notes; its questions are answered in practice (port slice 7a). */
export default async function EnglishLessonPage({
  params,
}: PageProps<"/home/english/lessons/[lessonKey]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { lessonKey } = await params;
  const learner = await requireEnrolledLearner(
    `/home/english/lessons/${encodeURIComponent(lessonKey)}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;

  let lesson;
  try {
    lesson = await getServerEnglishLesson(session, lessonKey);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    if (error.status === 404) notFound();
    return <EnglishLoadError requestId={error.requestId} />;
  }
  return (
    <EnglishLessonApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      lesson={lesson}
    />
  );
}
