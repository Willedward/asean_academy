"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";

import { liveRoute, liveSupports } from "@/living-islands/api/live-routes";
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
}: {
  profile: ApiProfile;
  today: string;
  home: LearningHome;
  courses: CourseMap[];
}) {
  const router = useRouter();
  const map = useMemo(() => liveMap(courses, home), [courses, home]);

  const open = useCallback(
    (target: string) => {
      const answer = liveRoute(target, map.islands, home);
      if (answer === null) return false;
      if ("say" in answer) return answer.say;
      router.push(answer.href);
      return true;
    },
    [home, map.islands, router],
  );

  const live = useMemo<LiveApp>(
    () => ({
      progress: map.progress,
      reviewDue: home.unresolved_retry_count,
      streakDays: 0,
      open,
      supports: (target) => liveSupports(target, map.islands, home),
    }),
    [home, map, open],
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
