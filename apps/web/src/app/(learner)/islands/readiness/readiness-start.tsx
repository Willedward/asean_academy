"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { createDiagnosticSession } from "@/lib/api/diagnostics";
import type { ApiDiagnosticNext } from "@/living-islands/api/readiness";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";
import { ObCard, ObLayer, tw } from "@/living-islands/screens/start/ob-parts";

/**
 * Starting a readiness check (port slice 5): the check's rules, "Start the
 * check" (creates the session on the server) and "Do it later".
 */
export function ReadinessStart({
  studentId,
  today,
  next,
}: {
  studentId: string;
  today: string;
  next: ApiDiagnosticNext;
}) {
  return (
    <StudentSession
      studentId={studentId}
      today={today}
      fallback={
        <p role="status" className="p-8 text-center">
          Loading
        </p>
      }
    >
      <LiveFrame>
        <StartCard next={next} />
      </LiveFrame>
    </StudentSession>
  );
}

function StartCard({ next }: { next: ApiDiagnosticNext }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const later = () => {
    router.push("/islands");
    router.refresh();
  };
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const purpose = next.purpose === "endline" ? "endline" : "baseline";
      const created = await createDiagnosticSession(purpose);
      router.replace(
        `/islands/readiness/${encodeURIComponent(created.session_id)}`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "The check could not be started.",
      );
      setBusy(false);
    }
  };
  const ready = next.status === "start";
  const questions = next.question_count ?? 38;
  const minutes = next.estimated_minutes ?? 60;
  return (
    <ObLayer study label="Readiness check">
      <div className={tw.screen}>
        <ObCard side="bird" stage={0}>
          <span className={tw.eye}>Readiness check</span>
          <h1 className={tw.h1}>
            {ready ? "First, let's see where you start" : next.title}
          </h1>
          {ready ? (
            <ul className={tw.rules}>
              <li>
                <b>{questions} questions</b> across Level 1 and Level 2 maths.
                About {minutes} minutes.
              </li>
              <li>
                <b>No hints and no timer.</b> Skip and come back, but every
                question needs an answer before you submit.
              </li>
              <li>
                Your answers <b>save as you go</b>, so you can stop and come
                back.
              </li>
              <li>
                You get a <b>report</b> that shows where to start. It is not a
                score for the scholarship.
              </li>
            </ul>
          ) : (
            <p className={tw.small}>{next.message}</p>
          )}
          {error && (
            <p
              role="alert"
              className="m-0 text-[15px] font-extrabold text-[#8a3418]"
            >
              {error}
            </p>
          )}
          <div className={tw.trow}>
            {ready && (
              <button
                className={tw.kb}
                type="button"
                disabled={busy}
                onClick={() => void start()}
              >
                {busy ? "Starting…" : "Start the check"}
              </button>
            )}
            <button className={tw.ghost} type="button" onClick={later}>
              {ready ? "Do it later" : "Back to my map"}
            </button>
          </div>
        </ObCard>
      </div>
    </ObLayer>
  );
}
