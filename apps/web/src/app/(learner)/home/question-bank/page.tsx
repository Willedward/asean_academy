import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";

import { pilotDay } from "../pilot-day";
import { QuestionBankApp } from "./question-bank-app";

export const metadata: Metadata = { title: "Question bank" };
/* The flag and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/** The learner's maths question bank in the Living Islands UI (25 Dec 2026). */
export default async function LivingIslandsQuestionBankPage() {
  if (!livingIslandsUiEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/question-bank");
  if (!learner) return null;
  return (
    <QuestionBankApp
      studentId={learner.profile.learner_id}
      today={pilotDay()}
      access={learner.access ?? null}
    />
  );
}
