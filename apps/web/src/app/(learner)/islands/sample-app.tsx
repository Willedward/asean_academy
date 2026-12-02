"use client";

import { StudentSession } from "@/living-islands/lib/student-session";
import { LivingIslandsPreview } from "@/living-islands/preview/living-islands-preview";

/**
 * The preview shell (sample student, Demo menu) inside a StudentSession, so
 * nothing about a student is drawn on the server and every store is cleared
 * when the signed-in learner changes (audit F-024).
 */
export function LivingIslandsSampleApp({
  studentId,
  today,
}: {
  studentId: string;
  today: string;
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
      <p
        role="note"
        className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950"
      >
        Preview on sample data. Nothing here is saved or read from your account
        yet.
      </p>
      <LivingIslandsPreview />
    </StudentSession>
  );
}
