/** "Try a free lesson" is public only when ASEAN_ACADEMY_TRY_LESSON_ENABLED is "true" (the API has the same switch). */
export function tryLessonEnabled(environment: Record<string, string | undefined> = process.env): boolean {
  return environment.ASEAN_ACADEMY_TRY_LESSON_ENABLED?.trim().toLowerCase() === "true";
}
