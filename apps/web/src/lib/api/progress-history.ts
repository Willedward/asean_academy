import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiErrorMessage } from "./errors";

export type LessonHistoryResponse =
  components["schemas"]["LessonHistoryResponse"];
export type LessonHistorySessionResponse =
  components["schemas"]["LessonHistorySessionResponse"];
export type PracticeDaysResponse =
  components["schemas"]["PracticeDaysResponse"];

/** Local calendar days as YYYY-MM-DD. The server decides which days count. */
export type PracticeDayRange = { from?: string; to?: string };

function fixtureGuard(): void {
  if (process.env.NEXT_PUBLIC_USE_API_FIXTURES === "true") {
    throw new Error("Learner progress requires the local learning API.");
  }
}

export async function getLessonHistory(
  lessonKey: string,
  accessToken?: string,
): Promise<LessonHistoryResponse> {
  fixtureGuard();
  const { data, error, response } = await createApiClient(accessToken).GET(
    "/api/v1/progress/lessons/{lesson_key}/history",
    { params: { path: { lesson_key: lessonKey } } },
  );
  if (error || !data) throw new Error(apiErrorMessage(error, response.status));
  return data;
}

export async function getPracticeDays(
  range: PracticeDayRange = {},
  accessToken?: string,
): Promise<PracticeDaysResponse> {
  fixtureGuard();
  const { data, error, response } = await createApiClient(accessToken).GET(
    "/api/v1/progress/practice-days",
    { params: { query: range } },
  );
  if (error || !data) throw new Error(apiErrorMessage(error, response.status));
  return data;
}
