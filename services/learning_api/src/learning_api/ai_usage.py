"""Staff view of AI tutor and essay-feedback usage: tokens and estimated cost by day, week or month, and per student.

Read only, from the call ledger the tutor already writes (ai_provider_calls and the latest receipt of each call).
Costs are the app's own estimates from token counts, never the supplier's bill.

Also off-topic tutor messages per student per week: counts only, never the message text
(LESSON_CHATBOT_PLAN_2026_12.md, decision 6).

Also this month's academy spending against each feature's academy cap, from the same totals the caps use,
so the page can warn before a feature pauses for every student.
"""

from __future__ import annotations

import csv
import io
from datetime import UTC, date, datetime, timedelta
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

import psycopg
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from psycopg.rows import dict_row

from .ai_spend_alerts import reached
from .contracts import ApiModel
from .db import connect
from .dependencies import AcademicAdminLearnerDependency

Grain = Literal["day", "week", "month"]
Feature = Literal["tutor", "essay_feedback"]
MAX_DAYS = 400
MAX_STUDENTS = 200


class UsageNumbers(ApiModel):
    calls: int = 0
    failed_calls: int = 0
    unrecorded_calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cost_micros_sgd: int = 0


class UsagePeriod(UsageNumbers):
    period_start: date


class StudentUsage(UsageNumbers):
    student_id: UUID
    display_name: str | None
    role: str | None
    last_used_at: datetime


class UsageTotals(UsageNumbers):
    students: int = 0


class AcademyCap(ApiModel):
    """One feature's academy spending this month (UTC), including answers in progress, against its cap."""

    feature: Feature
    usage_month: date
    spent_micros_sgd: int
    limit_micros_sgd: int
    alert_percent: int
    percent_used: int
    status: Literal["ok", "warning", "capped"]


def academy_cap(
    feature: Feature, usage_month: date, spent_micros_sgd: int, limit_micros_sgd: int, alert_percent: int
) -> AcademyCap:
    if spent_micros_sgd >= limit_micros_sgd:
        status = "capped"
    elif reached(spent_micros_sgd, limit_micros_sgd, alert_percent):
        status = "warning"
    else:
        status = "ok"
    return AcademyCap(
        feature=feature,
        usage_month=usage_month,
        spent_micros_sgd=spent_micros_sgd,
        limit_micros_sgd=limit_micros_sgd,
        alert_percent=alert_percent,
        percent_used=spent_micros_sgd * 100 // limit_micros_sgd,
        status=status,
    )


def academy_caps(database_url: str, settings, usage_month: date) -> list[AcademyCap]:
    with connect(database_url, row_factory=dict_row) as connection:
        row = connection.execute(
            """
            select
                (select coalesce(sum(actual_cost_micros_sgd + reserved_cost_micros_sgd), 0)
                   from tutor_usage_monthly where usage_month = %(month)s) as tutor,
                (select coalesce(sum(actual_cost_micros_sgd + reserved_cost_micros_sgd), 0)
                   from english_essay_feedback_academy_monthly_usage where usage_month = %(month)s)
                    as essay_feedback
            """,
            {"month": usage_month},
        ).fetchone()
    percent = settings.ai_spend_alert_percent
    return [
        academy_cap(
            "tutor", usage_month, int(row["tutor"]),
            settings.tutor_academy_monthly_cost_limit_micros_sgd, percent,
        ),
        academy_cap(
            "essay_feedback", usage_month, int(row["essay_feedback"]),
            settings.english_essay_academy_monthly_cost_limit_micros_sgd, percent,
        ),
    ]


class OffTopicWeek(ApiModel):
    """How many of one student's tutor messages in one week (Monday start, report time zone) were off topic."""

    student_id: UUID
    display_name: str | None
    week_start: date
    off_topic_messages: int


class AiUsageReport(ApiModel):
    grain: Grain
    start: date
    end: date
    timezone: str
    feature: Feature | None
    student_id: UUID | None
    totals: UsageTotals
    series: list[UsagePeriod]
    students: list[StudentUsage]
    students_truncated: bool
    # Academy-wide whatever the filters; not in the CSV.
    academy_caps: list[AcademyCap] = []
    # Tutor only (empty for the essay feature); not in the CSV. Busiest first, at most MAX_STUDENTS rows.
    off_topic: list[OffTopicWeek] = []


def period_start(day: date, grain: Grain) -> date:
    if grain == "week":
        return day - timedelta(days=day.weekday())
    if grain == "month":
        return day.replace(day=1)
    return day


def periods(start: date, end: date, grain: Grain) -> list[date]:
    result, current = [], period_start(start, grain)
    while current <= end:
        result.append(current)
        if grain == "day":
            current += timedelta(days=1)
        elif grain == "week":
            current += timedelta(days=7)
        else:
            current = (current.replace(day=28) + timedelta(days=4)).replace(day=1)
    return result


# One row per call with its latest receipt. A call with no receipt yet (or lost mid-flight) is "unrecorded".
CALLS = """
with calls as (
    select c.id, c.student_id, c.started_at,
        (c.started_at at time zone %(tz)s)::date as local_day,
        r.outcome, coalesce(r.input_tokens, 0) as input_tokens, coalesce(r.output_tokens, 0) as output_tokens,
        coalesce(r.cost_micros_sgd, 0) as cost_micros_sgd
    from ai_provider_calls c
    left join ai_provider_call_receipts r on r.call_id = c.id
        and not exists (select 1 from ai_provider_call_receipts n where n.supersedes = r.id)
    where c.started_at >= (%(start)s::date)::timestamp at time zone %(tz)s
      and c.started_at < ((%(end)s::date + 1))::timestamp at time zone %(tz)s
      and (%(feature)s::text is null
           or (%(feature)s = 'tutor' and c.tutor_reservation_id is not null)
           or (%(feature)s = 'essay_feedback' and c.essay_reservation_id is not null))
      and (%(student)s::uuid is null or c.student_id = %(student)s::uuid)
)
"""

NUMBERS = """count(*) as calls,
    count(*) filter (where outcome = 'transport_error') as failed_calls,
    count(*) filter (where outcome is null) as unrecorded_calls,
    coalesce(sum(input_tokens), 0) as input_tokens, coalesce(sum(output_tokens), 0) as output_tokens,
    coalesce(sum(cost_micros_sgd), 0) as cost_micros_sgd"""


OFF_TOPIC = """
select m.student_id, p.display_name,
    date_trunc('week', m.created_at at time zone %(tz)s)::date as week_start,
    count(*)::integer as off_topic_messages
from tutor_messages m
left join profiles p on p.id = m.student_id
where m.role = 'assistant' and m.scope in ('other_lesson', 'other_maths', 'not_maths')
  and m.created_at >= (%(start)s::date)::timestamp at time zone %(tz)s
  and m.created_at < ((%(end)s::date + 1))::timestamp at time zone %(tz)s
  and (%(student)s::uuid is null or m.student_id = %(student)s::uuid)
group by m.student_id, p.display_name, week_start
order by week_start desc, off_topic_messages desc
limit %(limit)s
"""


def build_report(
    database_url: str,
    timezone: str,
    grain: Grain,
    start: date,
    end: date,
    feature: Feature | None = None,
    student_id: UUID | None = None,
) -> AiUsageReport:
    params = {
        "tz": timezone,
        "start": start,
        "end": end,
        "feature": feature,
        "student": str(student_id) if student_id else None,
    }
    with connect(database_url, row_factory=dict_row) as connection:
        totals = connection.execute(
            CALLS + f"select {NUMBERS}, count(distinct student_id) as students from calls", params
        ).fetchone()
        days = connection.execute(
            CALLS + f"select local_day, {NUMBERS} from calls group by local_day", params
        ).fetchall()
        students = connection.execute(
            CALLS
            + f"""select calls_.student_id, p.display_name, p.role, max(calls_.started_at) as last_used_at,
                {NUMBERS.replace("outcome", "calls_.outcome")}
            from calls calls_ left join profiles p on p.id = calls_.student_id
            group by calls_.student_id, p.display_name, p.role
            order by sum(calls_.input_tokens + calls_.output_tokens) desc, max(calls_.started_at) desc
            limit %(limit)s""",
            {**params, "limit": MAX_STUDENTS + 1},
        ).fetchall()
        off_topic = (
            connection.execute(OFF_TOPIC, {**params, "limit": MAX_STUDENTS}).fetchall()
            if feature in (None, "tutor")
            else []
        )
    by_period: dict[date, dict] = {}
    for row in days:
        bucket = by_period.setdefault(period_start(row["local_day"], grain), {})
        for key in UsageNumbers.model_fields:
            bucket[key] = bucket.get(key, 0) + row[key]
    return AiUsageReport(
        grain=grain,
        start=start,
        end=end,
        timezone=timezone,
        feature=feature,
        student_id=student_id,
        totals=UsageTotals(**totals),
        series=[
            UsagePeriod(period_start=p, **by_period.get(p, {})) for p in periods(start, end, grain)
        ],
        students=[StudentUsage(**row) for row in students[:MAX_STUDENTS]],
        students_truncated=len(students) > MAX_STUDENTS,
        off_topic=[OffTopicWeek(**row) for row in off_topic],
    )


def report_csv(report: AiUsageReport) -> str:
    out = io.StringIO()
    writer = csv.writer(out)
    columns = ["calls", "failed_calls", "unrecorded_calls", "input_tokens", "output_tokens"]
    writer.writerow(
        ["section", "period_start", "student_id", "display_name", *columns, "estimated_cost_sgd"]
    )
    for period in report.series:
        writer.writerow(
            [
                "period",
                period.period_start.isoformat(),
                "",
                "",
                *[getattr(period, c) for c in columns],
                f"{period.cost_micros_sgd / 1_000_000:.6f}",
            ]
        )
    for student in report.students:
        # Neutralise spreadsheet formulas in a name typed by a person.
        name = student.display_name or ""
        if name[:1] in ("=", "+", "-", "@"):
            name = "'" + name
        writer.writerow(
            [
                "student",
                "",
                str(student.student_id),
                name,
                *[getattr(student, c) for c in columns],
                f"{student.cost_micros_sgd / 1_000_000:.6f}",
            ]
        )
    return out.getvalue()


router = APIRouter(prefix="/api/v1/admin/ai-usage", tags=["admin"])


def _report(
    request: Request,
    grain: Grain,
    start: date | None,
    end: date | None,
    feature: Feature | None,
    student_id: UUID | None,
) -> AiUsageReport:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            503, detail={"code": "ai_usage_unavailable", "message": "No database is configured."}
        )
    zone_today = datetime.now(ZoneInfo(settings.learner_timezone)).date()
    end = end or zone_today
    start = start or end - timedelta(days=29)
    if start > end or (end - start).days >= MAX_DAYS:
        raise HTTPException(
            422,
            detail={
                "code": "ai_usage_range",
                "message": f"Choose a start on or before the end, at most {MAX_DAYS} days.",
            },
        )
    try:
        report = build_report(
            settings.database_url, settings.learner_timezone, grain, start, end, feature, student_id
        )
        # The caps count months in UTC, like the tutor and essay allowances.
        report.academy_caps = academy_caps(
            settings.database_url, settings, datetime.now(UTC).date().replace(day=1)
        )
        return report
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "ai_usage_unavailable",
                "message": "Usage is unavailable. Try again soon.",
            },
        ) from exc


@router.get(
    "",
    response_model=AiUsageReport,
    operation_id="getAiUsage",
    summary="AI tokens and estimated cost by period and per student",
)
def get_usage(
    request: Request,
    administrator: AcademicAdminLearnerDependency,
    grain: Grain = "day",
    start: date | None = None,
    end: date | None = None,
    feature: Feature | None = None,
    student_id: UUID | None = None,
):
    del administrator
    return _report(request, grain, start, end, feature, student_id)


@router.get(
    "/csv",
    operation_id="getAiUsageCsv",
    summary="The same report as a CSV download",
    response_class=Response,
    responses={200: {"content": {"text/csv": {}}}},
)
def get_usage_csv(
    request: Request,
    administrator: AcademicAdminLearnerDependency,
    grain: Grain = "day",
    start: date | None = None,
    end: date | None = None,
    feature: Feature | None = None,
    student_id: UUID | None = None,
):
    del administrator
    report = _report(request, grain, start, end, feature, student_id)
    name = f"ai-usage-{report.start}-to-{report.end}.csv"
    return Response(
        report_csv(report),
        media_type="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "Cache-Control": "no-store",
        },
    )
