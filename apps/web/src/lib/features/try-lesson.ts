/** "Try a free lesson" is public only when ASEAN_ACADEMY_TRY_LESSON_ENABLED is "true" (the API has the same switch). */
export function tryLessonEnabled(environment: Record<string, string | undefined> = process.env): boolean {
  return environment.ASEAN_ACADEMY_TRY_LESSON_ENABLED?.trim().toLowerCase() === "true";
}

/** Entry levels the free lesson offers (the API reads the same ASEAN_ACADEMY_TRY_LESSON_LEVELS).
 * OPEN DECISION (25 Dec 2026): Sec 3 only until Sec 1 practice is ready, to match the landing page. */
export function tryLessonLevels(environment: Record<string, string | undefined> = process.env): ("sec1" | "sec3")[] {
  const raw = environment.ASEAN_ACADEMY_TRY_LESSON_LEVELS ?? "sec3";
  const levels = raw.split(",").map((item) => item.trim().toLowerCase());
  const open = (["sec1", "sec3"] as const).filter((level) => levels.includes(level));
  return open.length ? open : ["sec3"];
}
