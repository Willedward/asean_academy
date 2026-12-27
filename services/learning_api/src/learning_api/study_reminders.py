"""The daily study reminder: the learner's own choice of time, browser subscriptions and the sender.

Off unless ASEAN_ACADEMY_WEB_PUSH_ENABLED is true and the VAPID keys are set. A learner turns it on
from their home page; the browser asks for permission and gives a subscription, which is stored here.
`scripts/send_study_reminders.py` (a cron job) sends at most one reminder a day per learner, at or
after their chosen time, on their study days, never between 21:00 and 07:00 learner time, and not at
all on a day they have already answered a practice question. A push message carries no personal data.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, time
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from psycopg.rows import dict_row
from pydantic import Field, field_validator

from .abuse import POLICIES, RateLimitPolicy
from .contracts import ApiModel
from .db import connect
from .dependencies import LearnerDependency, _rate_limit_dependency
from .web_push import WebPushSender, push_endpoint_allowed

LOGGER = logging.getLogger("learning_api.study_reminders")

POLICIES["push_subscription_write"] = RateLimitPolicy("push_subscription_write", 20, 10 * 60)
EARLIEST = time(7, 0)
LATEST = time(20, 30)
# Quiet hours start here: a late cron run never sends after this.
QUIET_FROM = time(21, 0)
MAX_SUBSCRIPTIONS = 5
MAX_FAILURES = 5
DEFAULT_TIME = "19:00"


class PushConfig(ApiModel):
    enabled: bool
    public_key: str | None


class StudyReminder(ApiModel):
    enabled: bool
    remind_at: str
    timezone: str
    push_available: bool
    devices: int
    study_days: str | None


class StudyReminderRequest(ApiModel):
    enabled: bool
    remind_at: str = Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")

    @field_validator("remind_at")
    @classmethod
    def in_waking_hours(cls, value: str) -> str:
        hours, minutes = (int(part) for part in value.split(":"))
        if minutes % 15 or not EARLIEST <= time(hours, minutes) <= LATEST:
            raise ValueError("Choose a time between 07:00 and 20:30, in steps of 15 minutes.")
        return value


class PushKeys(ApiModel):
    p256dh: str = Field(pattern=r"^[A-Za-z0-9_-]{80,100}$")
    auth: str = Field(pattern=r"^[A-Za-z0-9_-]{16,32}$")


class PushSubscriptionRequest(ApiModel):
    endpoint: str = Field(min_length=12, max_length=1000)
    keys: PushKeys


class PushSubscriptionRemoval(ApiModel):
    endpoint: str = Field(min_length=12, max_length=1000)


class PushSubscriptionResult(ApiModel):
    status: Literal["saved", "removed"]
    devices: int


router = APIRouter(prefix="/api/v1", tags=["study-reminders"])
PushWriteRateLimit = Annotated[None, Depends(_rate_limit_dependency("push_subscription_write"))]


def push_ready(settings) -> bool:
    return bool(
        settings.web_push_enabled
        and settings.vapid_public_key
        and settings.vapid_private_key
        and settings.vapid_subject
    )


def _connect(request: Request):
    url = request.app.state.settings.database_url
    if not url:
        raise HTTPException(503, detail={"code": "reminders_unavailable", "message": "Reminders need the database."})
    return connect(url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)


def _require_push(request: Request) -> None:
    if not push_ready(request.app.state.settings):
        raise HTTPException(404, detail={"code": "reminders_closed", "message": "Reminders are not open yet."})


def _reminder(connection, learner_id: str, settings) -> dict:
    row = connection.execute(
        """select reminders.enabled, to_char(reminders.remind_at, 'HH24:MI') as remind_at,
                  preferences.study_days,
                  (select count(*) from push_subscriptions subs where subs.student_id = %(id)s)::integer as devices
           from (select %(id)s::uuid as student_id) learner
           left join study_reminders reminders on reminders.student_id = learner.student_id
           left join learner_preferences preferences on preferences.student_id = learner.student_id""",
        {"id": learner_id},
    ).fetchone()
    return {
        "enabled": bool(row["enabled"]) and row["devices"] > 0,
        "remind_at": row["remind_at"] or DEFAULT_TIME,
        "timezone": settings.learner_timezone,
        "push_available": push_ready(settings),
        "devices": row["devices"],
        "study_days": row["study_days"],
    }


def _private(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"


@router.get("/push/config", operation_id="getPushConfig", response_model=PushConfig,
            summary="Whether study reminders are open, and the public key browsers subscribe with")
def push_config(request: Request, learner: LearnerDependency) -> PushConfig:
    del learner
    settings = request.app.state.settings
    ready = push_ready(settings)
    return PushConfig(enabled=ready, public_key=settings.vapid_public_key if ready else None)


@router.get("/me/study-reminder", operation_id="getStudyReminder", response_model=StudyReminder,
            summary="The signed-in learner's daily study reminder")
def get_study_reminder(request: Request, response: Response, learner: LearnerDependency) -> dict:
    _private(response)
    with _connect(request) as connection:
        return _reminder(connection, learner.learner_id, request.app.state.settings)


@router.put("/me/study-reminder", operation_id="setStudyReminder", response_model=StudyReminder,
            summary="Turn the daily study reminder on or off and choose its time")
def set_study_reminder(body: StudyReminderRequest, request: Request, response: Response,
                       learner: LearnerDependency, _rate_limit: PushWriteRateLimit) -> dict:
    _require_push(request)
    _private(response)
    with _connect(request) as connection:
        connection.execute(
            """insert into study_reminders (student_id, enabled, remind_at) values (%s, %s, %s)
               on conflict (student_id) do update set enabled = excluded.enabled,
                   remind_at = excluded.remind_at, updated_at = now()""",
            (learner.learner_id, body.enabled, body.remind_at),
        )
        return _reminder(connection, learner.learner_id, request.app.state.settings)


@router.post("/me/push-subscriptions", operation_id="savePushSubscription", response_model=PushSubscriptionResult,
             summary="Store this browser's push subscription for the signed-in learner")
def save_push_subscription(body: PushSubscriptionRequest, request: Request, response: Response,
                           learner: LearnerDependency, _rate_limit: PushWriteRateLimit) -> dict:
    _require_push(request)
    _private(response)
    if not push_endpoint_allowed(body.endpoint):
        raise HTTPException(422, detail={"code": "push_endpoint_refused",
                                         "message": "This browser's push service is not supported."})
    with _connect(request) as connection:
        connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 7))", (learner.learner_id,))
        # A browser moves to whoever signs in on it last: one device, one learner's reminders. Moving it
        # needs the browser's own keys too, so knowing an endpoint alone can't take it over (security review L2).
        saved = connection.execute(
            """insert into push_subscriptions (student_id, endpoint, p256dh, auth_secret) values (%s, %s, %s, %s)
               on conflict (endpoint) do update set student_id = excluded.student_id, p256dh = excluded.p256dh,
                   auth_secret = excluded.auth_secret, failure_count = 0
               where push_subscriptions.student_id = excluded.student_id
                  or (push_subscriptions.p256dh = excluded.p256dh
                      and push_subscriptions.auth_secret = excluded.auth_secret)
               returning id""",
            (learner.learner_id, body.endpoint, body.keys.p256dh, body.keys.auth),
        ).fetchone()
        if saved is None:
            raise HTTPException(409, detail={"code": "push_endpoint_refused",
                                             "message": "This browser's reminders could not be saved. Turn them off and on again."})
        connection.execute(
            """delete from push_subscriptions where student_id = %(id)s and id not in (
                   select id from push_subscriptions where student_id = %(id)s
                   order by created_at desc limit %(keep)s)""",
            {"id": learner.learner_id, "keep": MAX_SUBSCRIPTIONS},
        )
        devices = connection.execute(
            "select count(*)::integer as n from push_subscriptions where student_id = %s", (learner.learner_id,)
        ).fetchone()["n"]
    return {"status": "saved", "devices": devices}


@router.post("/me/push-subscriptions/remove", operation_id="removePushSubscription",
             response_model=PushSubscriptionResult, summary="Forget this browser's push subscription")
def remove_push_subscription(body: PushSubscriptionRemoval, request: Request, response: Response,
                             learner: LearnerDependency, _rate_limit: PushWriteRateLimit) -> dict:
    _private(response)
    with _connect(request) as connection:
        connection.execute(
            "delete from push_subscriptions where student_id = %s and endpoint = %s",
            (learner.learner_id, body.endpoint),
        )
        devices = connection.execute(
            "select count(*)::integer as n from push_subscriptions where student_id = %s", (learner.learner_id,)
        ).fetchone()["n"]
    return {"status": "removed", "devices": devices}


# ---------------------------------------------------------------- the sender (run by a cron job)

MESSAGE = {
    "title": "Time for today's practice",
    "body": "A few minutes today keeps you on track. Tap to open NextScholar.",
    "url": "/home",
    "tag": "study-reminder",
}


def due_reminders(connection, timezone: str, now: datetime) -> list[dict]:
    """Claim today's due reminders. Marking them sent first means two runs never send twice."""

    local = now.astimezone(ZoneInfo(timezone))
    if not EARLIEST <= local.time() < QUIET_FROM:
        return []
    return connection.execute(
        """with due as (
               select reminders.student_id from study_reminders reminders
               left join learner_preferences preferences on preferences.student_id = reminders.student_id
               where reminders.enabled
                 and reminders.remind_at <= %(local_time)s
                 and (reminders.last_sent_on is null or reminders.last_sent_on < %(local_date)s)
                 and (preferences.study_days is null
                      or substr(preferences.study_days, %(weekday)s, 1) = '1')
                 and exists (select 1 from course_enrolments enrolments
                             where enrolments.student_id = reminders.student_id and enrolments.status = 'active')
                 and not exists (select 1 from attempts
                                 where attempts.student_id = reminders.student_id
                                   and (attempts.submitted_at at time zone %(timezone)s)::date = %(local_date)s)
               for update of reminders skip locked
           )
           update study_reminders set last_sent_on = %(local_date)s
           from due where study_reminders.student_id = due.student_id
           returning study_reminders.student_id""",
        {
            "local_time": local.time().replace(tzinfo=None),
            "local_date": local.date(),
            "weekday": local.isoweekday(),
            "timezone": timezone,
        },
    ).fetchall()


def send_due_reminders(settings, *, now: datetime | None = None, sender: WebPushSender | None = None) -> dict:
    if not push_ready(settings) or not settings.database_url:
        return {"sent": 0, "skipped": "reminders are off or keys are missing"}
    sender = sender or WebPushSender(settings.vapid_public_key, settings.vapid_private_key, settings.vapid_subject)
    now = now or datetime.now(UTC)
    with connect(settings.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row) as connection:
        learners = [row["student_id"] for row in due_reminders(connection, settings.learner_timezone, now)]
    if not learners:
        return {"sent": 0, "learners": 0, "removed": 0}
    with connect(settings.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row) as connection:
        subscriptions = connection.execute(
            "select id, endpoint, p256dh, auth_secret from push_subscriptions where student_id = any(%s)",
            (learners,),
        ).fetchall()
    sent = removed = 0
    for subscription in subscriptions:
        result = sender.send(subscription["endpoint"], subscription["p256dh"], subscription["auth_secret"], MESSAGE)
        with connect(settings.database_url, connect_timeout=10, prepare_threshold=None) as connection:
            if result.gone:
                connection.execute("delete from push_subscriptions where id = %s", (subscription["id"],))
                removed += 1
            elif 200 <= result.status < 300:
                connection.execute(
                    "update push_subscriptions set last_sent_at = now(), failure_count = 0 where id = %s",
                    (subscription["id"],),
                )
                sent += 1
            else:
                connection.execute(
                    """update push_subscriptions set failure_count = failure_count + 1 where id = %s""",
                    (subscription["id"],),
                )
                connection.execute(
                    "delete from push_subscriptions where id = %s and failure_count >= %s",
                    (subscription["id"], MAX_FAILURES),
                )
    LOGGER.info("study_reminders_sent", extra={"sent": sent, "removed": removed, "learners": len(learners)})
    return {"sent": sent, "learners": len(learners), "removed": removed}
