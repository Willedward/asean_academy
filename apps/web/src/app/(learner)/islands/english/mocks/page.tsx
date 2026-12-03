import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { EnglishMocksLive } from "@/living-islands/screens/english/english-mocks-live";

import { pilotDay } from "../../pilot-day";
import { EnglishFrame } from "../english-frame";

export const metadata: Metadata = { title: "English mocks" };
export const dynamic = "force-dynamic";

export default async function EnglishMocksPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/islands/english/mocks");
  if (!learner) return null;
  return (
    <EnglishFrame studentId={learner.profile.learner_id} today={learner.clock?.local_date ?? pilotDay()}>
      <EnglishMocksLive />
    </EnglishFrame>
  );
}
