import type { components } from "./schema";
import { ApiRequestError, apiRequestError, fetchOrOffline } from "./errors";

export type GatSession = components["schemas"]["GatSession"];
export type GatResult = components["schemas"]["GatResult"];
export type GatForms = components["schemas"]["GatForms"];
export type GatProgress = components["schemas"]["GatProgress"];
export type GatSaveReceipt = components["schemas"]["GatSaveReceipt"];

/* GAT for enrolled learners (the /api/v1/gat routes). */
export type GatAvailability = components["schemas"]["GatAvailability"];
export type GatHistory = components["schemas"]["GatHistory"];
export type GatSetSession = components["schemas"]["GatTestSession"];
export type GatSetResult = components["schemas"]["GatTestResult"];
export type GatPracticeSession = components["schemas"]["GatPracticeSession"];
export type GatPracticeAnswer =
  components["schemas"]["GatPracticeAnswerResponse"];

/** The synthetic test preview. */
export const gatRequest = <T>(
  path: string,
  method?: string,
  body?: unknown,
  key?: string,
) => send<T>("/api/v1/test/gat", path, method, body, key);

/** GAT for enrolled learners. */
export const gatLiveRequest = <T>(
  path: string,
  method?: string,
  body?: unknown,
  key?: string,
) => send<T>("/api/v1/gat", path, method, body, key);

async function send<T>(
  base: string,
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const response = await fetchOrOffline(`${base}/${path}`, {
    method,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Request-ID": crypto.randomUUID(),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiRequestError(
      "The service response was interrupted. Retry the same action.",
      response.status,
      "invalid_response",
    );
  }
  if (!response.ok) throw apiRequestError(data, response.status);
  return data as T;
}
