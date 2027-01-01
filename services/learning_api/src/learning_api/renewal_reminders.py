"""Plans ending soon: a list for founders, and "your plan ends soon" emails to parents.

The list (Admin > Payments) shows every family whose paid access ends in the next days, or ended in the last 7,
with no later paid access for the same child. It needs no email: each row has a WhatsApp message to send by hand.

Emails go to the parent's email from the payment form only, never to the child. Nothing is sent on its own:
a founder presses "Email" for one family or "Email all due" for every family due a reminder. Sending is off unless
ASEAN_ACADEMY_RENEWAL_EMAILS_ENABLED and ASEAN_ACADEMY_EMAIL_ENABLED are both on. A family gets at most one
reminder per access end date; a failed send can be tried again. Only monthly plans get reminders: an
until-the-test plan ends after the test. Logs never carry addresses or text.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Query, Request
from psycopg.rows import dict_row

from .contracts import ApiModel
from .db import connect
from .dependencies import AcademicAdminLearnerDependency, AdminWriteRateLimitDependency
from .email_sender import EmailError, OutgoingEmail, email_sender_for
from .parent_email_templates import last_day_names
from .parent_email_templates import render as render_template
from .payment_emails import SUPPORT_EMAIL

LOGGER = logging.getLogger("learning_api.renewal_reminders")

DEFAULT_WINDOW_DAYS = 14
MAX_WINDOW_DAYS = 60
RECENTLY_ENDED_DAYS = 7
# A reminder can be emailed in the last 7 days of access (the same 7 days the learner sees a renewal note).
REMIND_WITHIN_DAYS = 7
# A send that never recorded its outcome (the server stopped mid-send) can be tried again after this.
STALE_PENDING = timedelta(hours=1)
# Sends run inside the admin request, so keep each press small (Render request time); press again for the rest.
MAX_PER_BATCH = 10

ReminderStatus = Literal["pending", "sent", "failed"]


class EndingFamily(ApiModel):
    payment_id: str
    reference: str
    child_email: str
    parent_name: str
    parent_whatsapp: str
    parent_email: str | None
    plan_label: str
    plan_kind: Literal["monthly", "until_test"]
    plan_tier: Literal["practice", "practice_tutor"]
    access_ends_at: datetime
    # The last day with access, in the learner timezone, as "15 February 2027".
    last_access_day: str
    # Days from today to the last day: 0 means access ends tonight, below 0 means it has ended.
    days_left: int
    reminder_status: ReminderStatus | None
    reminder_updated_at: datetime | None
    # True when "Email" would send now (switches on, monthly plan, parent email given, due, not already sent).
    can_email: bool
    # Why "Email" is not offered, in plain words for the founder, or None.
    email_blocked_reason: str | None
    # A bilingual message for the founder to send by WhatsApp (wa.me link), which works without email.
    whatsapp_message: str


class PlansEnding(ApiModel):
    window_days: int
    emails_on: bool
    families: list[EndingFamily]


class ReminderResult(ApiModel):
    sent: int
    failed: int
    skipped: int
    remaining: int = 0  # due families not tried in this press (over MAX_PER_BATCH): press again
    families: list[EndingFamily]


def _web_url(settings) -> str | None:
    return settings.public_web_url or next(
        (origin.rstrip("/") for origin in settings.cors_origins if origin.startswith("http")), None)


def emails_on(settings) -> bool:
    return bool(settings.renewal_emails_enabled and settings.email_enabled)


def whatsapp_message(row: dict, last_id: str, last_en: str, renew_url: str | None) -> str:
    where = f" {renew_url}" if renew_url else " /pay"
    return (
        f"Halo {row['parent_name']}, ini NextScholar. Akses untuk {row['child_email']} ({row['plan_label']}) "
        f"berakhir pada akhir hari {last_id}. Perpanjang di{where} agar belajar tidak terputus. "
        f"Hello {row['parent_name']}, this is NextScholar. Access for {row['child_email']} ({row['plan_label']}) "
        f"ends at the end of {last_en}. Renew at{where} to keep learning without a break."
    )


def reminder_email(row: dict, last_id: str, last_en: str, renew_url: str) -> OutgoingEmail:
    text, page = render_template("plan_ending_soon", {
        "parent_name": row["parent_name"], "child_email": row["child_email"], "plan_label": row["plan_label"],
        "last_day_id": last_id, "last_day_en": last_en, "renew_url": renew_url, "support_email": SUPPORT_EMAIL,
    })
    return OutgoingEmail(
        to=row["parent_email"],
        subject=f"Akses NextScholar berakhir {last_id} / NextScholar access ends {last_en}",
        body=text,
        html=page,
    )


class RenewalReminderRepository:
    def __init__(self, database_url: str, timezone: str):
        self.database_url, self.timezone = database_url, timezone

    def _connect(self):
        return connect(self.database_url, row_factory=dict_row)

    def ending(self, connection, now: datetime, days: int, payment_id: UUID | str | None = None) -> list[dict]:
        """Each child's latest paid access that ends in the window, newest decision first when two end together."""
        return connection.execute(
            """select distinct on (lower(g.child_email))
                      g.payment_request_id::text as payment_id, g.ends_at as access_ends_at,
                      r.reference, r.child_email, r.parent_name, r.parent_whatsapp, r.parent_email,
                      r.plan_label, r.plan_kind, r.plan_tier,
                      rr.status as reminder_status, rr.updated_at as reminder_updated_at
               from payment_access_grants g
               join payment_requests r on r.id = g.payment_request_id
               left join payment_renewal_reminders rr
                      on rr.payment_request_id = g.payment_request_id and rr.access_ends_at = g.ends_at
               where g.revoked_at is null and r.status = 'approved' and g.child_email not like 'deleted-%%'
                 and g.ends_at > %(start)s and g.ends_at <= %(end)s
                 and (%(payment)s::uuid is null or g.payment_request_id = %(payment)s::uuid)
                 and not exists (
                     select 1 from payment_access_grants later
                     where later.revoked_at is null and later.ends_at > g.ends_at
                       and (later.student_id = g.student_id or lower(later.child_email) = lower(g.child_email)))
               order by lower(g.child_email), g.ends_at desc, r.decided_at desc""",
            {"start": now - timedelta(days=RECENTLY_ENDED_DAYS), "end": now + timedelta(days=days),
             "payment": str(payment_id) if payment_id else None},
        ).fetchall()

    def view(self, row: dict, now: datetime, *, on: bool, web_url: str | None) -> EndingFamily:
        zone = ZoneInfo(self.timezone)
        last_id, last_en = last_day_names(row["access_ends_at"], self.timezone)
        last_day = (row["access_ends_at"] - timedelta(microseconds=1)).astimezone(zone).date()
        days_left = (last_day - now.astimezone(zone).date()).days
        renew_url = f"{web_url}/pay" if web_url else None
        reason = blocked_reason(row, now, days_left, on=on, web_url=web_url)
        return EndingFamily(
            payment_id=row["payment_id"], reference=row["reference"], child_email=row["child_email"],
            parent_name=row["parent_name"], parent_whatsapp=row["parent_whatsapp"], parent_email=row["parent_email"],
            plan_label=row["plan_label"], plan_kind=row["plan_kind"], plan_tier=row["plan_tier"],
            access_ends_at=row["access_ends_at"], last_access_day=last_en, days_left=days_left,
            reminder_status=row["reminder_status"], reminder_updated_at=row["reminder_updated_at"],
            can_email=reason is None, email_blocked_reason=reason,
            whatsapp_message=whatsapp_message(row, last_id, last_en, renew_url),
        )

    def list(self, days: int, *, on: bool, web_url: str | None, now: datetime | None = None) -> PlansEnding:
        now = now or datetime.now(UTC)
        with self._connect() as connection:
            rows = self.ending(connection, now, days)
        families = sorted((self.view(row, now, on=on, web_url=web_url) for row in rows),
                          key=lambda family: family.access_ends_at)
        return PlansEnding(window_days=days, emails_on=on, families=families)

    def claim(self, payment_id: str, access_ends_at: datetime, admin_id: str, now: datetime) -> bool:
        """Mark a reminder as being sent, unless it was sent already or another send is in progress."""
        with self._connect() as connection:
            row = connection.execute(
                """insert into payment_renewal_reminders (payment_request_id, access_ends_at, status, sent_by)
                   values (%(p)s, %(e)s, 'pending', %(a)s)
                   on conflict (payment_request_id, access_ends_at) do update
                     set status = 'pending', sent_by = excluded.sent_by, updated_at = now()
                     where payment_renewal_reminders.status = 'failed'
                        or (payment_renewal_reminders.status = 'pending'
                            and payment_renewal_reminders.updated_at < %(stale)s)
                   returning id""",
                {"p": payment_id, "e": access_ends_at, "a": admin_id, "stale": now - STALE_PENDING},
            ).fetchone()
        return row is not None

    def record(self, payment_id: str, access_ends_at: datetime, outcome: ReminderStatus) -> None:
        with self._connect() as connection:
            connection.execute(
                """update payment_renewal_reminders set status = %s, updated_at = now()
                   where payment_request_id = %s and access_ends_at = %s and status = 'pending'""",
                (outcome, payment_id, access_ends_at),
            )

    def send(self, sender, admin_id: str, *, web_url: str, payment_id: UUID | None,
             now: datetime | None = None) -> ReminderResult:
        """Email every family due a reminder (or just ``payment_id``). Never raises for a failed send."""
        now = now or datetime.now(UTC)
        with self._connect() as connection:
            rows = self.ending(connection, now, REMIND_WITHIN_DAYS + 1, payment_id)
        sent = failed = skipped = 0
        for row in rows[:MAX_PER_BATCH]:
            family = self.view(row, now, on=True, web_url=web_url)
            if not family.can_email or not self.claim(row["payment_id"], row["access_ends_at"], admin_id, now):
                skipped += 1
                continue
            last_id, last_en = last_day_names(row["access_ends_at"], self.timezone)
            try:
                sender.send(reminder_email(row, last_id, last_en, f"{web_url}/pay"))
                outcome: ReminderStatus = "sent"
                sent += 1
            except EmailError as exc:
                outcome = "failed"
                failed += 1
                LOGGER.warning("renewal_reminder_failed", extra={"error_code": str(exc)})
            except Exception as exc:  # noqa: BLE001 - one bad send must not stop the others
                outcome = "failed"
                failed += 1
                LOGGER.warning("renewal_reminder_error", extra={"error_type": type(exc).__name__})
            self.record(row["payment_id"], row["access_ends_at"], outcome)
        remaining = max(0, len(rows) - MAX_PER_BATCH)
        if sent:
            LOGGER.info("renewal_reminders_sent", extra={"count": sent})
        listed = self.list(DEFAULT_WINDOW_DAYS, on=True, web_url=web_url, now=now).families
        return ReminderResult(sent=sent, failed=failed, skipped=skipped, remaining=remaining, families=listed)


def blocked_reason(row: dict, now: datetime, days_left: int, *, on: bool, web_url: str | None) -> str | None:
    if row["reminder_status"] == "sent":
        return "Reminder already sent for this end date."
    if row["access_ends_at"] <= now:
        return "Access has ended. Use WhatsApp."
    if row["plan_kind"] != "monthly":
        return "Until-the-test plans end after the test, so there is no reminder."
    if not row["parent_email"]:
        return "No parent email on the payment form. Use WhatsApp."
    if days_left > REMIND_WITHIN_DAYS:
        return f"Reminders open in the last {REMIND_WITHIN_DAYS} days."
    if not on:
        return "Reminder emails are switched off."
    if not web_url:
        return "The web address for links is not set (ASEAN_ACADEMY_PUBLIC_WEB_URL)."
    if row["reminder_status"] == "pending" and row["reminder_updated_at"] and \
            row["reminder_updated_at"] >= now - STALE_PENDING:
        return "A send is in progress."
    return None


router = APIRouter(prefix="/api/v1", tags=["payments"])


def _repository(request: Request) -> RenewalReminderRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(503, detail={"code": "payments_unavailable", "message": "Payments are unavailable."})
    return RenewalReminderRepository(settings.database_url, settings.learner_timezone)


@router.get("/admin/plans-ending", operation_id="listPlansEnding", response_model=PlansEnding,
            summary="Families whose paid access ends soon or ended in the last 7 days, with no later access")
def list_plans_ending(request: Request, administrator: AcademicAdminLearnerDependency,
                      days: Annotated[int, Query(ge=1, le=MAX_WINDOW_DAYS)] = DEFAULT_WINDOW_DAYS) -> PlansEnding:
    del administrator
    settings = request.app.state.settings
    return _repository(request).list(days, on=emails_on(settings), web_url=_web_url(settings))


def _send(request: Request, administrator, payment_id: UUID | None) -> ReminderResult:
    settings = request.app.state.settings
    sender = email_sender_for(settings) if emails_on(settings) else None
    web_url = _web_url(settings)
    if sender is None or not web_url:
        raise HTTPException(409, detail={
            "code": "renewal_emails_off",
            "message": "Reminder emails are switched off. Send the WhatsApp message instead.",
        })
    return _repository(request).send(sender, administrator.learner_id, web_url=web_url, payment_id=payment_id)


@router.post("/admin/plans-ending/remind", operation_id="remindAllPlansEnding", response_model=ReminderResult,
             summary="Email every parent due a reminder (monthly plans in their last 7 days, not yet reminded)")
def remind_all(request: Request, administrator: AcademicAdminLearnerDependency,
               _rate_limit: AdminWriteRateLimitDependency) -> ReminderResult:
    return _send(request, administrator, None)


@router.post("/admin/plans-ending/{payment_id}/remind", operation_id="remindPlanEnding",
             response_model=ReminderResult, summary="Email one parent that their child's plan ends soon")
def remind_one(payment_id: UUID, request: Request, administrator: AcademicAdminLearnerDependency,
               _rate_limit: AdminWriteRateLimitDependency) -> ReminderResult:
    return _send(request, administrator, payment_id)
