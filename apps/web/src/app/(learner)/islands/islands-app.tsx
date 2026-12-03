"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";

import {
  englishProgressFromApi,
  liveEnglishModules,
  type ApiEnglishCourseMap,
  type ApiEnglishProgress,
} from "@/living-islands/api/english";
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
import {
  mathsDataFromApi,
  streakFromDays,
  testMonthToApi,
  type ApiPracticeDays,
  type ApiPreferences,
  type ApiProgress,
} from "@/living-islands/api/progress";
import type { LiveData, LivePreferencesChange } from "@/living-islands/api/live-data";
import { updateLearnerPreferences } from "@/lib/api/identity";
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
  preferences,
  today,
  home,
  courses,
  progress,
  practiceDays,
  english,
}: {
  profile: ApiProfile;
  preferences: ApiPreferences | null;
  today: string;
  home: LearningHome;
  courses: CourseMap[];
  progress: ApiProgress;
  practiceDays: ApiPracticeDays;
  english: { map: ApiEnglishCourseMap; progress: ApiEnglishProgress } | null;
}) {
  const router = useRouter();
  const stops = useMemo(
    () => (english ? liveEnglishModules(english.map, english.progress) : []),
    [english],
  );
  const map = useMemo(
    () =>
      liveMap(
        courses,
        home,
        stops.length ? englishProgressFromApi(stops) : undefined,
      ),
    [courses, home, stops],
  );

  const open = useCallback(
    (target: string) => {
      const answer = liveRoute(target, map.islands, home, stops);
      if (answer === null) return false;
      if ("say" in answer) return answer.say;
      router.push(answer.href);
      return true;
    },
    [home, map.islands, router, stops],
  );

  /* Save on the server, put the saved values in the store, then refetch the
     page's data so every screen agrees (port slice 6). */
  const savePreferences = useCallback(
    async (change: LivePreferencesChange) => {
      const saved = await updateLearnerPreferences({
        ...(change.hornbillName !== undefined
          ? { hornbill_name: change.hornbillName }
          : {}),
        ...(change.testMonth !== undefined
          ? { test_month: testMonthToApi(change.testMonth) }
          : {}),
      });
      studentStore.setProfile(studentProfileFromApi(profile, saved));
      router.refresh();
    },
    [profile, router],
  );

  const data = useMemo<LiveData>(() => {
    const days = new Set(practiceDays.days);
    return {
      today,
      maths: mathsDataFromApi(progress, home, map.islands, map.progress.maths),
      email: profile.email,
      practiceDays: days,
      streakDays: streakFromDays(today, days),
      savePreferences,
    };
  }, [home, map, practiceDays, profile.email, progress, savePreferences, today]);

  const live = useMemo<LiveApp>(
    () => ({
      progress: map.progress,
      reviewDue: home.unresolved_retry_count,
      streakDays: data.streakDays,
      open,
      supports: (target) => liveSupports(target, map.islands, home, stops),
      data,
    }),
    [data, home, map, open, stops],
  );

  return (
    <StudentSession
      studentId={profile.learner_id}
      today={today}
      onStart={() =>
        studentStore.setProfile(studentProfileFromApi(profile, preferences))
      }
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
