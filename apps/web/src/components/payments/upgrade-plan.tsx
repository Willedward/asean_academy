"use client";

import { type FormEvent, useEffect, useState } from "react";

import { turnstileFailedText, turnstileToken } from "@/lib/turnstile";
import { B } from "@/living-islands/screens/signup/signup-parts";
import {
  formatDate,
  lastAccessDay,
  paymentCall,
  type PaymentOptions,
  readImage,
  rupiah,
  type SubmissionResult,
  type UpgradeOptions,
} from "@/lib/api/payments";

import { PayInstructions, sayer, statusLink, useAmountHold } from "./pay-form";

export const TIER_NAME = { practice: "Practice", practice_tutor: "Practice + AI Tutor" } as const;

/**
 * Upgrading an approved plan from the parent's private status page. The status link is what proves the
 * parent paid for this plan, so nobody can look up another child's plan by typing an email.
 * The server works out the difference; the parent pays only that and keeps the same end date.
 */
export function UpgradePlan({ token, onSubmitted }: { token: string; onSubmitted?: (result: SubmissionResult) => void }) {
  const [upgrade, setUpgrade] = useState<UpgradeOptions | null>(null);
  const [options, setOptions] = useState<PaymentOptions | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    let gone = false;
    Promise.all([
      paymentCall<UpgradeOptions>("payments/upgrade-options", { token }),
      paymentCall<PaymentOptions>("payments/options"),
    ]).then(
      ([next, options]) => {
        if (gone) return;
        setUpgrade(next);
        setOptions(options.payments_open ? options : null);
      },
      () => { /* The confirmation above still shows; upgrades just don't appear. */ },
    );
    return () => { gone = true; };
  }, [token]);

  const { hold, error: holdError } = useAmountHold(options && planId ? planId : null, token);

  if (!upgrade) return null;
  if (upgrade.pending_reference) {
    return (
      <section className={B.card} role="status">
        <h2 className={B.h2}>Your upgrade is being checked</h2>
        <p>We received the upgrade payment {upgrade.pending_reference} and will open it within 1–2 days.</p>
      </section>
    );
  }
  if (!upgrade.offers.length || options === null) return null;
  const offer = upgrade.offers.find((item) => item.plan_id === planId) ?? null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!offer) return setError("Choose the plan to move to.");
    const form = new FormData(event.currentTarget);
    if (!hold) return setError("Wait for the amount to pay to show, then try again.");
    if (!file?.size) return setError("Add the screenshot of your payment.");
    setBusy(true);
    setError(null);
    try {
      const screenshot = await readImage(file);
      if (typeof screenshot === "string") throw new Error(screenshot);
      let botCheck: string | null = null;
      try {
        botCheck = await turnstileToken("en");
      } catch {
        throw new Error(turnstileFailedText("en"));
      }
      const result = await paymentCall<SubmissionResult>("payments/upgrade", {
        token,
        plan_id: offer.plan_id,
        agreed_tutor: form.get("agreed_tutor") === "on",
        payment_method: options?.payment_method ?? "qris",
        amount_hold_token: hold.hold_token,
        screenshot,
        website: String(form.get("website") ?? ""),
        ...(botCheck ? { turnstile_token: botCheck } : {}),
      });
      if (onSubmitted) onSubmitted(result);
      else window.location.assign(statusLink(result.status_token));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setBusy(false);
    }
  }

  return (
    <section className={B.card} aria-labelledby="pay-upgrade">
      <h2 className={B.h2} id="pay-upgrade">Upgrade your plan</h2>
      <p>
        You pay only the difference for the time left. {upgrade.access_ends_at ? <>Your access still ends after {lastAccessDay(upgrade.access_ends_at)}, unless you move to the plan until the test.</> : null}
      </p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-labelledby="pay-upgrade">
        {upgrade.offers.map((item) => (
          <button aria-checked={item.plan_id === planId} className={B.pick} key={item.plan_id} onClick={() => setPlanId(item.plan_id)} role="radio" type="button">
            <b>{TIER_NAME[item.tier]}, {item.kind === "monthly" ? "this month" : "until the test"} · pay {rupiah(item.amount_idr)}</b>
            <small>
              {item.months_left ? `${rupiah(226_000)} for each of the ${item.months_left} months left. ` : ""}
              Access until {formatDate(new Date(Date.parse(item.access_ends_at) - 1).toISOString())}.
            </small>
          </button>
        ))}
      </div>
      {offer && (
        <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
          {holdError && <p className={B.err} role="alert">{holdError}</p>}
          {!hold && !holdError && <p role="status">Getting your amount…</p>}
          {hold && <PayInstructions amount={hold.amount_idr} options={options} say={sayer("en")} testId="upgrade-amount" />}
          {offer.tier === "practice_tutor" && (
            <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
              <input className="mt-1 size-5 flex-none" name="agreed_tutor" required type="checkbox" />
              <span>I understand that the AI tutor can make mistakes, and that my child&apos;s messages to it are sent to Google (Gemini).</span>
            </label>
          )}
          <label className={B.fld}>Screenshot or receipt of your payment (JPEG, PNG or WebP, up to 2 MB)
            <input accept="image/jpeg,image/png,image/webp" className={B.input} name="screenshot" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required type="file" />
          </label>
          <input aria-hidden="true" autoComplete="off" className="hidden" name="website" tabIndex={-1} />
          {error && <p className={B.err} role="alert">{error}</p>}
          <button className={B.btnWide} disabled={busy || !hold} type="submit">{busy ? "Sending…" : "I've paid the difference"}</button>
          <p className={B.fine}>Payments can&apos;t be refunded. We check it and open the new plan within 1–2 days.</p>
        </form>
      )}
    </section>
  );
}
