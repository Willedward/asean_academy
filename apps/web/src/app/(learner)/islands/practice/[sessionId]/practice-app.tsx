"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

import { usePracticeSession } from "@/living-islands/api/use-practice-session";
import { AssetContext } from "@/living-islands/components/blocks";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";
import { PracticePaper } from "@/living-islands/screens/practice-paper";

/** The practice paper on a real session, inside a StudentSession (audit F-024). */
export function PracticeApp({
  studentId,
  today,
  sessionId,
}: {
  studentId: string;
  today: string;
  sessionId: string;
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
      <LivePractice sessionId={sessionId} />
    </StudentSession>
  );
}

function LivePractice({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const live = usePracticeSession(sessionId);
  const back = useCallback(() => {
    router.push("/islands");
    router.refresh();
  }, [router]);
  if (live.loading)
    return (
      <p role="status" className="p-8 text-center">
        Loading
      </p>
    );

  return (
    <LiveFrame>
      <AssetContext.Provider value={live.assets}>
        <PracticePaper
          questions={[]}
          mode="lesson"
          pill={live.mode === "retry_review" ? "Review" : "Practice"}
          stage={0}
          xp={0}
          onClose={back}
          onFinish={back}
          live={live}
        />
      </AssetContext.Provider>
    </LiveFrame>
  );
}
