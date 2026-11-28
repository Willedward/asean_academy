import type { components } from "./schema";
import { ApiRequestError, apiRequestError } from "./errors";

export type GatSession = components["schemas"]["GatSession"];
export type GatResult = components["schemas"]["GatResult"];
export type GatForms = components["schemas"]["GatForms"];
export type GatProgress = components["schemas"]["GatProgress"];
export type GatSaveReceipt = components["schemas"]["GatSaveReceipt"];

export async function gatRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const response = await fetch(`/api/v1/test/gat/${path}`, {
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
