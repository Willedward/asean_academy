"use client";

import { type FormEvent, useEffect, useState } from "react";

import { B, Logo } from "@/living-islands/screens/signup/signup-parts";
import {
  amountDigits,
  formatDate,
  paymentCall,
  type PaymentOptions,
  type PublicPlan,
  readImage,
  rupiah,
  type SubmissionResult,
} from "@/lib/api/payments";

/** Where the parent's private status link points. The token stays in the fragment, so no server logs it. */
export function statusLink(token: string): string {
  return `/pay/status#t=${encodeURIComponent(token)}`;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className={B.btnG}
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        });
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export type PlanChoice = { tier: PublicPlan["tier"]; kind: PublicPlan["kind"] };

/** ?plan=practice|practice_tutor&length=monthly|until_test, from the plans page. Anything else picks nothing. */
export function choiceFrom(plan?: string, length?: string): PlanChoice | undefined {
  if ((plan !== "practice" && plan !== "practice_tutor") || (length !== "monthly" && length !== "until_test")) return undefined;
  return { tier: plan, kind: length };
}

const TIER_NAME: Record<PublicPlan["tier"], string> = { practice: "Practice", practice_tutor: "Practice + AI Tutor" };

/** The plan the plans page sent the parent here for, if it is on sale: the cheapest match. */
export function pickPlan(plans: PublicPlan[], choice?: PlanChoice): string | null {
  if (plans.length === 1) return plans[0]?.plan_id ?? null;
  if (!choice) return null;
  const match = plans.filter((plan) => plan.tier === choice.tier && plan.kind === choice.kind)
    .sort((a, b) => a.price_idr - b.price_idr)[0];
  return match?.plan_id ?? null;
}

/** The public payment page: pick a plan, pay the QRIS code, send the details and the screenshot. No sign-in. */
export function PayForm({ onSubmitted, choice }: { onSubmitted?: (result: SubmissionResult) => void; choice?: PlanChoice }) {
  const wantTier = choice?.tier;
  const wantKind = choice?.kind;
  const [options, setOptions] = useState<PaymentOptions | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"qris" | "overseas_transfer">("qris");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    let gone = false;
    paymentCall<PaymentOptions>("payments/options").then(
      (result) => {
        if (gone) return;
        setOptions(result);
        setPlanId(pickPlan(result.plans, wantTier && wantKind ? { tier: wantTier, kind: wantKind } : undefined));
      },
      (caught: unknown) => { if (!gone) setError(caught instanceof Error ? caught.message : String(caught)); },
    );
    return () => { gone = true; };
  }, [wantTier, wantKind]);

  const plan = options?.plans.find((item) => item.plan_id === planId) ?? null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan) return setError("Choose a plan first.");
    const form = new FormData(event.currentTarget);
    const childEmail = String(form.get("child_email") ?? "").trim();
    if (childEmail.toLowerCase() !== String(form.get("child_email_confirm") ?? "").trim().toLowerCase()) {
      return setError("The two email addresses do not match.");
    }
    if (!file?.size) return setError("Add the screenshot of your payment.");
    setBusy(true);
    setError(null);
    try {
      const screenshot = await readImage(file);
      if (typeof screenshot === "string") throw new Error(screenshot);
      const result = await paymentCall<SubmissionResult>("payments", {
        plan_id: plan.plan_id,
        child_email: childEmail,
        child_email_confirm: String(form.get("child_email_confirm") ?? ""),
        parent_name: String(form.get("parent_name") ?? ""),
        parent_whatsapp: String(form.get("parent_whatsapp") ?? ""),
        parent_email: String(form.get("parent_email") ?? "").trim() || null,
        parent_agreement: { birth_month: String(form.get("birth_month") ?? ""), agreed_on: today() },
        agreed_privacy: form.get("agreed_privacy") === "on",
        agreed_tutor: form.get("agreed_tutor") === "on",
        payment_method: options?.overseas_details ? method : "qris",
        screenshot,
        website: String(form.get("website") ?? ""),
      });
      if (onSubmitted) onSubmitted(result);
      else window.location.assign(statusLink(result.status_token));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setBusy(false);
    }
  }

  return (
    <main className={B.main}>
      <Logo />
      <h1 className={B.h1}>Subscribe to NextScholar</h1>
      {error && <p className={B.err} role="alert">{error}</p>}
      {!options && !error && <p role="status">Loading…</p>}
      {options && !options.payments_open && (
        <section className={B.card}>
          <h2 className={B.h2}>Payments aren&apos;t open yet</h2>
          <p>We will tell you when you can subscribe. Questions: nextscholar1@gmail.com</p>
        </section>
      )}
      {options?.payments_open && (
        <>
          <section className={B.card} aria-labelledby="pay-plan">
            <h2 className={B.h2} id="pay-plan">1. Choose a plan</h2>
            <div className="flex flex-col gap-2" role="radiogroup" aria-labelledby="pay-plan">
              {options.plans.map((item) => (
                <button
                  aria-checked={item.plan_id === planId}
                  className={B.pick}
                  key={item.plan_id}
                  onClick={() => setPlanId(item.plan_id)}
                  role="radio"
                  type="button"
                >
                  <b>{item.label} · {rupiah(item.price_idr)}</b>
                  <small>{TIER_NAME[item.tier]}</small>
                  <small>
                    {item.kind === "monthly"
                      ? "One month of access from the day we approve your payment."
                      : `Access until the test on ${formatDate(item.test_date)}.`}
                  </small>
                </button>
              ))}
            </div>
            <p className={B.fine}>
              Already paying for Practice? Open the status link from your first payment to upgrade: you pay only the
              difference, and your plan keeps the same end date. <a className={B.link} href="/plans">Compare the plans</a>
            </p>
          </section>

          {plan && (
            <section className={B.card} aria-labelledby="pay-qris">
              <h2 className={B.h2} id="pay-qris">2. Pay with QRIS</h2>
              {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not a static asset */}
              <img
                alt="NextScholar QRIS code"
                className="mx-auto block w-full max-w-[320px] rounded-[12px] border border-[#e4e1d8]"
                src={`/api/v1/payments/qris-image?v=${options.qris_version ?? ""}`}
              />
              <div className={B.soft}>
                <p>Type exactly this amount</p>
                <p className="text-[34px]! font-bold! leading-tight! tracking-[-0.01em]" data-testid="pay-amount">
                  {rupiah(plan.price_idr)}
                </p>
                <div className={B.row}><CopyButton label="Copy amount" text={amountDigits(plan.price_idr)} /></div>
              </div>
              <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
                <li>Open your bank or e-wallet app and scan the code.</li>
                <li>Type the amount above, then pay.</li>
                <li>Take a screenshot of the success screen. It should show the time and the transaction number.</li>
              </ol>
              {options.overseas_details ? (
                <OverseasDetails details={options.overseas_details} method={method} onMethod={setMethod} price={plan.price_idr} />
              ) : null}
            </section>
          )}

          {plan && (
            <section className={B.card} aria-labelledby="pay-details">
              <h2 className={B.h2} id="pay-details">3. Tell us who it&apos;s for</h2>
              <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
                <label className={B.fld}>Your child&apos;s email (the Google account they will sign in with)
                  <input autoCapitalize="none" autoComplete="off" className={B.input} inputMode="email" maxLength={320} name="child_email" required type="email" />
                </label>
                <label className={B.fld}>Type your child&apos;s email again
                  <input autoCapitalize="none" autoComplete="off" className={B.input} inputMode="email" maxLength={320} name="child_email_confirm" required type="email" />
                </label>
                <label className={B.fld}>Your name
                  <input autoComplete="name" className={B.input} maxLength={80} name="parent_name" required />
                </label>
                <label className={B.fld}>Your WhatsApp number
                  <input autoComplete="tel" className={B.input} inputMode="tel" maxLength={24} name="parent_whatsapp" placeholder="+6281234567890" required />
                </label>
                <label className={B.fld}>Your email (optional, so we can email you when we check the payment)
                  <input autoCapitalize="none" autoComplete="email" className={B.input} inputMode="email" maxLength={320} name="parent_email" type="email" />
                </label>
                <fieldset className="m-0 flex flex-col gap-3 rounded-[16px] border border-[#e4e1d8] p-4">
                  <legend className="px-1 text-[15px] font-bold">Parent agreement</legend>
                  <label className={B.fld}>I am the parent or legal guardian of this child, who was born in
                    <input className={B.input} name="birth_month" pattern="20[0-9]{2}-(0[1-9]|1[0-2])" placeholder="2012-05" required type="month" />
                  </label>
                  <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
                    <input className="mt-1 size-5 flex-none" name="agreed_privacy" required type="checkbox" />
                    <span>I have read the privacy notice, and I agree that my child may use the NextScholar beta and that NextScholar may use their data as described.</span>
                  </label>
                  <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
                    <input className="mt-1 size-5 flex-none" name="agreed_tutor" required type="checkbox" />
                    <span>I understand that the beta includes an AI tutor, that it can make mistakes, and that my child&apos;s messages to it are sent to Google (Gemini).</span>
                  </label>
                  <p className={B.fine}>Students must be at least 12.</p>
                </fieldset>
                <label className={B.fld}>Screenshot or receipt of your payment (JPEG, PNG or WebP, up to 2 MB)
                  <input accept="image/jpeg,image/png,image/webp" className={B.input} name="screenshot" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required type="file" />
                </label>
                {/* People never see this; forms that fill it in are ignored. */}
                <input aria-hidden="true" autoComplete="off" className="hidden" name="website" tabIndex={-1} />
                <button className={B.btnWide} disabled={busy} type="submit">{busy ? "Sending…" : "I've paid"}</button>
                <p className={B.fine}>Only the NextScholar team sees your screenshot. We delete it 90 days after we check it.</p>
              </form>
            </section>
          )}
        </>
      )}
      <p className={B.fine}>Questions or problems: nextscholar1@gmail.com</p>
    </main>
  );
}

/** For parents abroad. The details are staff-written plain text: React escapes them, and line breaks are kept. */
export function OverseasDetails({ details, method, onMethod, price }: {
  details: string;
  method: "qris" | "overseas_transfer";
  onMethod: (method: "qris" | "overseas_transfer") => void;
  price: number;
}) {
  return (
    <details className={B.soft} data-testid="overseas">
      <summary className="cursor-pointer text-[15px] font-semibold">Paying from outside Indonesia?</summary>
      <p>Many Thai and other bank apps can scan QRIS directly. Try that first.</p>
      <p>Otherwise, pay with these details:</p>
      <p className="whitespace-pre-line rounded-[12px] bg-white p-3 font-semibold [overflow-wrap:anywhere]" data-testid="overseas-details">{details}</p>
      <p>Prices are in Indonesian rupiah (IDR). Send {rupiah(price)}; your bank app or Wise converts it from your currency.</p>
      <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
        <input checked={method === "overseas_transfer"} className="mt-1 size-5 flex-none" name="overseas" type="checkbox"
          onChange={(event) => onMethod(event.target.checked ? "overseas_transfer" : "qris")} />
        <span>I paid with these details instead of QRIS. I&apos;ll upload the transfer receipt below.</span>
      </label>
    </details>
  );
}
