import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import {
  getServerEnglishCourseMap,
  getServerEnglishProgress,
  ServerLearningApiError,
} from "@/lib/server/learning-api";
import { liveEnglishModules } from "@/living-islands/api/english";

import { pilotDay } from "../../pilot-day";
import { EnglishLoadError } from "../english-error";
import { ModuleApp } from "./module-app";

export const metadata: Metadata = { title: "English" };
export const dynamic = "force-dynamic";

/** One harbour stop: an English module's lessons (port slice 7a). */
export default async function EnglishModulePage({
  params,
}: PageProps<"/islands/english/[moduleCode]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { moduleCode } = await params;
  const learner = await requireEnrolledLearner(
    `/islands/english/${encodeURIComponent(moduleCode)}`,
  );
  const session = await getVerifiedSession();
  if (!learner || !session) return null;

  let stop;
  try {
    const [map, progress] = await Promise.all([
      getServerEnglishCourseMap(session),
      getServerEnglishProgress(session),
    ]);
    stop = liveEnglishModules(map, progress).find((m) => m.code === moduleCode);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    return <EnglishLoadError requestId={error.requestId} />;
  }
  if (!stop) notFound();
  return (
    <ModuleApp
      studentId={learner.profile.learner_id}
      today={learner.clock?.local_date ?? pilotDay()}
      stop={stop}
    />
  );
}
