"use client";

import { useRouter } from "next/navigation";

import { useGatSession } from "@/living-islands/api/use-gat-session";
import { GatTestLive } from "@/living-islands/screens/gat/gat-test-live";

import { GatFrame } from "../gat-frame";

export function GatTestApp({
  studentId,
  today,
  sessionId,
  mode,
}: {
  studentId: string;
  today: string;
  sessionId: string;
  mode: "live" | "preview";
}) {
  return (
    <GatFrame studentId={studentId} today={today}>
      <LiveTest sessionId={sessionId} mode={mode} />
    </GatFrame>
  );
}

function LiveTest({
  sessionId,
  mode,
}: {
  sessionId: string;
  mode: "live" | "preview";
}) {
  const router = useRouter();
  const state = useGatSession(sessionId, mode);
  return (
    <GatTestLive
      s={state}
      synthetic={mode === "preview"}
      onLeave={() => {
        router.push("/islands/gat");
        router.refresh();
      }}
    />
  );
}
