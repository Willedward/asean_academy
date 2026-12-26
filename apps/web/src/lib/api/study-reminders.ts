import { ApiRequestError, apiRequestError } from "./errors";

export type PushConfig = { enabled: boolean; public_key: string | null };
export type StudyReminder = {
  enabled: boolean;
  remind_at: string;
  timezone: string;
  push_available: boolean;
  devices: number;
  study_days: string | null;
};
type PushSubscriptionResult = { status: "saved" | "removed"; devices: number };

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/${path}`, {
      ...init,
      cache: "no-store",
      headers: { Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) },
    });
  } catch {
    throw new ApiRequestError("network", 0, "network_error");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw apiRequestError(body, response.status);
  return body as T;
}

export const getPushConfig = () => call<PushConfig>("push/config");
export const getStudyReminder = () => call<StudyReminder>("me/study-reminder");
export const saveStudyReminder = (enabled: boolean, remindAt: string) =>
  call<StudyReminder>("me/study-reminder", { method: "PUT", body: JSON.stringify({ enabled, remind_at: remindAt }) });
export const savePushSubscription = (subscription: PushSubscriptionJSON) =>
  call<PushSubscriptionResult>("me/push-subscriptions", {
    method: "POST",
    body: JSON.stringify({ endpoint: subscription.endpoint, keys: subscription.keys }),
  });
export const removePushSubscription = (endpoint: string) =>
  call<PushSubscriptionResult>("me/push-subscriptions/remove", { method: "POST", body: JSON.stringify({ endpoint }) });

/** The VAPID public key (base64url) as the bytes PushManager.subscribe wants. */
export function vapidKeyBytes(key: string): Uint8Array<ArrayBuffer> {
  const padded = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}
