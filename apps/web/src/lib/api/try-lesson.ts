import type { components } from "./schema";
import { ApiRequestError, apiRequestError } from "./errors";

export type TryLessonView = components["schemas"]["TryLessonView"];
export type TryLessonStart = components["schemas"]["TryLessonStartResponse"];
export type TryLessonQuestion = components["schemas"]["TryLessonQuestionState"];
export type TryLessonAnswer = components["schemas"]["TryLessonAnswerResponse"];
export type TryLessonResult = components["schemas"]["TryLessonResult"];
export type TryLessonClaim = components["schemas"]["TryLessonClaimResponse"];
export type TryLevel = "sec1" | "sec3";
export type TryLang = "en" | "id";

export const TRY_TOKEN_HEADER = "X-Try-Lesson-Token";
/** The browser keeps the visitor's token for a day, and the claim code until the account picks it up. */
export const TRY_STORAGE_KEY = "ns-try-lesson";
export const TRY_CLAIM_KEY = "ns-try-claim";

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(`/api/v1/${path}`, {
      ...rest,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { [TRY_TOKEN_HEADER]: token } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiRequestError("network", 0, "network_error");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw apiRequestError(body, response.status);
  return body as T;
}

export const startTryLesson = (level: TryLevel, lang: TryLang) =>
  call<TryLessonStart>("try-lesson/start", { method: "POST", body: JSON.stringify({ level, lang }) });

export const getTryLesson = (token: string) => call<TryLessonView>("try-lesson", { token });

export const answerTryLesson = (token: string, questionKey: string, answers: Record<string, string>) =>
  call<TryLessonAnswer>("try-lesson/answer", {
    method: "POST",
    token,
    body: JSON.stringify({ question_key: questionKey, answers }),
  });

export const finishTryLesson = (token: string, sectionsRead: string[]) =>
  call<TryLessonResult>("try-lesson/finish", {
    method: "POST",
    token,
    body: JSON.stringify({ sections_read: sectionsRead }),
  });

export const claimTryLesson = (code: string) =>
  call<TryLessonClaim>("try-lesson/claim", { method: "POST", body: JSON.stringify({ claim_code: code }) });

/** A claim code in a link: NS-ABCD-EFGH, from the 32 letters and digits the API uses. */
export function cleanClaimCode(raw: string | null | undefined): string | null {
  const code = (raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^NS(?=.{8}$)/, "");
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code) ? `NS-${code.slice(0, 4)}-${code.slice(4)}` : null;
}
