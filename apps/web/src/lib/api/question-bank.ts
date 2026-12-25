import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiRequestError } from "./errors";

export type QuestionBankResponse = components["schemas"]["QuestionBankResponse"];
export type QuestionBankItem = components["schemas"]["QuestionBankItem"];
export type QuestionBankTopic = components["schemas"]["QuestionBankTopic"];
export type DifficultyBand = QuestionBankItem["difficulty_band"];
export type BankTab = "all" | "not_tried" | "missed" | "saved";
export type CalculatorFilter = "allowed" | "not_allowed";
export type PracticeSessionResponse = components["schemas"]["PracticeSessionResponse"];

export type QuestionBankFilters = {
  courseKey?: string;
  unitKey?: string;
  lessonKey?: string;
  difficulty?: DifficultyBand[];
  calculator?: CalculatorFilter;
  tab?: BankTab;
  q?: string;
  cursor?: string;
  limit?: number;
};

function fixtureGuard(): void {
  if (process.env.NEXT_PUBLIC_USE_API_FIXTURES === "true") {
    throw new Error("The question bank requires the local learning API.");
  }
}

/** The learner's Mathematics question bank. Titles and labels only: a question opens in a practice session. */
export async function browseQuestionBank(
  filters: QuestionBankFilters = {},
  accessToken?: string,
): Promise<QuestionBankResponse> {
  fixtureGuard();
  const { data, error, response } = await createApiClient(accessToken).GET(
    "/api/v1/question-bank/questions",
    {
      params: {
        query: {
          course_key: filters.courseKey,
          unit_key: filters.unitKey,
          lesson_key: filters.lessonKey,
          difficulty: filters.difficulty?.length ? filters.difficulty : undefined,
          calculator: filters.calculator,
          tab: filters.tab,
          q: filters.q?.trim() || undefined,
          cursor: filters.cursor,
          limit: filters.limit,
        },
      },
    },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

/** Saves or unsaves (stars) one question for this learner. */
export async function setQuestionSaved(
  questionKey: string,
  saved: boolean,
  accessToken?: string,
): Promise<boolean> {
  fixtureGuard();
  const client = createApiClient(accessToken);
  const options = { params: { path: { question_key: questionKey } } };
  const { data, error, response } = saved
    ? await client.PUT("/api/v1/question-bank/saved/{question_key}", options)
    : await client.DELETE("/api/v1/question-bank/saved/{question_key}", options);
  if (error || !data) throw apiRequestError(error, response.status);
  return data.saved;
}

/** Starts a practice session on the chosen questions (at most 10), in this order. */
export async function createBankPracticeSet(
  questionKeys: string[],
  accessToken?: string,
): Promise<PracticeSessionResponse> {
  fixtureGuard();
  const { data, error, response } = await createApiClient(accessToken).POST(
    "/api/v1/question-bank/practice-sets",
    {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { question_keys: questionKeys },
    },
  );
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}
