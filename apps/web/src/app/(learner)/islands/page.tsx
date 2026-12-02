import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { activeCourseKeys } from "@/lib/auth/learner-state";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsEnabled } from "@/lib/features/living-islands";
import {
  getServerCourseMap,
  getServerLearningHome,
} from "@/lib/server/learning-api";
import { liveFromApi } from "@/living-islands/live/live-learner";

import { LiveIslands } from "./live-islands";

export const metadata: Metadata = { title: "Living Islands" };
/* Read the switch on every request, so turning it on needs no rebuild. */
export const dynamic = "force-dynamic";

/** The Mathematics courses the islands are drawn from (Level 1 and Level 2). */
const MATHS_COURSE = /^g3-sec[12]-math$/;

/**
 * Living Islands with the signed-in learner's real data: their name and track,
 * where they are on the maths islands (lesson states and passed checkpoints)
 * and their retry counts. Lessons, practice and checkpoints open the existing
 * lesson and course pages, so marking stays on the server.
 */
export default async function IslandsPage() {
  if (!livingIslandsEnabled()) notFound();

  const learner = await requireEnrolledLearner("/islands");
  const session = await getVerifiedSession();
  if (!learner || !session) notFound();

  const courseKeys = activeCourseKeys(learner).filter((key) =>
    MATHS_COURSE.test(key),
  );
  const [home, courses] = await Promise.all([
    getServerLearningHome(session),
    Promise.all(courseKeys.map((key) => getServerCourseMap(session, key))),
  ]);

  const live = liveFromApi({
    profile: learner.profile,
    courses,
    home,
    now: new Date(),
  });
  return <LiveIslands live={live} />;
}
