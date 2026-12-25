"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { createRetryReviewSession } from "@/lib/api/practice";
import type { ReviewQueueResponse } from "@/lib/api/review-queue";
import { makeLiveLeague } from "@/living-islands/api/league";
import type { LeagueMode } from "@/lib/api/engagement-preview";
import {
  englishProgressFromApi,
  liveEnglishModules,
  type ApiEnglishCourseMap,
  type ApiEnglishProgress,
} from "@/living-islands/api/english";
import { liveRoute, liveSupports } from "@/living-islands/api/live-routes";
import {
  dueCount,
  firstDueLesson,
  reviewRowsFromApi,
} from "@/living-islands/api/review-queue";
import {
  liveMap,
  planIslandOrder,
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
import type {
  LiveData,
  LivePreferencesChange,
  LiveStudyPlan,
} from "@/living-islands/api/live-data";
import { updateLearnerPreferences } from "@/lib/api/identity";
import { loadPlan, planKeyOf, savePlan } from "@/living-islands/lib/saved-plan";
import { StudentSession } from "@/living-islands/lib/student-session";
import type { LiveApp } from "@/living-islands/live-app";
import { LivingIslandsLive } from "@/living-islands/screens/live-shell";
import { studentStore } from "@/living-islands/student-store";
import type { ServerAccess } from "@/living-islands/billing/plan-store";

/**
 * The Living Islands shell on the signed-in learner's data (port slice 1).
 * The server page passes plain API responses down. Everything about the
 * student is put into the stores here, in the browser, inside a
 * StudentSession (audit F-024). Screens that are not ported yet open the page
 * of the app as it is today.
 */
export function LivingIslandsApp({
  profile,
  access = null,
  preferences,
  today,
  home,
  courses,
  reviewQueue = null,
  reviewCleared = null,
  progress,
  practiceDays,
  hasLeague,
  leagueMode,
  gatMode,
  english,
  openOn,
  openPage,
}: {
  profile: ApiProfile;
  /** The plan from /me, only while the paywall is on (null: nothing is locked, as before). */
  access?: ServerAccess | null;
  preferences: ApiPreferences | null;
  today: string;
  home: LearningHome;
  courses: CourseMap[];
  /** The review queue (due and scheduled) and the cleared list; null when they could not be loaded. */
  reviewQueue?: ReviewQueueResponse | null;
  reviewCleared?: ReviewQueueResponse | null;
  progress: ApiProgress;
  practiceDays: ApiPracticeDays;
  /** The server says this learner has a league (test learners only for now). */
  hasLeague: boolean;
  leagueMode?: LeagueMode | null;
  /** Which GAT this learner has: the real one, the synthetic test preview, or none yet. */
  gatMode: "live" | "preview" | null;
  english: { map: ApiEnglishCourseMap; progress: ApiEnglishProgress } | null;
  /** The subject the map opens on ("/home?subject=english"). */
  openOn?: "maths" | "english" | "patterns";
  /** A shell page to open instead of the map ("/home?page=practise"). */
  openPage?: "plan" | "practise" | "me";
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
      router.push(`/home/practice/${encodeURIComponent(session.session_id)}`);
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
      const answer = liveRoute(target, map.islands, home, { league: hasLeague, gat: gatMode }, stops);
      if (answer === null) return false;
      if ("say" in answer) return answer.say;
      router.push(answer.href);
      return true;
    },
    [gatMode, hasLeague, home, map.islands, router, startReview, stops],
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
      studentStore.updateProfile(studentProfileFromApi(profile, saved));
      router.refresh();
    },
    [profile, router],
  );

  /* The study plan is saved on the account, so it follows the learner to another
     device. This browser also keeps today's list (lib/saved-plan.ts). */
  const savedPlan = useRef(planKeyOf(preferences?.study_days, preferences?.study_mix));
  useEffect(
    () =>
      studentStore.subscribe(() => {
        const plan = studentStore.get().plan;
        if (!plan?.set) return;
        savePlan(profile.learner_id, plan);
        const key = planKeyOf(plan.days, plan.mix);
        if (!key || key === savedPlan.current) return;
        savedPlan.current = key;
        void updateLearnerPreferences({
          study_days: plan.days,
          study_mix: plan.mix as LiveStudyPlan["mix"],
        }).catch(() => {
          savedPlan.current = null; // try again on the next change
        });
      }),
    [profile.learner_id],
  );

  const reviewDue = dueCount(reviewQueue, home.unresolved_retry_count);
  const data = useMemo<LiveData>(() => {
    const days = new Set(practiceDays.days);
    return {
      today,
      mixedIslands: courses.flatMap((course) => course.units
        .filter((unit) => unit.stable_key.endsWith("-mixed"))
        .map((unit) => ({
          year: course.school_level === "secondary_1" ? 1 : 2,
          lessonKey: unit.lessons[0]!.stable_key,
          unlocked: unit.lessons[0]!.unlocked,
          lessonState: unit.lessons[0]!.progress_state,
          state: progress.checkpoints.find((cp) => cp.unit_key === unit.stable_key)?.state ?? "locked",
        }))),
      maths: mathsDataFromApi(progress, home, map.islands, map.progress.maths),
      email: profile.email,
      practiceDays: days,
      streakDays: streakFromDays(today, days),
      reviewDue,
      islandOrder: planIslandOrder(map.islands, map.progress.maths),
      savePreferences,
      league: hasLeague ? makeLiveLeague(leagueMode ?? "preview") : undefined,
      gat: gatMode,
    };
  }, [courses, gatMode, hasLeague, home, leagueMode, map, practiceDays, profile.email, progress, reviewDue, savePreferences, today]);

  const live = useMemo<LiveApp>(
    () => ({
      progress: map.progress,
      reviewDue,
      streakDays: data.streakDays,
      open,
      supports: (target) => liveSupports(target, map.islands, home, { league: hasLeague, gat: gatMode }, stops),
      review: {
        ...reviewRows,
        start: () => void startReview(),
        starting,
        error: reviewError ?? (reviewQueue ? null : "Your review list could not be loaded. Try again in a moment."),
      },
      data,
    }),
    [data, gatMode, hasLeague, home, map, open, reviewDue, reviewRows, startReview, starting, reviewError, reviewQueue, stops],
  );

  return (
    <StudentSession
      studentId={profile.learner_id}
      today={today}
      access={access}
      onStart={() => {
        studentStore.setProfile(studentProfileFromApi(profile, preferences));
        const local = loadPlan(profile.learner_id);
        const days = preferences?.study_days;
        const mix = preferences?.study_mix;
        // The account decides; this browser's copy adds today's list when it matches.
        if (days && mix)
          studentStore.setPlan(
            local && planKeyOf(local.days, local.mix) === planKeyOf(days, mix)
              ? local
              : { days: days.slice(), mix, set: true },
          );
        else if (local) studentStore.setPlan(local);
      }}
      fallback={
        <p role="status" className="p-8 text-center">
          Loading
        </p>
      }
    >
      <LivingIslandsLive live={live} learnerId={profile.learner_id} openOn={openOn} openPage={openPage} />
    </StudentSession>
  );
}
