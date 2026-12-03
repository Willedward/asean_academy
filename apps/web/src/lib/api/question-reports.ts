import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiErrorMessage, apiRequestError } from "./errors";

export type QuestionReport = components["schemas"]["QuestionReportResponse"];
export type ReportCategory = components["schemas"]["CreateQuestionReportRequest"]["category"];

export async function createQuestionReport(input: {
  session_id: string;
  question_key: string;
  question_revision: number;
  category: ReportCategory;
  comment: string;
}): Promise<QuestionReport> {
  const { data, error, response } = await createApiClient().POST(
    "/api/v1/question-reports",
    { body: input },
  );
  if (error || !data) throw new Error(apiErrorMessage(error, response.status));
  return data;
}

/** The signed-in learner's own reports, newest first, with their status. */
export async function listQuestionReports(): Promise<QuestionReport[]> {
  const { data, error, response } = await createApiClient().GET(
    "/api/v1/question-reports",
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data.reports;
}
