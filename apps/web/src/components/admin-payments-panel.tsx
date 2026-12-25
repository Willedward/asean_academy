"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { adminRequest } from "@/lib/api/admin-dashboard";
import {
  type AdminPayment,
  type AdminPaymentList,
  type AdminPlan,
  formatDate,
  type PaymentSettingsView,
  readImage,
  rupiah,
  whatsappLink,
  whatsappMessage,
} from "@/lib/api/payments";

const FILTERS = [
  ["awaiting_approval", "Awaiting approval"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["refunded", "Refunded"],
  ["expired", "Expired"],
  ["", "All"],
] as const;
const INPUT = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2";
const LABEL = "flex flex-col gap-1 text-sm font-bold";

const TIER_LABEL: Record<AdminPlan["tier"], string> = { practice: "Practice", practice_tutor: "Practice + AI Tutor" };
const METHOD_LABEL: Record<AdminPayment["payment_method"], string> = {
  qris: "QRIS", bank_transfer: "Bank transfer", overseas_transfer: "Overseas transfer",
};

/** The unique code is the last three digits of the amount: "047". */
export function amountCode(code: number): string {
  return String(code).padStart(3, "0");
}

function message(caught: unknown) {
  return caught instanceof Error ? caught.message : "The change failed.";
}

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

/** Payments from the public payment page. One founder's approval is enough. */
export function AdminPaymentsPanel() {
  const [filter, setFilter] = useState<string>("awaiting_approval");
  const [data, setData] = useState<AdminPaymentList>();
  const [settings, setSettings] = useState<PaymentSettingsView>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const load = useCallback(() => {
    const query = filter ? `?status=${filter}` : "";
    return Promise.all([
      adminRequest<AdminPaymentList>(`payments${query}`),
      adminRequest<PaymentSettingsView>("payment-settings"),
    ]).then(([list, current]) => {
      setData(list);
      setSettings(current);
    }, (caught: unknown) => setError(message(caught)));
  }, [filter]);
  useEffect(() => void load(), [load]);

  const outcome = useRef<HTMLDivElement>(null);
  // The message sits at the top of the page. On a phone the card that was tapped is far below it.
  useEffect(() => {
    if (error || notice) outcome.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [error, notice]);

  /** Runs one change and shows its outcome. Resolves true when the change saved. */
  async function act(work: () => Promise<unknown>, done?: string) {
    setError(undefined);
    setNotice(undefined);
    try {
      await work();
    } catch (caught) {
      setError(message(caught));
      return false;
    }
    if (done) setNotice(done);
    await load();
    return true;
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2 empty:hidden" ref={outcome}>
        {error ? <p className="m-0 rounded-xl bg-rose-50 p-3 text-rose-800" role="alert">{error}</p> : null}
        {notice ? <p className="m-0 rounded-xl bg-teal-50 p-3 text-teal-900" role="status">{notice}</p> : null}
      </div>

      <section aria-labelledby="payments-queue" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-xl font-extrabold" id="payments-queue">Payments</h2>
          <a className="underline" download href="/api/v1/admin/payments/export">Download all as CSV</a>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {FILTERS.map(([value, label]) => (
            <Button aria-pressed={filter === value} key={label} onClick={() => setFilter(value)} type="button"
              variant={filter === value ? "default" : "outline"}>{label}</Button>
          ))}
        </div>
        {!data ? <p role="status">Loading payments…</p> : null}
        <ul className="m-0 list-none space-y-4 p-0">
          {data?.payments.map((payment) => (
            <PaymentCard act={act} key={payment.payment_id} payment={payment} />
          ))}
          {data && !data.payments.length ? <li>No payments here.</li> : null}
        </ul>
      </section>

      {settings ? <SettingsSection act={act} settings={settings} /> : null}
      {settings ? <ManualPaymentForm act={act} plans={settings.plans} /> : null}
    </div>
  );
}

type Act = (work: () => Promise<unknown>, done?: string) => Promise<boolean>;

const EMAIL_STATUS = { pending: "sending", sent: "sent", failed: "failed to send" } as const;

function PaymentCard({ payment, act }: { payment: AdminPayment; act: Act }) {
  const [mode, setMode] = useState<"reject" | "paid" | "refund" | "email" | null>(null);
  const [busy, setBusy] = useState<"approve" | "save" | null>(null);
  const running = useRef(false);
  const base = `payments/${encodeURIComponent(payment.payment_id)}`;
  const whatsapp = payment.parent_whatsapp.replace(/^\+/, "");
  const open = payment.status === "awaiting_approval" || payment.status === "rejected" || payment.status === "expired";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const calls = {
      reject: () => adminRequest(`${base}/reject`, { reason: text(form, "reason") }),
      paid: () => adminRequest(`${base}/mark-paid`, { note: text(form, "note") }),
      refund: () => adminRequest(`${base}/refund`, { note: text(form, "note") || null }),
      email: () => adminRequest(`${base}/child-email`, {
        child_email: text(form, "child_email"), child_email_confirm: text(form, "child_email_confirm"),
      }, "PUT"),
    };
    if (!mode) return;
    // A failed change keeps the form open with what was typed.
    void run("save", calls[mode], `${payment.reference} updated.`).then((saved) => { if (saved) setMode(null); });
  }

  /** One change at a time per card, so a double click sends one request. */
  async function run(kind: "approve" | "save", work: () => Promise<unknown>, done: string) {
    if (running.current) return false;
    running.current = true;
    setBusy(kind);
    try {
      return await act(work, done);
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return (
    <li className="grid gap-4 rounded-2xl border bg-white p-4 md:grid-cols-[220px_1fr]" data-testid="payment-card">
      <div>
        {payment.screenshot_count ? (
          <a href={`/api/v1/admin/${base}/screenshot`} rel="noreferrer" target="_blank">
            {/* eslint-disable-next-line @next/next/no-img-element -- staff-only image served by the API */}
            <img alt={`Payment screenshot for ${payment.reference}`} className="w-full rounded-xl border"
              loading="lazy" src={`/api/v1/admin/${base}/screenshot`} />
          </a>
        ) : <p className="m-0 text-sm text-slate-600">No screenshot kept.</p>}
      </div>
      <div className="space-y-2">
        <p className="m-0 text-2xl font-extrabold" data-testid="payment-amount">{rupiah(payment.amount_idr)} <span className="text-base font-semibold text-slate-600">· {payment.plan_label}</span></p>
        <p className="m-0 text-sm text-slate-700">
          {payment.amount_code
            ? <>Unique code <b data-testid="payment-code">{amountCode(payment.amount_code)}</b>: match a bank statement line of exactly {rupiah(payment.amount_idr)}.</>
            : "No unique code (plain plan price): match by payer name and time."}
        </p>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-slate-100 px-2 py-1">{payment.status.replace("_", " ")}</span>
          <span className="rounded-full bg-slate-100 px-2 py-1">{TIER_LABEL[payment.plan_tier]}</span>
          {payment.upgrade_of_reference ? (
            <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-900">Upgrade of {payment.upgrade_of_reference}: approving keeps its end date</span>
          ) : null}
          <span className="rounded-full bg-sky-100 px-2 py-1 text-sky-900">{METHOD_LABEL[payment.payment_method]}</span>
          {payment.duplicate_amount ? <span className="rounded-full bg-rose-100 px-2 py-1 text-rose-800">Same amount as another pending payment: check the payer name</span> : null}
          {payment.duplicate_screenshot ? <span className="rounded-full bg-rose-100 px-2 py-1 text-rose-800">Same screenshot as another payment</span> : null}
          {payment.other_pending_for_email ? <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-900">Another pending payment for this child</span> : null}
        </div>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm [&_dd]:m-0 [&_dd]:[overflow-wrap:anywhere] [&_dt]:text-slate-600">
          <dt>Child email</dt><dd className="font-semibold">{payment.child_email}{payment.has_account ? ` · has an account${payment.student_name ? ` (${payment.student_name})` : ""}` : " · no account yet"}</dd>
          <dt>Parent</dt><dd>{payment.parent_name} · <a className="underline" href={`https://wa.me/${whatsapp}`} rel="noreferrer" target="_blank">{payment.parent_whatsapp}</a></dd>
          {payment.parent_email ? <><dt>Parent email</dt><dd>{payment.parent_email}{payment.email_status ? ` · ${payment.email_kind} email ${EMAIL_STATUS[payment.email_status]}` : ""}</dd></> : null}
          <dt>Reference</dt><dd>{payment.reference}</dd>
          <dt>Sent</dt><dd>{new Date(payment.submitted_at ?? payment.created_at).toLocaleString("en-GB")}</dd>
          <dt>Child born</dt><dd>{payment.birth_month ?? "erased"} · parent agreed {payment.parent_agreed_on}</dd>
          {payment.access_ends_at ? <><dt>Access</dt><dd>{formatDate(payment.access_starts_at)} to {formatDate(payment.access_ends_at)}{payment.access_revoked_at ? " (revoked)" : ""}</dd></> : null}
          {payment.invitation_status ? <><dt>Invitation</dt><dd>{payment.invitation_status}</dd></> : null}
          {payment.status === "refunded" && payment.approved_at ? <><dt>Approved</dt><dd>{new Date(payment.approved_at).toLocaleString("en-GB")} by {payment.approved_by_email ?? "the system"}</dd></> : null}
          {payment.decided_at ? <><dt>{payment.status === "refunded" ? "Refunded" : "Decided"}</dt><dd>{new Date(payment.decided_at).toLocaleString("en-GB")} by {payment.decided_by_email ?? "the system"}</dd></> : null}
          {payment.rejection_reason ? <><dt>Reason</dt><dd>{payment.rejection_reason}</dd></> : null}
          {payment.admin_note ? <><dt>Note</dt><dd>{payment.admin_note}</dd></> : null}
        </dl>
        {payment.onboarding_code ? (
          <Button onClick={() => void navigator.clipboard?.writeText(new URL(`/onboarding?code=${encodeURIComponent(payment.onboarding_code ?? "")}`, window.location.origin).toString())}
            type="button" variant="outline">Copy the child&apos;s sign-up link</Button>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <a className="inline-flex items-center rounded-md border border-emerald-600 px-3 py-2 text-sm font-bold text-emerald-800"
            href={whatsappLink(payment.parent_whatsapp, whatsappMessage(payment, window.location.origin))}
            rel="noreferrer" target="_blank">Message on WhatsApp</a>
          {payment.status === "awaiting_approval" ? (
            <>
              <Button disabled={busy !== null} onClick={() => void run("approve", () => adminRequest(`${base}/approve`, {}), `${payment.reference} approved.`)} type="button">{busy === "approve" ? "Approving…" : "Approve"}</Button>
              <Button disabled={busy !== null} onClick={() => setMode("reject")} type="button" variant="outline">Reject</Button>
            </>
          ) : null}
          {open ? <Button onClick={() => setMode("paid")} type="button" variant="outline">Mark as paid manually</Button> : null}
          {payment.status === "approved" ? <Button onClick={() => setMode("refund")} type="button" variant="outline">Refund</Button> : null}
          {!payment.child_email.startsWith("deleted-") ? <Button onClick={() => setMode("email")} type="button" variant="outline">Correct child email</Button> : null}
        </div>
        {mode ? (
          <form className="space-y-2 rounded-xl bg-slate-50 p-3" onSubmit={submit}>
            {mode === "reject" ? <label className={LABEL}>Reason the parent will see<input className={INPUT} maxLength={500} name="reason" required /></label> : null}
            {mode === "paid" ? <label className={LABEL}>Note (how you confirmed it)<input className={INPUT} maxLength={500} name="note" required /></label> : null}
            {mode === "refund" ? <label className={LABEL}>Note (optional). Access from this payment ends now.<input className={INPUT} maxLength={500} name="note" /></label> : null}
            {mode === "email" ? (
              <>
                <label className={LABEL}>Correct child email<input className={INPUT} name="child_email" required type="email" /></label>
                <label className={LABEL}>Type it again<input className={INPUT} name="child_email_confirm" required type="email" /></label>
              </>
            ) : null}
            <div className="flex gap-2">
              <Button disabled={busy !== null} type="submit">{busy === "save" ? "Saving…" : "Save"}</Button>
              <Button onClick={() => setMode(null)} type="button" variant="outline">Cancel</Button>
            </div>
          </form>
        ) : null}
      </div>
    </li>
  );
}

function SettingsSection({ settings, act }: { settings: PaymentSettingsView; act: Act }) {
  async function uploadQris(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("qris");
    if (!(file instanceof File) || !file.size) return;
    await act(async () => {
      const image = await readImage(file);
      if (typeof image === "string") throw new Error(image);
      return adminRequest("payment-settings/qris-image", image, "PUT");
    }, "QRIS image saved.");
  }

  function addPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const kind = text(form, "kind");
    void act(() => adminRequest("payment-plans", {
      kind, tier: text(form, "tier"), label: text(form, "label"), price_idr: Number(text(form, "price_idr")),
      test_date: kind === "until_test" ? text(form, "test_date") : null,
    }), "Plan added.");
  }

  return (
    <section aria-labelledby="payment-settings" className="space-y-6">
      <h2 className="m-0 text-xl font-extrabold" id="payment-settings">Plans and settings</h2>
      <p className="m-0 text-sm font-bold" role="status">
        {settings.payments_open
          ? `Payments are open: parents pay by ${settings.payment_method === "bank_transfer" ? "bank transfer" : "QRIS"}.`
          : "Payments are closed: set up the chosen way to pay and add an active plan."}
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <PaymentMethodForm act={act} settings={settings} />
        <form className="space-y-3 rounded-2xl border bg-white p-4" onSubmit={(event) => void uploadQris(event)}>
          <h3 className="m-0 font-bold">QRIS image</h3>
          {settings.qris_set ? (
            /* eslint-disable-next-line @next/next/no-img-element -- served by the API */
            <img alt="Current QRIS code" className="w-40 rounded-xl border" src={`/api/v1/payments/qris-image?v=${settings.qris_updated_at ?? ""}`} />
          ) : <p className="m-0 text-sm">Not set. Parents see &quot;Payments aren&apos;t open yet&quot;.</p>}
          <label className={LABEL}>Upload a new image (JPEG, PNG or WebP, up to 2 MB)<input accept="image/jpeg,image/png,image/webp" className={INPUT} name="qris" required type="file" /></label>
          <Button type="submit">Save QRIS image</Button>
        </form>
        <form className="space-y-3 rounded-2xl border bg-white p-4" onSubmit={(event) => {
          event.preventDefault();
          const value = text(new FormData(event.currentTarget), "beta_ends_on");
          void act(() => adminRequest("payment-settings", { beta_ends_on: value || null }, "PUT"), "Beta end date saved.");
        }}>
          <h3 className="m-0 font-bold">Free beta ends</h3>
          <p className="m-0 text-sm">Free beta testers keep access through this date. Empty means no end yet. It only matters once the paywall is on.</p>
          <label className={LABEL}>Last day of free access<input className={INPUT} defaultValue={settings.beta_ends_on ?? ""} name="beta_ends_on" type="date" /></label>
          <Button type="submit">Save date</Button>
        </form>
        <form className="space-y-3 rounded-2xl border bg-white p-4 md:col-span-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act(() => adminRequest("payment-settings", {
            overseas_enabled: form.get("overseas_enabled") === "on",
            overseas_details: text(form, "overseas_details") || null,
          }, "PUT"), "Overseas payment details saved.");
        }}>
          <h3 className="m-0 font-bold">Overseas payment details</h3>
          <p className="m-0 text-sm">Shown on the payment page under &quot;Paying from outside Indonesia?&quot; while switched on. Plain text only, for example Wise or bank transfer details with the account name and number.</p>
          <label className={LABEL}>Details<textarea className={INPUT} defaultValue={settings.overseas_details ?? ""} maxLength={2000} name="overseas_details" rows={4} /></label>
          <label className="flex items-center gap-2 text-sm font-bold">
            <input defaultChecked={settings.overseas_enabled} name="overseas_enabled" type="checkbox" /> Show on the payment page
          </label>
          <Button type="submit">Save overseas details</Button>
        </form>
      </div>

      <div className="space-y-3">
        <h3 className="m-0 font-bold">Plans</h3>
        <ul className="m-0 list-none space-y-3 p-0">
          {settings.plans.map((plan) => <PlanRow act={act} key={plan.plan_id} plan={plan} />)}
          {!settings.plans.length ? <li>No plans yet. Parents can&apos;t pay until there is an active plan.</li> : null}
        </ul>
        <form className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-6" onSubmit={addPlan}>
          <label className={LABEL}>Tier
            <select className={INPUT} name="tier"><option value="practice">Practice (no AI)</option><option value="practice_tutor">Practice + AI Tutor</option></select>
          </label>
          <label className={LABEL}>Kind
            <select className={INPUT} name="kind"><option value="monthly">Monthly</option><option value="until_test">Until the test</option></select>
          </label>
          <label className={LABEL}>Label<input className={INPUT} maxLength={80} name="label" required /></label>
          <label className={LABEL}>Price (IDR)<input className={INPUT} min={1000} name="price_idr" required step={1} type="number" /></label>
          <label className={LABEL}>Test date (until-the-test only)<input className={INPUT} name="test_date" type="date" /></label>
          <div className="flex items-end"><Button type="submit">Add plan</Button></div>
        </form>
      </div>
    </section>
  );
}

/** How parents pay, and the bank account for bank transfer. Bank details live in the database, never in code. */
export function PaymentMethodForm({ settings, act }: { settings: PaymentSettingsView; act: Act }) {
  return (
    <form className="space-y-3 rounded-2xl border bg-white p-4 md:col-span-2" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void act(() => adminRequest("payment-settings", {
        payment_method: text(form, "payment_method"),
        bank_name: text(form, "bank_name"),
        bank_account_number: text(form, "bank_account_number"),
        bank_account_holder: text(form, "bank_account_holder"),
        bank_note: text(form, "bank_note"),
      }, "PUT"), "Payment method saved.");
    }}>
      <h3 className="m-0 font-bold">How parents pay</h3>
      <fieldset className="m-0 flex flex-wrap gap-4 border-0 p-0">
        <legend className="sr-only">Payment method</legend>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input defaultChecked={settings.payment_method === "qris"} name="payment_method" type="radio" value="qris" /> QRIS image
        </label>
        <label className="flex items-center gap-2 text-sm font-bold">
          <input defaultChecked={settings.payment_method === "bank_transfer"} name="payment_method" type="radio" value="bank_transfer" /> Bank transfer
        </label>
      </fieldset>
      <p className="m-0 text-sm">For bank transfer, fill in the bank, the account number and the account holder. Parents see them on the payment page with the exact amount to send.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>Bank name<input className={INPUT} defaultValue={settings.bank_name ?? ""} maxLength={80} name="bank_name" placeholder="BCA" /></label>
        <label className={LABEL}>Account number<input className={INPUT} defaultValue={settings.bank_account_number ?? ""} inputMode="numeric" maxLength={40} name="bank_account_number" /></label>
        <label className={LABEL}>Account holder name<input className={INPUT} defaultValue={settings.bank_account_holder ?? ""} maxLength={120} name="bank_account_holder" /></label>
        <label className={LABEL}>Short note (optional)<input className={INPUT} defaultValue={settings.bank_note ?? ""} maxLength={300} name="bank_note" placeholder="Account in the name of …, NextScholar co-founder" /></label>
      </div>
      <Button type="submit">Save payment method</Button>
    </form>
  );
}

function PlanRow({ plan, act }: { plan: AdminPlan; act: Act }) {
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void act(() => adminRequest(`payment-plans/${encodeURIComponent(plan.plan_id)}`, {
      label: text(form, "label"), price_idr: Number(text(form, "price_idr")),
      ...(plan.kind === "until_test" ? { test_date: text(form, "test_date") } : {}),
    }, "PUT"), "Plan saved.");
  }
  return (
    <li className={`rounded-2xl border p-4 ${plan.active ? "bg-white" : "bg-slate-50 text-slate-600"}`}>
      <form aria-label={`Edit ${plan.label}`} className="grid gap-3 sm:grid-cols-5" onSubmit={save}>
        <p className="m-0 self-center text-sm font-bold">{TIER_LABEL[plan.tier]} · {plan.kind === "monthly" ? "Monthly" : "Until the test"}{plan.active ? "" : " (inactive)"}</p>
        <label className={LABEL}>Label<input className={INPUT} defaultValue={plan.label} maxLength={80} name="label" required /></label>
        <label className={LABEL}>Price (IDR)<input className={INPUT} defaultValue={plan.price_idr} min={1000} name="price_idr" required type="number" /></label>
        {plan.kind === "until_test" ? (
          <label className={LABEL}>Test date<input className={INPUT} defaultValue={plan.test_date ?? ""} name="test_date" required type="date" /></label>
        ) : <span />}
        <div className="flex items-end gap-2">
          <Button type="submit" variant="outline">Save</Button>
          <Button onClick={() => void act(() => adminRequest(`payment-plans/${encodeURIComponent(plan.plan_id)}`, { active: !plan.active }, "PUT"), plan.active ? "Plan deactivated." : "Plan activated.")}
            type="button" variant="outline">{plan.active ? "Deactivate" : "Activate"}</Button>
        </div>
      </form>
    </li>
  );
}

function ManualPaymentForm({ plans, act }: { plans: AdminPlan[]; act: Act }) {
  const [link, setLink] = useState<string>();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const element = event.currentTarget;
    void act(async () => {
      const result = await adminRequest<{ status_token: string }>("payments/manual", {
        plan_id: text(form, "plan_id"), child_email: text(form, "child_email"),
        child_email_confirm: text(form, "child_email_confirm"), parent_name: text(form, "parent_name"),
        parent_whatsapp: text(form, "parent_whatsapp"), note: text(form, "note"),
        parent_agreement: { birth_month: text(form, "birth_month"), agreed_on: text(form, "agreed_on") },
      });
      setLink(new URL(`/pay/status#t=${encodeURIComponent(result.status_token)}`, window.location.origin).toString());
      element.reset();
    }, "Payment recorded and approved.");
  }
  return (
    <section aria-labelledby="manual-payment" className="space-y-3">
      <h2 className="m-0 text-xl font-extrabold" id="manual-payment">Record a payment without a screenshot</h2>
      <p className="m-0 text-sm">For a payment that arrived another way. It is approved straight away. The parent must have agreed, as for an invitation.</p>
      {link ? <p className="m-0 text-sm [overflow-wrap:anywhere]">Send the parent their status link: <code>{link}</code></p> : null}
      <form className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2" onSubmit={submit}>
        <label className={LABEL}>Plan
          <select className={INPUT} name="plan_id" required>
            {plans.map((plan) => <option key={plan.plan_id} value={plan.plan_id}>{plan.label} · {rupiah(plan.price_idr)}{plan.active ? "" : " (inactive)"}</option>)}
          </select>
        </label>
        <label className={LABEL}>Note (how they paid)<input className={INPUT} maxLength={500} name="note" required /></label>
        <label className={LABEL}>Child email<input className={INPUT} name="child_email" required type="email" /></label>
        <label className={LABEL}>Child email again<input className={INPUT} name="child_email_confirm" required type="email" /></label>
        <label className={LABEL}>Parent name<input className={INPUT} maxLength={80} name="parent_name" required /></label>
        <label className={LABEL}>Parent WhatsApp<input className={INPUT} name="parent_whatsapp" placeholder="+6281234567890" required /></label>
        <label className={LABEL}>Student born in (year-month)<input className={INPUT} name="birth_month" pattern="20[0-9]{2}-(0[1-9]|1[0-2])" placeholder="2012-05" required /></label>
        <label className={LABEL}>Parent agreed on<input className={INPUT} name="agreed_on" required type="date" /></label>
        <div><Button type="submit">Record and approve</Button></div>
      </form>
    </section>
  );
}
