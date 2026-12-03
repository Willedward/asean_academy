"use client";

import { useRouter } from "next/navigation";

import { useGatSession } from "@/living-islands/api/use-gat-session";
import { GatTestLive } from "@/living-islands/screens/gat/gat-test-live";

import { GatFrame } from "../gat-frame";

export function GatTestApp({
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
      <LiveTest sessionId={sessionId} />
    </GatFrame>
  );
}

function LiveTest({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const state = useGatSession(sessionId);
  return (
    <GatTestLive
      s={state}
      onLeave={() => {
        router.push("/islands/gat");
        router.refresh();
      }}
    />
  );
}
