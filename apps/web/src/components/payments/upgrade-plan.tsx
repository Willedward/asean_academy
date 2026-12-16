"use client";

import { type FormEvent, useEffect, useState } from "react";

import { B } from "@/living-islands/screens/signup/signup-parts";
import {
  amountDigits,
  formatDate,
  lastAccessDay,
  paymentCall,
  type PaymentOptions,
  readImage,
  rupiah,
  type SubmissionResult,
  type UpgradeOptions,
} from "@/lib/api/payments";

import { CopyButton, statusLink } from "./pay-form";

export const TIER_NAME = { practice: "Practice", practice_tutor: "Practice + AI Tutor" } as const;

/**
 * Upgrading an approved plan from the parent's private status page. The status link is what proves the
 * parent paid for this plan, so nobody can look up another child's plan by typing an email.
 * The server works out the difference; the parent pays only that and keeps the same end date.
 */
export function UpgradePlan({ token, onSubmitted }: { token: string; onSubmitted?: (result: SubmissionResult) => void }) {
  const [upgrade, setUpgrade] = useState<UpgradeOptions | null>(null);
  const [qrisVersion, setQrisVersion] = useState<string | null>(null);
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
        setQrisVersion(options.payments_open ? (options.qris_version ?? "") : null);
      },
      () => { /* The confirmation above still shows; upgrades just don't appear. */ },
    );
    return () => { gone = true; };
  }, [token]);

  if (!upgrade) return null;
  if (upgrade.pending_reference) {
    return (
      <section className={B.card} role="status">
        <h2 className={B.h2}>Your upgrade is being checked</h2>
        <p>We received the upgrade payment {upgrade.pending_reference} and will open it within 1–2 days.</p>
      </section>
    );
  }
  if (!upgrade.offers.length || qrisVersion === null) return null;
  const offer = upgrade.offers.find((item) => item.plan_id === planId) ?? null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!offer) return setError("Choose the plan to move to.");
    const form = new FormData(event.currentTarget);
    if (!file?.size) return setError("Add the screenshot of your payment.");
    setBusy(true);
    setError(null);
    try {
      const screenshot = await readImage(file);
      if (typeof screenshot === "string") throw new Error(screenshot);
      const result = await paymentCall<SubmissionResult>("payments/upgrade", {
        token,
        plan_id: offer.plan_id,
        agreed_tutor: form.get("agreed_tutor") === "on",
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
              {item.months_left ? `${rupiah(225_000)} for each of the ${item.months_left} months left. ` : ""}
              Access until {formatDate(new Date(Date.parse(item.access_ends_at) - 1).toISOString())}.
            </small>
          </button>
        ))}
      </div>
      {offer && (
        <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API, not a static asset */}
          <img alt="NextScholar QRIS code" className="mx-auto block w-full max-w-[320px] rounded-[12px] border border-[#e4e1d8]" src={`/api/v1/payments/qris-image?v=${qrisVersion}`} />
          <div className={B.soft}>
            <p>Type exactly this amount</p>
            <p className="text-[34px]! font-bold! leading-tight! tracking-[-0.01em]" data-testid="upgrade-amount">{rupiah(offer.amount_idr)}</p>
            <div className={B.row}><CopyButton label="Copy amount" text={amountDigits(offer.amount_idr)} /></div>
          </div>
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
          <button className={B.btnWide} disabled={busy} type="submit">{busy ? "Sending…" : "I've paid the difference"}</button>
          <p className={B.fine}>Payments can&apos;t be refunded. We check it and open the new plan within 1–2 days.</p>
        </form>
      )}
    </section>
  );
}
