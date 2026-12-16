import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { EnglishMocksLive } from "@/living-islands/screens/english/english-mocks-live";

import { pilotDay } from "../../pilot-day";
import { EnglishFrame } from "../english-frame";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "English mocks" };
export const dynamic = "force-dynamic";

export default async function EnglishMocksPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/english/mocks");
  if (!learner) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="mocks" />;
  return (
    <EnglishFrame studentId={learner.profile.learner_id} today={learner.clock?.local_date ?? pilotDay()}>
      <EnglishMocksLive />
    </EnglishFrame>
  );
}
