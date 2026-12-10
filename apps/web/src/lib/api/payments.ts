import type { components } from "@/lib/api/schema";

export type PaymentOptions = components["schemas"]["PaymentOptions"];
export type PublicPlan = components["schemas"]["PublicPlan"];
export type PaymentStatusView = components["schemas"]["PaymentStatusView"];
export type PaymentSubmission = components["schemas"]["PaymentSubmission"];
export type SubmissionResult = components["schemas"]["SubmissionResult"];
export type ImageUpload = components["schemas"]["ImageUpload"];
export type AdminPayment = components["schemas"]["AdminPayment"];
export type AdminPaymentList = components["schemas"]["AdminPaymentList"];
export type AdminPlan = components["schemas"]["AdminPlan"];
export type PaymentSettingsView = components["schemas"]["PaymentSettingsView"];

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** "Rp 299.000", the way Indonesian banking apps show it. */
export function rupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount)}`;
}

/** The digits a parent types into the bank app for a static QRIS: no dots, no "Rp". */
export function amountDigits(amount: number): string {
  return String(Math.round(amount));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const value = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(value);
}

/** Checks a picked file and reads it for the JSON upload. Returns an error message instead when it is not allowed. */
export async function readImage(file: File): Promise<ImageUpload | string> {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "Choose a JPEG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "The image must be 2 MB or smaller.";
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return { media_type: file.type as ImageUpload["media_type"], data_base64: btoa(binary) };
}

export class PaymentApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

function messageFrom(body: unknown, status: number): PaymentApiError {
  const error = (body as { error?: { message?: string; code?: string; details?: unknown } } | null)?.error;
  if (status === 422 && Array.isArray((error?.details as { errors?: unknown[] } | undefined)?.errors)) {
    return new PaymentApiError("Some answers need fixing. Check the form and try again.", status, error?.code);
  }
  return new PaymentApiError(error?.message ?? "Something went wrong. Try again.", status, error?.code);
}

/** Calls the public payment endpoints, which need no sign-in. */
export async function paymentCall<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw messageFrom(data, response.status);
  return data as T;
}
