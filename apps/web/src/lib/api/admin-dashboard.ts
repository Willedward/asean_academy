import type { components } from "./schema";
import { ApiRequestError, apiRequestError, fetchOrOffline } from "./errors";

export type Overview = components["schemas"]["AdminAnalyticsOverviewResponse"];
export type Students = components["schemas"]["AdminStudentListResponse"];
export type StudentDetail = components["schemas"]["AdminStudentDetailResponse"];
export type Diagnostics =
  components["schemas"]["AdminStudentDiagnosticsResponse"];
export type Questions =
  components["schemas"]["AdminQuestionAnalyticsListResponse"];
export type Users = components["schemas"]["AdminUserListResponse"];
export type Preview = components["schemas"]["CurriculumPreviewResponse"];
export type MigrationInput =
  components["schemas"]["CurriculumMigrationRequest"];
export type Role = components["schemas"]["AdminUserRoleResponse"]["role"];
export type Operations = components["schemas"]["DeploymentStatusResponse"];
export type ContentStatus = components["schemas"]["ContentStatusResponse"];
export type Audit = components["schemas"]["AuditEventListResponse"];
export type Reports = components["schemas"]["AdminQuestionReportListResponse"];
export type Report = components["schemas"]["AdminQuestionReportResponse"];
export type ResetDiagnosticResult =
  components["schemas"]["ResetDiagnosticResponse"];
export type ContentQueue = components["schemas"]["ContentReviewQueueResponse"];
export type ContentItem = components["schemas"]["ContentReviewItemResponse"];
export type ContentPreview =
  components["schemas"]["ContentReviewerPreviewResponse"];
export type ReviewInput = components["schemas"]["RecordContentReviewRequest"];
export type LifecycleInput = components["schemas"]["CreateLifecycleRequest"];
export type BulkReviewPreviewInput =
  components["schemas"]["BulkContentReviewPreviewRequest"];
export type BulkReviewPreview =
  components["schemas"]["BulkContentReviewerPreviewResponse"];
export type BulkReviewInput = components["schemas"]["BulkContentReviewRequest"];
export type BulkReviewResponse =
  components["schemas"]["BulkContentReviewResponse"];
export type BulkPublicationResponse =
  components["schemas"]["BulkPublicationResponse"];
export type RouteReleaseManifest =
  components["schemas"]["RouteReleaseManifestResponse"];
export type EssayFeedbackReleaseEvidence =
  components["schemas"]["EssayFeedbackReleaseEvidenceResponse"];
export type CalibrationReportInput =
  components["schemas"]["RecordCalibrationReportRequest"];
export type CalibrationEvidence =
  components["schemas"]["CalibrationEvidenceResponse"];
export type PrivacyReviewInput = components["schemas"]["PrivacyReviewRequest"];
export type PrivacyReview = components["schemas"]["PrivacyReviewResponse"];
export type ReleaseDecisionInput =
  components["schemas"]["ReleaseDecisionRequest"];
export type ReleaseDecision =
  components["schemas"]["ReleaseDecisionResponse"];
export type ConsentDecisionInput =
  components["schemas"]["ConsentDecisionRequest"];
export type ConsentDecision = components["schemas"]["ConsentDecisionResponse"];
export type EssayMarkingSampleList =
  components["schemas"]["EssayMarkingSampleListResponse"];
export type EssayMarkingSampleSummary =
  components["schemas"]["EssayMarkingSampleSummary"];
export type EssayMarkingSample =
  components["schemas"]["EssayMarkingSampleResponse"];
export type EssayMark = components["schemas"]["EssayMark"];
export type SaveEssayMarkInput = components["schemas"]["SaveEssayMarkRequest"];
export type EssayMarkComparison =
  components["schemas"]["EssayMarkComparisonResponse"];
export type FeedbackRunList = components["schemas"]["FeedbackRunListResponse"];
export type FeedbackRun = components["schemas"]["FeedbackRunResponse"];
export type FeedbackJudgement = components["schemas"]["FeedbackJudgement"];
export type SaveFeedbackJudgementInput =
  components["schemas"]["SaveFeedbackJudgementRequest"];

const INVALID_RESPONSE_MESSAGE =
  "The learning service timed out or restarted. Please try again.";

export async function adminRequest<T>(
  path: string,
  body?: unknown,
  method = "POST",
): Promise<T> {
  const response = await fetchOrOffline(`/api/v1/admin/${path}`, {
    method: body === undefined ? "GET" : method,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Request-ID": crypto.randomUUID(),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  // Some staff actions answer 204 with no body when they succeed.
  if (response.status === 204) return undefined as T;
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiRequestError(
      INVALID_RESPONSE_MESSAGE,
      response.ok ? 502 : response.status,
      "learning_api_invalid_response",
      response.headers.get("x-request-id") ?? undefined,
    );
  }
  if (!response.ok) throw apiRequestError(data, response.status);
  return data as T;
}

export type GatInventory = components["schemas"]["AdminGatInventoryResponse"];
export type GatProgress = components["schemas"]["AdminGatProgressResponse"];
