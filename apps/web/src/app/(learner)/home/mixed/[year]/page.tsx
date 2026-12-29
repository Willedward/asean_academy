import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { learnerStreakDays } from "@/lib/server/streak";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { RouteShell } from "@/living-islands/components/route-shell";
import { RS } from "@/living-islands/components/route-shell-styles";

import { pilotDay } from "../../pilot-day";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mixed problems" };

const LESSON_STATE: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  practice_completed: "Practice done",
  proficient: "Practice done",
  mastered: "Mastered",
};

export default async function MixedIslandPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  if (!livingIslandsUiEnabled()) notFound();
  const { year } = await params;
  if (year !== "1" && year !== "2") notFound();
  const learner = await requireEnrolledLearner(`/home/mixed/${year}`);
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  let course, progress, streakDays;
  try {
    [course, progress, streakDays] = await Promise.all([
      getServerCourseMap(session, `g3-sec${year}-math`),
      getServerProgress(session),
      learnerStreakDays(session, learner.clock?.local_date ?? pilotDay()),
    ]);
  } catch (error) {
    if (error instanceof ServerLearningApiError && error.status === 404)
      notFound();
    throw error;
  }
  const unit = course.units.find(
    (item) => item.stable_key === `g3-sec${year}-mixed`,
  );
  if (!unit) notFound();
  const lesson = unit.lessons[0]!;
  const checkpoint = progress.checkpoints.find(
    (item) => item.unit_key === unit.stable_key,
  );
  const checkpointHref =
    checkpoint?.last_session_id && checkpoint.state === "in_progress"
      ? `/home/checkpoints/${checkpoint.last_session_id}`
      : `/home/checkpoints/start/${unit.stable_key}`;
  /* It opens once every topic island of the year is done; the server enforces this too. */
  const topics = course.units.filter((item) => item !== unit);
  const passed = topics.filter((item) =>
    progress.checkpoints.some(
      (cp) => cp.unit_key === item.stable_key && cp.state === "passed",
    ),
  ).length;
  const locked = !lesson.unlocked && checkpoint?.state !== "passed";
  const practised = ["practice_completed", "proficient", "mastered"].includes(
    lesson.progress_state,
  );
  return (
    <RouteShell
      learner={{ profile: learner.profile, preferences: learner.preferences }}
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      streakDays={streakDays}
    >
      <div className={RS.page}>
        <Link href="/home" className={RS.back}>
          ‹ Back to the map
        </Link>
        <div className="flex flex-col gap-1">
          <p className={RS.eyebrow}>
            Secondary {year} · Final island · M{year}
          </p>
          <h1 className={RS.title}>Mixed problems</h1>
          <p className={RS.lead}>
            Bring together what you have learned across this year’s topics. Each
            question links two or three topics in parts.
          </p>
        </div>
        {locked ? (
          <section className={RS.card} aria-labelledby="mixed-locked">
            <span className={RS.chip}>Locked</span>
            <h2 id="mixed-locked" className={RS.h2}>
              This island is still in the mist
            </h2>
            <p className={RS.text}>
              Finish every Secondary {year} island to open it. An island is
              finished when you pass its checkpoint.
            </p>
            <p className={RS.small}>
              {passed} of {topics.length} islands finished
            </p>
            <Link className={RS.primary} href="/home">
              Keep going on the map
            </Link>
          </section>
        ) : (
          <>
        <section className={RS.card} aria-labelledby="mixed-lesson">
          <span className={practised ? RS.done : RS.chip}>
            Lesson · {LESSON_STATE[lesson.progress_state] ?? "Not started"}
          </span>
          <h2 id="mixed-lesson" className={RS.h2}>
            {lesson.title}
          </h2>
          <p className={RS.text}>{lesson.summary}</p>
          <p className={RS.small}>
            Worked examples, then {lesson.required_practice_count} practice
            questions · about {lesson.estimated_minutes} min to read
          </p>
          <Link
            className={RS.primary}
            href={`/home/lessons/${lesson.stable_key}`}
          >
            {practised ? "Open lesson and practice" : "Start the lesson"}
          </Link>
        </section>
        <section className={RS.sea} aria-labelledby="mixed-checkpoint">
          <span className={RS.chipOnSea}>
            Checkpoint ·{" "}
            {checkpoint?.state === "passed"
              ? "Passed"
              : checkpoint?.state === "in_progress"
                ? "In progress"
                : checkpoint?.available
                  ? "Ready"
                  : "Locked"}
          </span>
          <h2 id="mixed-checkpoint" className={RS.h2}>
            Checkpoint
          </h2>
          <p className={RS.text}>
            {unit.checkpoint_question_count} mixed questions. Passing it masters
            this island; your topic islands keep their own progress.
          </p>
          {checkpoint?.state === "passed" ? (
            <p role="status" className={RS.text}>
              Mixed problems mastered
            </p>
          ) : checkpoint?.available || checkpoint?.state === "in_progress" ? (
            <Link className={RS.teal} href={checkpointHref}>
              {checkpoint.state === "in_progress"
                ? "Resume checkpoint"
                : "Start checkpoint"}
            </Link>
          ) : (
            <p className={RS.small}>
              Complete the practice to open the checkpoint.
            </p>
          )}
        </section>
          </>
        )}
      </div>
    </RouteShell>
  );
}
