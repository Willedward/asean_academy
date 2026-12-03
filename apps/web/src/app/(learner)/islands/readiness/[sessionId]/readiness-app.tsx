"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";

import { liveRoute } from "@/living-islands/api/live-routes";
import {
  liveIslands,
  type CourseMap,
  type LearningHome,
} from "@/living-islands/api/maths-map";
import type {
  ApiDiagnosticResult,
  ApiDiagnosticSession,
} from "@/living-islands/api/readiness";
import { useLiveReadiness } from "@/living-islands/api/use-live-readiness";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";
import { LiveReadinessCheck } from "@/living-islands/screens/start/live-readiness";

/** The readiness check on real data, inside a StudentSession (audit F-024). */
export function ReadinessApp({
  studentId,
  today,
  diagnostic,
  result,
  home,
  courses,
}: {
  studentId: string;
  today: string;
  diagnostic: ApiDiagnosticSession;
  result: ApiDiagnosticResult | null;
  home: LearningHome;
  courses: CourseMap[];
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
        <Readiness
          diagnostic={diagnostic}
          result={result}
          home={home}
          courses={courses}
        />
      </LiveFrame>
    </StudentSession>
  );
}

function Readiness({
  diagnostic,
  result,
  home,
  courses,
}: {
  diagnostic: ApiDiagnosticSession;
  result: ApiDiagnosticResult | null;
  home: LearningHome;
  courses: CourseMap[];
}) {
  const router = useRouter();
  const islands = useMemo(
    () => liveIslands(courses, home).islands,
    [courses, home],
  );
  const live = useLiveReadiness(diagnostic, result, islands);
  const close = useCallback(() => {
    router.push("/islands");
    router.refresh();
  }, [router]);
  const start = useCallback(
    (target: string) => {
      const answer = liveRoute(target, islands, home);
      router.push(answer && "href" in answer ? answer.href : "/islands");
    },
    [home, islands, router],
  );
  return (
    <LiveReadinessCheck live={live} stage={0} onClose={close} onStart={start} />
  );
}
