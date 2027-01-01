"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { adminRequest } from "@/lib/api/admin-dashboard";
import { whatsappLink } from "@/lib/api/payments";
import type { components } from "@/lib/api/schema";

type PlansEnding = components["schemas"]["PlansEnding"];
type Family = components["schemas"]["EndingFamily"];
type ReminderResult = components["schemas"]["ReminderResult"];

const WINDOWS = [7, 14, 30] as const;
const REMINDER = { pending: "Email sending", sent: "Email sent", failed: "Email failed" } as const;

function message(caught: unknown) {
  return caught instanceof Error ? caught.message : "The change failed.";
}

function when(days: number) {
  if (days < 0) return `Ended ${-days} day${days === -1 ? "" : "s"} ago`;
  if (days === 0) return "Ends tonight";
  return `${days} day${days === 1 ? "" : "s"} left`;
}

function summary(result: ReminderResult) {
  const parts = [`${result.sent} sent`];
  if (result.failed) parts.push(`${result.failed} failed`);
  if (result.skipped) parts.push(`${result.skipped} skipped`);
  const more = result.remaining ? ` ${result.remaining} more due: press Email all due again.` : "";
  return `Reminder emails: ${parts.join(", ")}.${more}`;
}

/**
 * Families whose paid plan ends soon (or ended in the last 7 days) and who have not paid again.
 * Works without email: each family has a WhatsApp button with a Bahasa and English message.
 */
export function AdminPlansEndingPanel() {
  const [days, setDays] = useState<number>(14);
  const [data, setData] = useState<PlansEnding>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminRequest<PlansEnding>(`plans-ending?days=${days}`).then(
    setData, (caught: unknown) => setError(message(caught))), [days]);
  useEffect(() => void load(), [load]);

  async function remind(path: string) {
    setError(undefined);
    setNotice(undefined);
    setBusy(true);
    try {
      setNotice(summary(await adminRequest<ReminderResult>(path, {})));
      await load();
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }

  const due = data?.families.filter((family) => family.can_email).length ?? 0;
  return (
    <section aria-labelledby="plans-ending" className="space-y-4" data-testid="plans-ending">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-xl font-extrabold" id="plans-ending">Plans ending soon</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ending within">
          {WINDOWS.map((value) => (
            <Button aria-pressed={days === value} key={value} onClick={() => setDays(value)} type="button"
              variant={days === value ? "default" : "outline"}>{value} days</Button>
          ))}
        </div>
      </div>
      <p className="m-0 text-sm text-slate-600">
        Families whose paid access ends soon or ended in the last 7 days, and who have not paid again. Payments
        can&apos;t be refunded, so a reminder only offers renewal.{" "}
        {data?.emails_on
          ? "Reminder emails go to the parent's email from the payment form, once per end date."
          : "Reminder emails are off, so use WhatsApp."}
      </p>
      {error ? <p className="m-0 rounded-xl bg-rose-50 p-3 text-rose-800" role="alert">{error}</p> : null}
      {notice ? <p className="m-0 rounded-xl bg-teal-50 p-3 text-teal-900" role="status">{notice}</p> : null}
      {data?.emails_on && due ? (
        <Button disabled={busy} onClick={() => void remind("plans-ending/remind")} type="button">
          Email all due ({due})
        </Button>
      ) : null}
      {!data && !error ? <p role="status">Loading plans ending soon…</p> : null}
      <ul className="m-0 list-none space-y-3 p-0">
        {data?.families.map((family) => (
          <FamilyRow busy={busy} family={family} key={family.payment_id}
            remind={() => void remind(`plans-ending/${encodeURIComponent(family.payment_id)}/remind`)} />
        ))}
        {data && !data.families.length ? <li>No plans end in the next {data.window_days} days.</li> : null}
      </ul>
    </section>
  );
}

function FamilyRow({ family, busy, remind }: { family: Family; busy: boolean; remind: () => void }) {
  const ended = family.days_left < 0;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border bg-white p-4"
      data-testid="plans-ending-family">
      <div className="space-y-1">
        <p className="m-0 font-bold">
          {family.parent_name} · {family.child_email}
        </p>
        <p className="m-0 text-sm">
          {family.plan_label} · last day {family.last_access_day} ·{" "}
          <span className={ended || family.days_left <= 2 ? "font-bold text-rose-800" : "font-bold"}>
            {when(family.days_left)}
          </span>
        </p>
        <p className="m-0 text-sm text-slate-600">
          {family.reference}
          {family.reminder_status ? ` · ${REMINDER[family.reminder_status]}` : ""}
          {family.email_blocked_reason && family.reminder_status !== "sent" ? ` · ${family.email_blocked_reason}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a className="inline-flex items-center rounded-xl border px-3 py-2 text-sm font-bold underline-offset-2 hover:underline"
          href={whatsappLink(family.parent_whatsapp, family.whatsapp_message)} rel="noreferrer" target="_blank">
          WhatsApp {family.parent_name}
        </a>
        {family.can_email ? (
          <Button disabled={busy} onClick={remind} type="button" variant="outline">Email reminder</Button>
        ) : null}
      </div>
    </li>
  );
}
