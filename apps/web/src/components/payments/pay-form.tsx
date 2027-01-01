"use client";

import { type FormEvent, useEffect, useState } from "react";

import { turnstileFailedText, turnstileToken } from "@/lib/turnstile";
import { browserStorage, campaignTagsEnabled, readFirstTouch } from "@/lib/analytics/first-touch";
import { trackEvent } from "@/lib/analytics/umami";
import { B, Logo } from "@/living-islands/screens/signup/signup-parts";
import {
  type AmountHold,
  amountDigits,
  type BankDetails,
  formatDate,
  normalizeWhatsapp,
  type PlanChoice,
  paymentCall,
  type PaymentOptions,
  type PublicPlan,
  readImage,
  rupiah,
  type SubmissionResult,
} from "@/lib/api/payments";

import { QrisSvg, useQrisDrawing } from "./qris-code";

/** The first campaign link this family came from, if campaign tags are on. */
function firstTouch() {
  return campaignTagsEnabled() ? readFirstTouch(browserStorage(), Date.now()) : null;
}

/** Where the parent's private status link points. The token stays in the fragment, so no server logs it. */
export function statusLink(token: string): string {
  return `/pay/status#t=${encodeURIComponent(token)}`;
}

export function CopyButton({ text, label, copied: copiedLabel = "Copied" }: { text: string; label: string; copied?: string }) {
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
      {copied ? copiedLabel : label}
    </button>
  );
}

function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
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

export type Lang = "en" | "id";
export type Say = (en: string, id: string) => string;
export const sayer = (lang: Lang): Say => (en, id) => (lang === "id" ? id : en);

const HOLD_KEY = "ns-pay-hold:";

/** The unique amount for a plan (or an upgrade to it). The browser keeps the hold so a reload shows the same amount. */
export function useAmountHold(planId: string | null, upgradeToken?: string): { hold: AmountHold | null; error: string | null; retry: () => void } {
  const [state, setState] = useState<{ key: string; hold: AmountHold | null; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = planId ? `${HOLD_KEY}${upgradeToken ? "upgrade:" : ""}${planId}` : "";
  useEffect(() => {
    if (!planId) return;
    let gone = false;
    let saved: string | null = null;
    try { saved = window.sessionStorage.getItem(key); } catch { /* Private mode: no saved hold. */ }
    paymentCall<AmountHold>("payments/amount", { plan_id: planId, upgrade_token: upgradeToken ?? null, hold_token: saved }).then(
      (hold) => {
        if (gone) return;
        try { window.sessionStorage.setItem(key, hold.hold_token); } catch { /* Not kept; a reload gets a new amount. */ }
        setState({ key, hold, error: null });
      },
      (caught: unknown) => { if (!gone) setState({ key, hold: null, error: caught instanceof Error ? caught.message : String(caught) }); },
    );
    return () => { gone = true; };
  }, [key, planId, upgradeToken, attempt]);
  const retry = () => { setState(null); setAttempt((n) => n + 1); };
  return state?.key === key ? { hold: state.hold, error: state.error, retry } : { hold: null, error: null, retry };
}

/** The exact amount, code included, with its own Copy button. */
export function ExactAmount({ amount, say, testId, typed }: { amount: number; say: Say; testId: string; typed?: boolean }) {
  return (
    <div className={B.soft}>
      <p>{typed ? say("Type exactly this amount", "Ketik tepat sejumlah ini") : say("Transfer exactly this amount", "Transfer tepat sejumlah ini")}</p>
      <p className="text-[34px]! font-bold! leading-tight! tracking-[-0.01em]" data-testid={testId}>{rupiah(amount)}</p>
      <div className={B.row}><CopyButton copied={say("Copied", "Tersalin")} label={say("Copy amount", "Salin jumlah")} text={amountDigits(amount)} /></div>
      <p className="font-semibold" data-testid="exact-amount-note">
        {say("Please transfer this exact amount, including the last 3 digits, so we can match your payment",
          "Mohon transfer tepat sejumlah ini, termasuk 3 angka terakhir, agar pembayaran Anda mudah kami cocokkan")}
      </p>
    </div>
  );
}

/** The bank account staff set in Admin. Plain text: React escapes it. */
export function BankTransferDetails({ bank, say }: { bank: BankDetails; say: Say }) {
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-[15px] [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dt]:text-[#6b675e]" data-testid="bank-details">
      <dt>{say("Bank", "Bank")}</dt><dd className="font-semibold">{bank.bank_name}</dd>
      <dt>{say("Account number", "Nomor rekening")}</dt>
      <dd className="flex flex-wrap items-center gap-2">
        <span className="text-[20px] font-bold tracking-[0.02em]" data-testid="bank-account-number">{bank.account_number}</span>
        <CopyButton copied={say("Copied", "Tersalin")} label={say("Copy account number", "Salin nomor rekening")} text={bank.account_number} />
      </dd>
      <dt>{say("Account holder", "Atas nama")}</dt><dd className="font-semibold">{bank.account_holder}</dd>
      {bank.note ? <><dt>{say("Note", "Catatan")}</dt><dd>{bank.note}</dd></> : null}
    </dl>
  );
}

/** Step 2: how to pay, with the unique amount. QRIS or bank transfer, whichever staff switched on. */
export function PayInstructions({ options, amount, say, testId = "pay-amount" }: {
  options: PaymentOptions; amount: number; say: Say; testId?: string;
}) {
  // Off unless NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE is "true"; any problem falls back to the static image below.
  const qrisDrawing = useQrisDrawing(options.payment_method === "bank_transfer" ? null : options.qris_version, amount);
  if (options.payment_method === "bank_transfer" && options.bank) {
    return (
      <>
        <BankTransferDetails bank={options.bank} say={say} />
        <ExactAmount amount={amount} say={say} testId={testId} />
        <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
          <li>{say("Open your bank app and transfer to the account above.", "Buka aplikasi bank Anda dan transfer ke rekening di atas.")}</li>
          <li>{say("Type the exact amount above, then send.", "Ketik jumlah tepat di atas, lalu kirim.")}</li>
          <li>{say("Take a screenshot of the success screen and upload it below.", "Ambil tangkapan layar bukti transfer dan unggah di bawah.")}</li>
        </ol>
        <p className={B.fine}>{say("We check it and open the plan within 1–2 days.", "Kami memeriksanya dan membuka paket Anda dalam 1–2 hari.")}</p>
      </>
    );
  }
  return (
    <>
      {qrisDrawing ? (
        <QrisSvg drawing={qrisDrawing} label={say("NextScholar QRIS code with the amount already filled in", "Kode QRIS NextScholar dengan jumlah sudah terisi")} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not a static asset */}
          <img
            alt="NextScholar QRIS code"
            className="mx-auto block w-full max-w-[320px] rounded-[12px] border border-[#e4e1d8]"
            src={`/api/v1/payments/qris-image?v=${options.qris_version ?? ""}`}
          />
        </>
      )}
      <ExactAmount amount={amount} say={say} testId={testId} typed={!qrisDrawing} />
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
        <li>{say("Open your bank or e-wallet app and scan the code.", "Buka aplikasi bank atau e-wallet Anda dan pindai kodenya.")}</li>
        {qrisDrawing
          ? <li>{say("Check that your app shows the amount above, then pay. If it asks for an amount, type the amount above.", "Pastikan aplikasi Anda menampilkan jumlah di atas, lalu bayar. Jika diminta jumlah, ketik jumlah di atas.")}</li>
          : <li>{say("Type the amount above, then pay.", "Ketik jumlah di atas, lalu bayar.")}</li>}
        <li>{say("Take a screenshot of the success screen. It should show the time and the transaction number.", "Ambil tangkapan layar bukti pembayaran. Harus terlihat waktu dan nomor transaksinya.")}</li>
      </ol>
      <p className={B.fine}>{say("We check it and open the plan within 1–2 days.", "Kami memeriksanya dan membuka paket Anda dalam 1–2 hari.")}</p>
    </>
  );
}

/** The public payment page: pick a plan, pay the QRIS code, send the details and the screenshot. No sign-in. */
export function PayForm({ onSubmitted, choice, lang: initialLang = "en" }: {
  onSubmitted?: (result: SubmissionResult) => void; choice?: PlanChoice; lang?: Lang;
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const say = sayer(lang);
  const wantTier = choice?.tier;
  const wantKind = choice?.kind;
  const [options, setOptions] = useState<PaymentOptions | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [overseas, setOverseas] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [optionsTry, setOptionsTry] = useState(0);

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
  }, [wantTier, wantKind, optionsTry]);

  const plan = options?.plans.find((item) => item.plan_id === planId) ?? null;
  const { hold, error: holdError, retry: retryHold } = useAmountHold(options?.payments_open && plan ? plan.plan_id : null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!plan) return setError("Choose a plan first.");
    const form = new FormData(event.currentTarget);
    const childEmail = String(form.get("child_email") ?? "").trim();
    if (childEmail.toLowerCase() !== String(form.get("child_email_confirm") ?? "").trim().toLowerCase()) {
      return setError("The two email addresses do not match.");
    }
    if (!String(form.get("parent_name") ?? "").trim()) return setError("Type your name.");
    const whatsapp = normalizeWhatsapp(String(form.get("parent_whatsapp") ?? ""));
    if (!whatsapp) {
      return setError(say(
        "Check your WhatsApp number. Type it like 081234567890 or +6281234567890.",
        "Periksa nomor WhatsApp Anda. Tulis seperti 081234567890 atau +6281234567890.",
      ));
    }
    if (!hold) return setError("Wait for the amount to pay to show, then try again.");
    if (!file?.size) return setError("Add the screenshot of your payment.");
    setBusy(true);
    setError(null);
    try {
      const screenshot = await readImage(file);
      if (typeof screenshot === "string") throw new Error(screenshot);
      let botCheck: string | null = null;
      try {
        botCheck = await turnstileToken(lang);
      } catch {
        throw new Error(turnstileFailedText(lang));
      }
      const result = await paymentCall<SubmissionResult>("payments", {
        plan_id: plan.plan_id,
        child_email: childEmail,
        child_email_confirm: String(form.get("child_email_confirm") ?? ""),
        parent_name: String(form.get("parent_name") ?? ""),
        parent_whatsapp: whatsapp,
        parent_email: String(form.get("parent_email") ?? "").trim() || null,
        parent_agreement: { birth_month: String(form.get("birth_month") ?? ""), agreed_on: today() },
        agreed_privacy: form.get("agreed_privacy") === "on",
        agreed_tutor: form.get("agreed_tutor") === "on",
        payment_method: options?.overseas_details && overseas ? "overseas_transfer" : (options?.payment_method ?? "qris"),
        amount_hold_token: hold.hold_token,
        screenshot,
        website: String(form.get("website") ?? ""),
        ...(botCheck ? { turnstile_token: botCheck } : {}),
      });
      // Parent stats only: the plan and payment method, never the names, emails or screenshot.
      trackEvent(
        "payment_started",
        { plan: plan.kind, method: options?.overseas_details && overseas ? "overseas_transfer" : (options?.payment_method ?? "qris") },
        firstTouch(),
      );
      if (onSubmitted) onSubmitted(result);
      else window.location.assign(statusLink(result.status_token));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setBusy(false);
    }
  }

  return (
    <main className={B.main} lang={lang}>
      <div className="flex items-center gap-2">
        <Logo />
        <span className="ml-auto inline-flex gap-1" role="group" aria-label={say("Language", "Bahasa")}>
          <button aria-pressed={lang === "en"} className={B.btnG} onClick={() => setLang("en")} type="button">EN</button>
          <button aria-pressed={lang === "id"} className={B.btnG} onClick={() => setLang("id")} type="button">ID</button>
        </span>
      </div>
      <h1 className={B.h1}>Subscribe to NextScholar</h1>
      {error && <p className={B.err} role="alert">{error}</p>}
      {!options && error && (
        <button className={B.btnG} onClick={() => { setError(null); setOptionsTry((n) => n + 1); }} type="button">
          {say("Try again", "Coba lagi")}
        </button>
      )}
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
            <section className={B.card} aria-labelledby="pay-how">
              <h2 className={B.h2} id="pay-how">
                {options.payment_method === "bank_transfer"
                  ? say("2. Pay by bank transfer", "2. Bayar dengan transfer bank")
                  : say("2. Pay with QRIS", "2. Bayar dengan QRIS")}
              </h2>
              {holdError && <p className={B.err} role="alert">{holdError}</p>}
              {holdError && <button className={B.btnG} onClick={retryHold} type="button">{say("Try again", "Coba lagi")}</button>}
              {!hold && !holdError && <p role="status">{say("Getting your amount…", "Menyiapkan jumlah pembayaran…")}</p>}
              {hold && <PayInstructions amount={hold.amount_idr} options={options} say={say} />}
              {hold && options.overseas_details ? (
                <OverseasDetails details={options.overseas_details} method={overseas ? "overseas_transfer" : "qris"}
                  onMethod={(next) => setOverseas(next === "overseas_transfer")} price={hold.amount_idr} />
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
                  <input autoComplete="tel" className={B.input} inputMode="tel" maxLength={24} name="parent_whatsapp" placeholder="081234567890" required />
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
                  {/* Only plans with the AI tutor ask about it (William, 3 Dec: the tutor needs no other parent consent). */}
                  {plan?.tier === "practice_tutor" && (
                    <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
                      <input className="mt-1 size-5 flex-none" name="agreed_tutor" required type="checkbox" />
                      <span>I understand that the beta includes an AI tutor, that it can make mistakes, and that my child&apos;s messages to it are sent to Google (Gemini).</span>
                    </label>
                  )}
                  <p className={B.fine}>Students must be at least 12.</p>
                </fieldset>
                <label className={B.fld}>Screenshot or receipt of your payment (JPEG, PNG or WebP, up to 2 MB)
                  <input accept="image/jpeg,image/png,image/webp" className={B.input} name="screenshot" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required type="file" />
                </label>
                {/* People never see this; forms that fill it in are ignored. */}
                <input aria-hidden="true" autoComplete="off" className="hidden" name="website" tabIndex={-1} />
                <button className={B.btnWide} disabled={busy || !hold} type="submit">{busy ? "Sending…" : "I've paid"}</button>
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
        <span>I paid with these details instead. I&apos;ll upload the transfer receipt below.</span>
      </label>
    </details>
  );
}
