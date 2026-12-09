import Link from "next/link";
import { MathsMockLink } from "@/living-islands/screens/mocks/maths-mock-live";
import { notFound } from "next/navigation";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerCourseMap,
  getServerProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mixed problems" };

export default async function MixedIslandPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  if (!livingIslandsUiEnabled()) notFound();
  const { year } = await params;
  if (year !== "1" && year !== "2") notFound();
  const learner = await requireEnrolledLearner(`/islands/mixed/${year}`);
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  let course, progress;
  try {
    [course, progress] = await Promise.all([
      getServerCourseMap(session, `g3-sec${year}-math`),
      getServerProgress(session),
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
      ? `/islands/checkpoints/${checkpoint.last_session_id}`
      : `/islands/checkpoints/start/${unit.stable_key}`;
  return (
    <main
      id="main-content"
      className="mx-auto max-w-3xl space-y-6 p-6 text-[#0f3d40]"
    >
      <Link href="/islands" className="underline">
        Back to the map
      </Link>
      <p>Secondary {year} · Final island</p>
      <h1 className="text-3xl font-bold">Mixed problems</h1>
      <p>Bring together what you have learned across this year’s topics.</p>
      <section className="space-y-3 rounded-3xl border p-6">
        <h2 className="text-xl font-bold">{lesson.title}</h2>
        <p>{lesson.summary}</p>
        <p>
          {lesson.progress_state === "mastered"
            ? "Mastered"
            : lesson.progress_state === "proficient"
              ? "Practice complete"
              : "Worked example and practice"}
        </p>
        <Link
          className="inline-block rounded-xl bg-[#007f78] px-5 py-3 font-bold text-white"
          href={`/islands/lessons/${lesson.stable_key}`}
        >
          Open lesson and practice
        </Link>
      </section>
      <section className="space-y-3 rounded-3xl border p-6">
        <h2 className="text-xl font-bold">Checkpoint</h2>
        <p>{unit.checkpoint_question_count} mixed questions</p>
        {checkpoint?.state === "passed" ? (
          <p role="status">Mixed problems mastered</p>
        ) : checkpoint?.available || checkpoint?.state === "in_progress" ? (
          <Link
            className="inline-block rounded-xl bg-[#007f78] px-5 py-3 font-bold text-white"
            href={checkpointHref}
          >
            {checkpoint.state === "in_progress"
              ? "Resume checkpoint"
              : "Start checkpoint"}
          </Link>
        ) : (
          <p>Complete the practice to open the checkpoint.</p>
        )}
      </section>
      <MathsMockLink />
    </main>
  );
}
