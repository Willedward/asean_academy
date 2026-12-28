"use client";

import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { B, Logo } from "@/living-islands/screens/signup/signup-parts";
import { formatDate, paymentCall, type PaymentStatusView, readImage, rupiah } from "@/lib/api/payments";

import { CopyButton, statusLink } from "./pay-form";
import { UpgradePlan } from "./upgrade-plan";

const RENEWAL_DAYS = 7;

function tokenFromHash(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("t");
}

export function isRenewalDue(view: PaymentStatusView, now: number): boolean {
  return view.status === "approved" && !!view.access_ends_at
    && new Date(view.access_ends_at).getTime() - now <= RENEWAL_DAYS * 86_400_000;
}

/* The token can change in the same tab (a second status link pasted in), so listen for hash changes. */
const onHashChange = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/** What the parent paid for, shown in every state so they always have the reference to quote. */
function PaymentSummary({ view }: { view: PaymentStatusView }) {
  return (
    <dl className={B.dl} data-testid="payment-summary">
      <dt>Reference</dt><dd>{view.reference}</dd>
      <dt>Plan</dt><dd>{view.plan_label}</dd>
      <dt>Amount paid</dt><dd>{rupiah(view.amount_idr)}</dd>
      <dt>For</dt><dd>{view.child_email}</dd>
    </dl>
  );
}

/** The parent's private status page. The token comes from the link's fragment. */
export function PayStatus({ initialToken }: { initialToken?: string }) {
  const hashToken = useSyncExternalStore(onHashChange, () => tokenFromHash(window.location.hash), () => undefined);
  const token = initialToken ?? hashToken;
  const [view, setView] = useState<PaymentStatusView | null>(null);
  const [renewalDue, setRenewalDue] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A double tap fires submit twice before the disabled button re-renders; this stops the second upload.
  const sending = useRef(false);

  function show(next: PaymentStatusView) {
    setView(next);
    setRenewalDue(isRenewalDue(next, Date.now()));
  }

  useEffect(() => {
    if (!token) return;
    let gone = false;
    paymentCall<PaymentStatusView>("payments/status", { token }).then(
      (next) => { if (!gone) show(next); },
      (caught: unknown) => { if (!gone) setError(caught instanceof Error ? caught.message : String(caught)); },
    );
    return () => { gone = true; };
  }, [token]);

  async function reupload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("screenshot");
    if (!token || !(file instanceof File) || !file.size) return setError("Add the new screenshot.");
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    try {
      const screenshot = await readImage(file);
      if (typeof screenshot === "string") throw new Error(screenshot);
      show(await paymentCall<PaymentStatusView>("payments/status/screenshot", { token, screenshot }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className={B.main}>
      <Logo />
      <h1 className={B.h1}>Your payment</h1>
      {error && <p className={B.err} role="alert">{error}</p>}
      {token === null && !error && <p className={B.err} role="alert">This status link is incomplete. Open the full link you saved.</p>}
      {token && !view && !error && <p role="status">Loading…</p>}

      {view && token && (
        <>
          <section className={B.soft} aria-label="Save this link">
            <p>Save this page&apos;s link. It is the only way to check your payment, and only you have it.</p>
            <div className={B.row}><CopyButton label="Copy my status link" text={new URL(statusLink(token), window.location.origin).toString()} /></div>
          </section>

          {view.status === "awaiting_approval" && (
            <section className={B.card} role="status">
              <h2 className={B.h2}>We&apos;re checking your payment</h2>
              <p>We match your screenshot with our bank account by hand and open the plan within 1–2 days. Come back to this page to see the result.</p>
              <PaymentSummary view={view} />
            </section>
          )}

          {view.status === "rejected" && (
            <section className={B.card}>
              <h2 className={B.h2}>We couldn&apos;t confirm your payment</h2>
              <p className={B.err}>{view.rejection_reason}</p>
              <PaymentSummary view={view} />
              <form className="flex flex-col gap-3" onSubmit={(event) => void reupload(event)}>
                <label className={B.fld}>Send a new screenshot (JPEG, PNG or WebP, up to 2 MB)
                  <input accept="image/jpeg,image/png,image/webp" className={B.input} name="screenshot" required type="file" />
                </label>
                <button className={B.btnWide} disabled={busy} type="submit">{busy ? "Sending…" : "Send new screenshot"}</button>
              </form>
            </section>
          )}

          {view.status === "approved" && (
            <section className={B.card} aria-labelledby="confirmation">
              <h2 className={B.h2} id="confirmation">Payment confirmation</h2>
              <dl className={B.dl}>
                <dt>Reference</dt><dd>{view.reference}</dd>
                <dt>Confirmed on</dt><dd>{formatDate(view.decided_at)}</dd>
                <dt>Plan</dt><dd>{view.plan_label}</dd>
                <dt>Amount paid</dt><dd>{rupiah(view.amount_idr)}</dd>
                <dt>Paid by</dt><dd>{view.parent_name}</dd>
                <dt>For</dt><dd>{view.child_email}</dd>
                {view.access_ends_at && (<><dt>Access</dt><dd>{formatDate(view.access_starts_at)} to {formatDate(view.access_ends_at)}</dd></>)}
              </dl>
              {renewalDue && (
                <p className={B.soft} role="status">
                  Access ends on {formatDate(view.access_ends_at)}. <a className={B.link} href="/pay">Pay again to renew</a>
                </p>
              )}
              {view.onboarding_code ? (
                <div className={B.soft}>
                  <p>Send this link to your child. They open it and sign in with Google using <b>{view.child_email}</b>.</p>
                  <div className={B.row}>
                    <CopyButton label="Copy sign-up link" text={new URL(`/onboarding?code=${encodeURIComponent(view.onboarding_code)}`, window.location.origin).toString()} />
                  </div>
                </div>
              ) : (
                <p>Your child signs in with Google using {view.child_email}.</p>
              )}
              <p className={B.fine}>This confirms we received your payment. It is not a tax invoice.</p>
              <div className={B.row}><button className={B.btnG} type="button" onClick={() => window.print()}>Print or save</button></div>
            </section>
          )}
          {view.status === "approved" && <UpgradePlan token={token} />}

          {view.status === "refunded" && (
            <section className={B.card}><h2 className={B.h2}>Refunded</h2><p>We refunded this payment, and the access it gave has ended.</p><PaymentSummary view={view} /></section>
          )}
          {view.status === "expired" && (
            <section className={B.card}>
              <h2 className={B.h2}>This payment is closed</h2>
              <p>We couldn&apos;t confirm it and no new screenshot came. If you paid, write to nextscholar1@gmail.com with your reference {view.reference}.</p>
              <PaymentSummary view={view} />
            </section>
          )}
        </>
      )}
      <p className={B.fine}>Questions or problems: nextscholar1@gmail.com</p>
    </main>
  );
}
