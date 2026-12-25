"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import "@/living-islands/screens/question-bank/question-bank.css";
import type { ServerAccess } from "@/living-islands/billing/plan-store";
import { planStore } from "@/living-islands/billing/plan-store";
import { useQuestionBank } from "@/living-islands/api/use-question-bank";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { PlanLockLayer } from "@/living-islands/components/plan-lock-layer";
import { StudentSession } from "@/living-islands/lib/student-session";
import { QuestionBankPage } from "@/living-islands/screens/question-bank/question-bank-page";

const loading = (
  <p role="status" className="p-8 text-center">
    Loading
  </p>
);

/** The question bank on the real API, inside a StudentSession like the other study pages. */
export function QuestionBankApp({
  studentId,
  today,
  access = null,
}: {
  studentId: string;
  today: string;
  /** The plan from /me, only while the paywall is on. */
  access?: ServerAccess | null;
}) {
  return (
    <StudentSession studentId={studentId} today={today} access={access} fallback={loading}>
      <LiveFrame>
        <Bank />
        <PlanLockLayer />
      </LiveFrame>
    </StudentSession>
  );
}

function Bank() {
  const router = useRouter();
  const bank = useQuestionBank();
  const { start } = bank;
  const practise = useCallback(
    async (keys: string[]) => {
      const sessionId = await start(keys);
      if (sessionId) router.push(`/home/practice/${encodeURIComponent(sessionId)}`);
    },
    [router, start],
  );
  return (
    <QuestionBankPage
      bank={bank}
      backHref="/home?page=practise"
      onPractise={practise}
      onLocked={() => planStore.showLock("lesson")}
    />
  );
}
