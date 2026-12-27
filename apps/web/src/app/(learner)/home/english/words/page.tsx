import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { WordsLive } from "@/living-islands/screens/english/words-live";

import { pilotDay } from "../../pilot-day";
import { EnglishFrame } from "../english-frame";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";

export const metadata: Metadata = { title: "Words" };
export const dynamic = "force-dynamic";

export default async function EnglishWordsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/english/words");
  if (!learner) return null;
  // Words is part of English: on the free plan (paywall on only) it shows the lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  const { lang } = await searchParams;
  return (
    <EnglishFrame studentId={learner.profile.learner_id} today={learner.clock?.local_date ?? pilotDay()}>
      <WordsLive lang={lang === "id" || lang === "en" ? lang : undefined} />
    </EnglishFrame>
  );
}
