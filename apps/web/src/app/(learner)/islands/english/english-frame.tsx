"use client";

import type { ReactNode } from "react";

import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";

/** One English screen for the signed-in learner, outside the map's shell. */
export function EnglishFrame({
  studentId,
  today,
  children,
}: {
  studentId: string;
  today: string;
  children: ReactNode;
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
      <LiveFrame>{children}</LiveFrame>
    </StudentSession>
  );
}
