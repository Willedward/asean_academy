"use client";

import { useRouter } from "next/navigation";

import { useGatPractice } from "@/living-islands/api/use-gat-practice";
import { GatPracticeLive } from "@/living-islands/screens/gat/gat-practice-live";

import { GatFrame } from "../../gat-frame";

export function GatPracticeApp({
  studentId,
  today,
  sessionId,
}: {
  studentId: string;
  today: string;
  sessionId: string;
}) {
  return (
    <GatFrame studentId={studentId} today={today}>
      <LivePractice sessionId={sessionId} />
    </GatFrame>
  );
}

function LivePractice({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const state = useGatPractice(sessionId);
  return (
    <GatPracticeLive
      s={state}
      onLeave={() => {
        router.push("/islands/gat");
        router.refresh();
      }}
    />
  );
}
