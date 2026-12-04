"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  createEnglishPracticeSession,
  type EnglishLessonResponse,
} from "@/lib/api/english";
import { EnglishLessonLive } from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../../english-frame";

export function EnglishLessonApp({
  studentId,
  today,
  lesson,
}: {
  studentId: string;
  today: string;
  lesson: EnglishLessonResponse;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { practice } = lesson;
  const open = practice.available || practice.development_available;
  /* "E1.3" is lesson 3 of stop E1 */
  const stop = lesson.lesson_code.split(".")[0] ?? "";

  async function practise(mode: "guided_practice" | "retry_review") {
    setBusy(true);
    setError(null);
    try {
      const created = await createEnglishPracticeSession(
        lesson.stable_key,
        mode,
      );
      router.push(
        `/islands/english/practice/${encodeURIComponent(created.session_id)}`,
      );
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Practice could not be opened. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <EnglishFrame studentId={studentId} today={today}>
      <EnglishLessonLive
        lesson={lesson}
        stopLabel={`Back to ${stop}`}
        questions={open ? practice.question_count : 0}
        retries={open ? practice.retry_question_count : 0}
        busy={busy}
        error={error}
        onBack={() => {
          router.push(`/islands/english/${encodeURIComponent(stop)}`);
          router.refresh();
        }}
        onPractise={(mode) => void practise(mode)}
      />
    </EnglishFrame>
  );
}
