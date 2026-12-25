import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiRequestError } from "./errors";

export type Invitation = components["schemas"]["InvitationResponse"];
export type CreatedInvitation =
  components["schemas"]["CreatedInvitationResponse"];
export type InvitationList = components["schemas"]["InvitationListResponse"];
export type OperationsSummary =
  components["schemas"]["BetaOperationsSummaryResponse"];
export type AuditEventList = components["schemas"]["AuditEventListResponse"];
export type CreateInvitationInput = Omit<
  components["schemas"]["CreateInvitationRequest"],
  "course_key" | "target_track"
> &
  ({ course_key: string } | { target_track: "sec3-entry" });

export async function listInvitations(): Promise<InvitationList> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/invitations",
    {
      params: { query: { limit: 100, offset: 0 } },
    },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function createInvitation(
  input: CreateInvitationInput,
): Promise<CreatedInvitation> {
  const { data, error, response } = await createApiClient().POST(
    "/api/v1/admin/invitations",
    {
      // The generated type marks course_key required because it has a server default.
      body: input as components["schemas"]["CreateInvitationRequest"],
    },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function revokeInvitation(
  invitationId: string,
): Promise<Invitation> {
  const { data, error, response } = await createApiClient().POST(
    "/api/v1/admin/invitations/{invitation_id}/revoke",
    { params: { path: { invitation_id: invitationId } } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function getOperationsSummary(): Promise<OperationsSummary> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/operations/summary",
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function listAuditEvents(): Promise<AuditEventList> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/audit-events",
    { params: { query: { limit: 50 } } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export type AccountDeletionPreview =
  components["schemas"]["AccountDeletionPreviewResponse"];
export type AccountDeletionResult =
  components["schemas"]["AccountDeletionResponse"];
export type ExecuteAccountDeletionInput =
  components["schemas"]["ExecuteAccountDeletionRequest"];

export async function previewStudentDeletion(
  learnerId: string,
): Promise<AccountDeletionPreview> {
  const { data, error, response } = await createApiClient().POST(
    "/api/v1/admin/students/{learner_id}/deletion/preview",
    { params: { path: { learner_id: learnerId } } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function executeStudentDeletion(
  learnerId: string,
  input: ExecuteAccountDeletionInput,
): Promise<AccountDeletionResult> {
  const { data, error, response } = await createApiClient().POST(
    "/api/v1/admin/students/{learner_id}/deletion/execute",
    {
      params: { path: { learner_id: learnerId } },
      body: input,
    },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export type LeagueSwitch = components["schemas"]["LeagueSwitch"];

export async function getLeagueSwitch(): Promise<LeagueSwitch> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/league-switch",
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function setLeagueSwitch(enabled: boolean): Promise<LeagueSwitch> {
  const { data, error, response } = await createApiClient().PUT(
    "/api/v1/admin/league-switch",
    { body: { enabled } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function resetLeagueSwitch(): Promise<LeagueSwitch> {
  const { data, error, response } = await createApiClient().DELETE(
    "/api/v1/admin/league-switch",
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export type AiUsageReport = components["schemas"]["AiUsageReport"];
export type AiUsageQuery = {
  grain: "day" | "week" | "month";
  start?: string;
  end?: string;
  feature?: "tutor" | "essay_feedback";
  student_id?: string;
};

export async function getAiUsage(query: AiUsageQuery): Promise<AiUsageReport> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/ai-usage",
    { params: { query } },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

export async function getAiUsageCsv(query: AiUsageQuery): Promise<Blob> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/admin/ai-usage/csv",
    { params: { query }, parseAs: "blob" },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data as Blob;
}
