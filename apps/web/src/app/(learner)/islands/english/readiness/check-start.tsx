"use client";

import { ENGLISH_HOME } from "@/living-islands/api/english";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  createEnglishDiagnosticSession,
  type EnglishDiagnosticNextResponse,
} from "@/lib/api/english";
import { EnglishCheckIntro } from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../english-frame";

export function EnglishCheckStart({
  studentId,
  today,
  next,
}: {
  studentId: string;
  today: string;
  next: EnglishDiagnosticNextResponse;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = (id: string) =>
    router.push(`/islands/english/readiness/${encodeURIComponent(id)}`);

  async function start() {
    if (!next.purpose || busy) return;
    setBusy(true);
    setError(null);
    try {
      open((await createEnglishDiagnosticSession(next.purpose)).session_id);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "The check could not be started. Try again.",
      );
      setBusy(false);
    }
  }

  const facts = [
    next.question_count && next.expected_part_count
      ? `${next.question_count} questions with ${next.expected_part_count} parts in all.`
      : "",
    next.estimated_minutes ? `About ${next.estimated_minutes} minutes.` : "",
  ].filter(Boolean);
  return (
    <EnglishFrame studentId={studentId} today={today}>
      <EnglishCheckIntro
        title={next.title}
        message={next.message}
        facts={facts}
        canStart={next.status === "start" && !!next.purpose}
        busy={busy}
        error={error}
        resultLabel={next.result_session_id ? "See my result" : null}
        onStart={() => void start()}
        onResult={() => next.result_session_id && open(next.result_session_id)}
        onBack={() => router.push(ENGLISH_HOME)}
      />
    </EnglishFrame>
  );
}
