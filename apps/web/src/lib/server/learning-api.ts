import "server-only";

import type { CourseMapResponse, LessonResponse } from "@/lib/api/course";
import type { CurrentLearnerResponse } from "@/lib/api/identity";
import type {
  DiagnosticNext,
  DiagnosticResult,
  DiagnosticSession,
} from "@/lib/api/diagnostics";
import type {
  EnglishCourseMapResponse,
  EnglishDiagnosticNextResponse,
  EnglishEssayDraftResponse,
  EnglishEssayPromptResponse,
  EnglishLessonResponse,
  EnglishProgressResponse,
} from "@/lib/api/english";
import type {
  LearningHomeResponse,
  ProgressResponse,
} from "@/lib/api/progress";
import type { PracticeSessionSummary } from "@/lib/api/practice";
import type {
  LessonHistoryResponse,
  PracticeDayRange,
  PracticeDaysResponse,
} from "@/lib/api/progress-history";
import {
  reviewQueueQuery,
  type ReviewQueueFilters,
  type ReviewQueueResponse,
} from "@/lib/api/review-queue";
import type { components } from "@/lib/api/schema";
import type { VerifiedSession } from "@/lib/auth/session";
import { ensureLearningApiReady } from "@/lib/server/learning-api-readiness";

function baseUrl(): string {
  return (process.env.LEARNING_API_URL ?? "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
}

type ErrorBody = {
  error?: { code?: string; message?: string; request_id?: string; details?: Record<string, unknown> | null };
};

export class ServerLearningApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    /** The error's details, for example { feature } on plan_upgrade_required. */
    readonly details?: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = "ServerLearningApiError";
  }
}

async function parseError(response: Response): Promise<ServerLearningApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // The fallback below deliberately hides upstream response details.
  }
  return new ServerLearningApiError(
    body.error?.message ?? `Learning API returned ${response.status}.`,
    response.status,
    body.error?.code ?? "learning_api_error",
    body.error?.request_id,
    body.error?.details ?? null,
  );
}

// Lesson bodies are the same for every learner allowed to see them, and the API sends an
// ETag for them (services/learning_api/src/learning_api/http_cache.py). The API still checks
// the learner's access on every request before it answers 304, so keeping the last body per
// path here only saves re-sending it. Bounded; only paths passed with `revalidate`.
const REVALIDATED_BODY_LIMIT = 200;
const revalidatedBodies = new Map<string, { etag: string; body: unknown }>();

function rememberRevalidatedBody(path: string, etag: string, body: unknown) {
  revalidatedBodies.delete(path);
  revalidatedBodies.set(path, { etag, body });
  if (revalidatedBodies.size > REVALIDATED_BODY_LIMIT) {
    const oldest = revalidatedBodies.keys().next().value;
    if (oldest !== undefined) revalidatedBodies.delete(oldest);
  }
}

/** For tests. */
export function clearRevalidatedBodies() {
  revalidatedBodies.clear();
}

async function getServerJson<T>(
  session: VerifiedSession,
  path: string,
  { revalidate = false }: { revalidate?: boolean } = {},
): Promise<T> {
  const apiBaseUrl = baseUrl();
  const requestId = crypto.randomUUID();
  const remembered = revalidate ? revalidatedBodies.get(path) : undefined;
  let response: Response;
  try {
    await ensureLearningApiReady(apiBaseUrl);
    response = await fetch(`${apiBaseUrl}${path}`, {
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.accessToken}`,
        "X-Request-ID": requestId,
        ...(remembered ? { "If-None-Match": remembered.etag } : {}),
      },
    });
  } catch {
    throw new ServerLearningApiError(
      "The learning service could not be reached.",
      503,
      "learning_api_unavailable",
      requestId,
    );
  }
  if (response.status === 304 && remembered) {
    return structuredClone(remembered.body) as T;
  }
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as T;
  const etag = response.headers.get("etag");
  if (revalidate && etag) rememberRevalidatedBody(path, etag, structuredClone(body));
  return body;
}

export async function getServerLearner(
  session: VerifiedSession,
): Promise<CurrentLearnerResponse> {
  return getServerJson(session, "/api/v1/me");
}

export async function getServerLearningHome(
  session: VerifiedSession,
): Promise<LearningHomeResponse> {
  return getServerJson(session, "/api/v1/learning-home");
}

export async function getServerCourseMap(
  session: VerifiedSession,
  courseKey: string,
): Promise<CourseMapResponse> {
  return getServerJson(
    session,
    `/api/v1/courses/${encodeURIComponent(courseKey)}/map`,
  );
}

export async function getServerProgress(
  session: VerifiedSession,
): Promise<ProgressResponse> {
  return getServerJson(session, "/api/v1/progress");
}

export async function getServerLessonHistory(
  session: VerifiedSession,
  lessonKey: string,
): Promise<LessonHistoryResponse> {
  return getServerJson(
    session,
    `/api/v1/progress/lessons/${encodeURIComponent(lessonKey)}/history`,
  );
}

export async function getServerPracticeDays(
  session: VerifiedSession,
  range: PracticeDayRange = {},
): Promise<PracticeDaysResponse> {
  const query = new URLSearchParams();
  if (range.from) query.set("from", range.from);
  if (range.to) query.set("to", range.to);
  const suffix = query.size ? `?${query}` : "";
  return getServerJson(session, `/api/v1/progress/practice-days${suffix}`);
}

export async function getServerReviewQueue(
  session: VerifiedSession,
  filters: ReviewQueueFilters = {},
): Promise<ReviewQueueResponse> {
  return getServerJson(
    session,
    `/api/v1/review-queue${reviewQueueQuery(filters)}`,
  );
}

export async function getServerEnglishCourseMap(
  session: VerifiedSession,
): Promise<EnglishCourseMapResponse> {
  return getServerJson(session, "/api/v1/english/course-map");
}

export async function getServerEnglishProgress(
  session: VerifiedSession,
): Promise<EnglishProgressResponse> {
  return getServerJson(session, "/api/v1/english/progress");
}

export async function getServerEnglishDiagnosticNext(
  session: VerifiedSession,
): Promise<EnglishDiagnosticNextResponse> {
  return getServerJson(session, "/api/v1/english/diagnostics/next");
}

export async function getServerCurrentEnglishEssayPrompt(
  session: VerifiedSession,
): Promise<EnglishEssayPromptResponse | null> {
  try {
    return await getServerJson(session, "/api/v1/english/essay-prompts/current");
  } catch (error) {
    if (
      error instanceof ServerLearningApiError &&
      error.code === "essay_prompt_not_found"
    )
      return null;
    throw error;
  }
}

export async function getServerEnglishEssayDraft(
  session: VerifiedSession,
  draftId: string,
): Promise<EnglishEssayDraftResponse> {
  return getServerJson(
    session,
    `/api/v1/english/essay-drafts/${encodeURIComponent(draftId)}`,
  );
}

export async function getServerEnglishLesson(
  session: VerifiedSession,
  lessonKey: string,
): Promise<EnglishLessonResponse> {
  return getServerJson(
    session,
    `/api/v1/english/lessons/${encodeURIComponent(lessonKey)}`,
  );
}

export async function getServerLesson(
  session: VerifiedSession,
  lessonKey: string,
): Promise<LessonResponse> {
  return getServerJson(
    session,
    `/api/v1/lessons/${encodeURIComponent(lessonKey)}`,
    { revalidate: true },
  );
}

export async function getServerPracticeSession(
  session: VerifiedSession,
  sessionId: string,
): Promise<PracticeSessionSummary> {
  return getServerJson(
    session,
    `/api/v1/practice-sessions/${encodeURIComponent(sessionId)}`,
  );
}

export async function getServerDiagnosticNext(
  session: VerifiedSession,
): Promise<DiagnosticNext> {
  return getServerJson(session, "/api/v1/diagnostics/next");
}

export async function getServerDiagnosticSession(
  session: VerifiedSession,
  sessionId: string,
): Promise<DiagnosticSession> {
  return getServerJson(
    session,
    `/api/v1/diagnostics/sessions/${encodeURIComponent(sessionId)}`,
  );
}

export async function getServerDiagnosticResult(
  session: VerifiedSession,
  sessionId: string,
): Promise<DiagnosticResult> {
  return getServerJson(
    session,
    `/api/v1/diagnostics/sessions/${encodeURIComponent(sessionId)}/result`,
  );
}

/** The real league: 404 unless the API switch is on. Opening it joins the learner, opted out. */
export async function getServerLeagueProgress(
  session: VerifiedSession,
): Promise<components["schemas"]["LeagueProgress"]> {
  return getServerJson(session, "/api/v1/league/progress");
}

/** Test-only engagement routes: 404 outside a local test environment. */
export async function getServerEngagementPreview(
  session: VerifiedSession,
): Promise<components["schemas"]["TestEngagementProgress"]> {
  return getServerJson(session, "/api/v1/test/engagement/progress");
}

/** GAT for enrolled learners. Says it is closed unless the API setting is on and sets are published. */
export async function getServerGatAvailability(
  session: VerifiedSession,
): Promise<components["schemas"]["GatAvailability"]> {
  return getServerJson(session, "/api/v1/gat/availability");
}

export async function getServerGatHistory(
  session: VerifiedSession,
): Promise<components["schemas"]["GatHistory"]> {
  return getServerJson(session, "/api/v1/gat/test-sessions");
}

/* The test preview: call these behind lib/server/gat-preview (port slice 10). */
export async function getServerGatForms(
  session: VerifiedSession,
): Promise<components["schemas"]["GatForms"]> {
  return getServerJson(session, "/api/v1/test/gat/forms");
}

export async function getServerGatProgress(
  session: VerifiedSession,
): Promise<components["schemas"]["GatProgress"]> {
  return getServerJson(session, "/api/v1/test/gat/progress");
}
