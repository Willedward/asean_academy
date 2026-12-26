import { notFound } from "next/navigation";

import { TryLessonFlow } from "@/components/try-lesson/try-lesson-flow";
import { tryLessonEnabled, tryLessonLevels } from "@/lib/features/try-lesson";

export const dynamic = "force-dynamic";

/* Try a free lesson, before any account. Off unless ASEAN_ACADEMY_TRY_LESSON_ENABLED is "true". */
export default async function TryLessonPage({ searchParams }: PageProps<"/try">) {
  if (!tryLessonEnabled()) notFound();
  const query = await searchParams;
  const lang = query.lang === "id" ? "id" : "en";
  const openLevels = tryLessonLevels();
  const asked = query.level === "sec1" || query.level === "sec3" ? query.level : undefined;
  const level = asked && openLevels.includes(asked) ? asked : openLevels.length === 1 ? openLevels[0] : undefined;
  return <TryLessonFlow lang={lang} initialLevel={level} openLevels={openLevels} origin={process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? ""} />;
}
