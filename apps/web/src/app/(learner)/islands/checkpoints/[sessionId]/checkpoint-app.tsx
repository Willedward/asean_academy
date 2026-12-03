"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import type { CheckpointPlace } from "@/living-islands/api/checkpoint-place";
import { useCheckpoint } from "@/living-islands/api/use-checkpoint";
import { AssetContext } from "@/living-islands/components/blocks";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";
import { LiveCheckpointScreen } from "@/living-islands/screens/checkpoint-live";
import { IslandMastered } from "@/living-islands/screens/island-mastered";

/** The island checkpoint on a real session, inside a StudentSession (audit F-024). */
export function CheckpointApp({
  studentId,
  today,
  sessionId,
  place,
}: {
  studentId: string;
  today: string;
  sessionId: string;
  place: CheckpointPlace;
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
      <LiveCheckpoint sessionId={sessionId} place={place} />
    </StudentSession>
  );
}

function LiveCheckpoint({
  sessionId,
  place,
}: {
  sessionId: string;
  place: CheckpointPlace;
}) {
  const router = useRouter();
  const live = useCheckpoint(sessionId, place.unitKey);
  const [passed, setPassed] = useState<{ got: number; total: number } | null>(
    null,
  );
  const back = useCallback(() => {
    router.push("/islands");
    router.refresh();
  }, [router]);
  const retake = useCallback(async () => {
    const id = await live.retake();
    if (id) router.push(`/islands/checkpoints/${encodeURIComponent(id)}`);
  }, [live, router]);

  return (
    <LiveFrame>
      <AssetContext.Provider value={live.practice.assets}>
        {/* after a pass the celebration replaces the result (drawn on its own, so nothing sits over it) */}
        {passed ? (
          <IslandMastered
            live
            n={place.n}
            code={place.code}
            title={place.title}
            lessons={place.lessons.length}
            score={passed}
            xp={0}
            onSail={back}
          />
        ) : (
          <LiveCheckpointScreen
            island={place}
            live={live}
            stage={0}
            onClose={back}
            onPassed={setPassed}
            onRetake={() => void retake()}
            onReviewLesson={(k) => {
              const lesson = place.lessons[k];
              if (lesson)
                router.push(
                  `/islands/lessons/${encodeURIComponent(lesson.key)}`,
                );
            }}
          />
        )}
      </AssetContext.Provider>
    </LiveFrame>
  );
}
