import type { components } from "./schema";
import { createApiClient } from "./client";
import { apiRequestError } from "./errors";

export type WordsToday = components["schemas"]["WordsTodayResponse"];
export type WordCard = components["schemas"]["WordCardResponse"];
export type WordQuestion = components["schemas"]["WordQuestionResponse"];
export type WordAnswer = components["schemas"]["WordAnswerResponse"];
export type WordPurpose = components["schemas"]["SubmitWordAnswerRequest"]["purpose"];

function fixtureGuard(): void {
  if (process.env.NEXT_PUBLIC_USE_API_FIXTURES === "true") {
    throw new Error("Words requires the local learning API.");
  }
}

/** Today's new words and reviews. Questions come without their answers. */
export async function getWordsToday(): Promise<WordsToday> {
  fixtureGuard();
  const { data, error, response } = await createApiClient().GET("/api/v1/english/words/today");
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}

/** Marks one answer on the server and moves the word on its review ladder. */
export async function submitWordAnswer(wordId: string, purpose: WordPurpose, answer: string): Promise<WordAnswer> {
  fixtureGuard();
  const { data, error, response } = await createApiClient().POST("/api/v1/english/words/answers", {
    body: { word_id: wordId, purpose, answer },
  });
  if (error || !data) throw apiRequestError(error, response.status);
  return data;
}
