import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiErrorMessage } from "./errors";

export type ReviewQueueResponse = components["schemas"]["ReviewQueueResponse"];
export type ReviewQueueItem = components["schemas"]["ReviewQueueItem"];
export type ReviewQueueState = ReviewQueueItem["state"];
export type ReviewQueueReason = NonNullable<ReviewQueueItem["reason"]>;

export type ReviewQueueFilters = {
  /** One enrolled course. Omit for every enrolled course. */
  courseKey?: string;
  /** Omit for the active queue: due first, then scheduled. */
  state?: ReviewQueueState;
  /** `next_cursor` from the previous page of the same request. */
  cursor?: string;
  /** 1 to 100; the API defaults to 50. */
  limit?: number;
};

/** The query string for a review-queue request, shared by browser and server calls. */
export function reviewQueueQuery(filters: ReviewQueueFilters = {}): string {
  const query = new URLSearchParams();
  if (filters.courseKey) query.set("course_key", filters.courseKey);
  if (filters.state) query.set("state", filters.state);
  if (filters.cursor) query.set("cursor", filters.cursor);
  if (filters.limit !== undefined) query.set("limit", String(filters.limit));
  const text = query.toString();
  return text ? `?${text}` : "";
}

function fixtureGuard(): void {
  if (process.env.NEXT_PUBLIC_USE_API_FIXTURES === "true") {
    throw new Error("The review queue requires the local learning API.");
  }
}

/**
 * The learner's Mathematics review queue: what is due, what is scheduled and
 * what has been cleared. It never contains question content; start a review
 * with `startPracticeSession` in `retry_review` mode for the row's lesson.
 */
export async function getReviewQueue(
  filters: ReviewQueueFilters = {},
  accessToken?: string,
): Promise<ReviewQueueResponse> {
  fixtureGuard();
  const { data, error, response } = await createApiClient(accessToken).GET(
    "/api/v1/review-queue",
    {
      params: {
        query: {
          course_key: filters.courseKey,
          state: filters.state,
          cursor: filters.cursor,
          limit: filters.limit,
        },
      },
    },
  );
  if (error || !data) throw new Error(apiErrorMessage(error, response.status));
  return data;
}
