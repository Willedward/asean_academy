import { fetchOrOffline } from "@/lib/api/errors";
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
export type UpgradeOptions = components["schemas"]["UpgradeOptions"];
export type UpgradeOffer = components["schemas"]["UpgradeOffer"];
export type AmountHold = components["schemas"]["AmountHold"];
export type BankDetails = components["schemas"]["BankDetails"];

export type PlanChoice = { tier: PublicPlan["tier"]; kind: PublicPlan["kind"] };

/** ?plan=practice|practice_tutor&length=monthly|until_test, from the plans page. Anything else picks nothing.
 * Lives here, not in the client-only pay form, because the server page at /pay calls it. */
export function choiceFrom(plan?: string, length?: string): PlanChoice | undefined {
  if ((plan !== "practice" && plan !== "practice_tutor") || (length !== "monthly" && length !== "until_test")) return undefined;
  return { tier: plan, kind: length };
}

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

/** Indonesian numbers typed the local way (0812...) become +62812...; spaces, dashes and brackets go.
 * Returns null when the number still is not in the +<country><number> form the backend accepts. */
export function normalizeWhatsapp(value: string): string | null {
  let number = value.replace(/[\s\-()]/g, "");
  if (/^08[0-9]+$/.test(number)) number = `+62${number.slice(1)}`;
  return /^\+[1-9][0-9]{7,14}$/.test(number) ? number : null;
}

/** The form's name for each field the API can refuse. */
const FIELD_LABELS: Record<string, string> = {
  child_email: "Your child's email",
  child_email_confirm: "Your child's email (typed again)",
  parent_name: "Your name",
  parent_whatsapp: "Your WhatsApp number",
  parent_email: "Your email",
  birth_month: "Birth month",
  parent_agreement: "Parent agreement",
  agreed_privacy: "Privacy notice box",
  agreed_tutor: "AI tutor box",
  screenshot: "Screenshot",
};

type FieldError = { loc?: unknown[]; msg?: unknown };

/** One line per refused field, for example "Your WhatsApp number: Use a number like 081234567890...". */
function fieldLines(fields: FieldError[]): string[] {
  return fields.map((field) => {
    const keys = (field.loc ?? []).filter((part): part is string => typeof part === "string" && part !== "body");
    const label = [...keys].reverse().map((key) => FIELD_LABELS[key]).find(Boolean);
    const message = typeof field.msg === "string" ? field.msg.replace(/^Value error, /, "") : "";
    if (!label) return message;
    return message ? `${label}: ${message}` : label;
  }).filter((line, index, lines) => line && lines.indexOf(line) === index);
}

function messageFrom(body: unknown, status: number): PaymentApiError {
  const error = (body as { error?: { message?: string; code?: string; details?: unknown } } | null)?.error;
  // The API's validation errors list each refused field under details.fields (main.py, validation_exception).
  const details = error?.details as { fields?: unknown; errors?: unknown } | null | undefined;
  const fields = Array.isArray(details?.fields) ? details.fields : Array.isArray(details?.errors) ? details.errors : null;
  if (status === 422 && fields) {
    const lines = fieldLines(fields as FieldError[]);
    const intro = "Some answers need fixing. Check the form and try again.";
    return new PaymentApiError(lines.length ? `${intro} ${lines.join(" ")}` : intro, status, error?.code);
  }
  return new PaymentApiError(error?.message ?? "Something went wrong. Try again.", status, error?.code);
}

/** Calls the public payment endpoints, which need no sign-in. */
export async function paymentCall<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetchOrOffline(`/api/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw messageFrom(data, response.status);
  return data as T;
}

/** The last day with access: access ends at the start of `ends_at`. */
export function lastAccessDay(iso: string | null | undefined): string {
  if (!iso) return "";
  return formatDate(new Date(Date.parse(iso) - 1).toISOString());
}

type WhatsAppPayment = Pick<
  AdminPayment,
  "status" | "reference" | "plan_label" | "parent_name" | "child_email" | "access_ends_at" | "rejection_reason" | "onboarding_code"
>;

/** A short message for the parent, prefilled in WhatsApp from Admin › Payments. */
export function whatsappMessage(payment: WhatsAppPayment, origin: string): string {
  const hello = `Hello ${payment.parent_name}, this is NextScholar.`;
  if (payment.status === "approved") {
    const until = payment.access_ends_at ? ` Access lasts until ${lastAccessDay(payment.access_ends_at)}.` : "";
    const signIn = payment.onboarding_code
      ? `Your child opens this sign-up link and chooses "Continue with Google" with ${payment.child_email}: ${origin}/onboarding?code=${encodeURIComponent(payment.onboarding_code)}`
      : `Your child signs in at ${origin} with "Continue with Google" using ${payment.child_email}.`;
    return `${hello} Your payment ${payment.reference} (${payment.plan_label}) is approved.${until} ${signIn}`;
  }
  if (payment.status === "rejected") {
    return `${hello} We could not approve your payment ${payment.reference}. Reason: ${payment.rejection_reason ?? "see your status page"}. Please send a new screenshot from the private status link you saved when you paid.`;
  }
  if (payment.status === "awaiting_approval") {
    return `${hello} We received your payment ${payment.reference} (${payment.plan_label}). We will check it soon and let you know here.`;
  }
  return `${hello} About your payment ${payment.reference}: `;
}

/** A wa.me link that opens a chat with the parent with the message typed in. There is no API; it is only a link. */
export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
