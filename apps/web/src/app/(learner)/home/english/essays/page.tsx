import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { getServerCurrentEnglishEssayPrompt, ServerLearningApiError } from "@/lib/server/learning-api";
import { EnglishEssayEntryLive } from "@/living-islands/screens/english/english-essay-entry-live";

import { pilotDay } from "../../pilot-day";
import { EnglishLoadError } from "../english-error";
import { EnglishFrame } from "../english-frame";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "Essay practice" };
export const dynamic = "force-dynamic";

export default async function EnglishEssaysPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/english/essays");
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  let prompt;
  try {
    prompt = await getServerCurrentEnglishEssayPrompt(session);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    return <EnglishLoadError requestId={error.requestId} />;
  }
  return (
    <EnglishFrame studentId={learner.profile.learner_id} today={learner.clock?.local_date ?? pilotDay()}>
      <EnglishEssayEntryLive prompt={prompt} />
    </EnglishFrame>
  );
}
