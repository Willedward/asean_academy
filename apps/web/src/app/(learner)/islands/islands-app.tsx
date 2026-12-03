"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { createRetryReviewSession } from "@/lib/api/practice";
import type { ReviewQueueResponse } from "@/lib/api/review-queue";
import { liveRoute, liveSupports } from "@/living-islands/api/live-routes";
import {
  dueCount,
  firstDueLesson,
  reviewRowsFromApi,
} from "@/living-islands/api/review-queue";
import {
  liveMap,
  type CourseMap,
  type LearningHome,
} from "@/living-islands/api/maths-map";
import {
  studentProfileFromApi,
  type ApiProfile,
} from "@/living-islands/api/profile";
import { StudentSession } from "@/living-islands/lib/student-session";
import type { LiveApp } from "@/living-islands/live-app";
import { LivingIslandsPreview } from "@/living-islands/preview/living-islands-preview";
import { studentStore } from "@/living-islands/student-store";

/**
 * The Living Islands shell on the signed-in learner's data (port slice 1).
 * The server page passes plain API responses down. Everything about the
 * student is put into the stores here, in the browser, inside a
 * StudentSession (audit F-024). Screens that are not ported yet open the page
 * of the app as it is today.
 */
export function LivingIslandsApp({
  profile,
  today,
  home,
  courses,
  reviewQueue = null,
  reviewCleared = null,
}: {
  profile: ApiProfile;
  today: string;
  home: LearningHome;
  courses: CourseMap[];
  /** The review queue (due and scheduled) and the cleared list; null when they could not be loaded. */
  reviewQueue?: ReviewQueueResponse | null;
  reviewCleared?: ReviewQueueResponse | null;
}) {
  const router = useRouter();
  const map = useMemo(() => liveMap(courses, home), [courses, home]);

  /* port slice 3b: Start review opens a retry_review paper for the lesson with the oldest due question */
  const [starting, setStarting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const startReview = useCallback(async () => {
    const lessonKey = firstDueLesson(reviewQueue);
    if (!lessonKey) {
      setReviewError("Nothing is due for review right now.");
      return;
    }
    setStarting(true);
    setReviewError(null);
    try {
      const session = await createRetryReviewSession(lessonKey);
      router.push(`/islands/practice/${encodeURIComponent(session.session_id)}`);
    } catch (error) {
      setStarting(false);
      setReviewError(
        error instanceof Error && error.message
          ? error.message
          : "Could not start the review. Try again.",
      );
    }
  }, [reviewQueue, router]);
  const reviewRows = useMemo(
    () => reviewRowsFromApi(reviewQueue, reviewCleared),
    [reviewQueue, reviewCleared],
  );

  const open = useCallback(
    (target: string) => {
      if (target === "review") {
        void startReview();
        return true;
      }
      const answer = liveRoute(target, map.islands, home);
      if (answer === null) return false;
      if ("say" in answer) return answer.say;
      router.push(answer.href);
      return true;
    },
    [home, map.islands, router, startReview],
  );

  const live = useMemo<LiveApp>(
    () => ({
      progress: map.progress,
      reviewDue: dueCount(reviewQueue, home.unresolved_retry_count),
      streakDays: 0,
      open,
      supports: (target) => liveSupports(target, map.islands, home),
      review: {
        ...reviewRows,
        start: () => void startReview(),
        starting,
        error: reviewError ?? (reviewQueue ? null : "Your review list could not be loaded. Try again in a moment."),
      },
    }),
    [home, map, open, reviewRows, startReview, starting, reviewError, reviewQueue],
  );

  return (
    <StudentSession
      studentId={profile.learner_id}
      today={today}
      onStart={() => studentStore.setProfile(studentProfileFromApi(profile))}
      fallback={
        <p role="status" className="p-8 text-center">
          Loading
        </p>
      }
    >
      <LivingIslandsPreview live={live} />
    </StudentSession>
  );
}
