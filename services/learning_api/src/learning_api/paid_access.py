"""Who may use the course once the paywall is on. The one place that decides learner access.

Connections passed in must use dict rows.

Off (ASEAN_ACADEMY_PAID_ACCESS_ENABLED=false, the default): nothing changes for anyone.
On: students need an active paid grant, or free beta access from a free beta invitation until the
admin-set beta end date. Staff are never blocked.

Plans (16 Dec 2026): a paid grant opens a tier. "practice" is the whole course without the AI features;
"practice_tutor" adds the AI tutor, the "Ask about this lesson" chat and essay feedback. Free beta invitations,
staff and grants made before tiers existed have everything. A student with no grant is on the free plan (17 Dec 2026):
they are let in (`allowed` is true, `source` is "none") but only get what the public plans page promises for Free:

  - the readiness check and its report, and hints on every question;
  - the first lesson of every unit (lowest position in the unit) and its practice;
  - 5 worked solutions a week (a give-up reveal), counted from Monday 00:00 in the learner's timezone.

Everything in COURSE_FEATURES (every lesson, English, checkpoints, mocks, GAT, the full planner, unlimited worked
solutions) needs the Practice plan or higher, and the AI features need Practice + AI Tutor.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

import psycopg
from psycopg.rows import dict_row

from .contracts import ApiModel

RENEWAL_NOTICE = timedelta(days=7)
STAFF_ROLES = frozenset({"content_admin", "academic_admin"})

AccessSource = Literal["paid", "free_beta", "staff", "none"]
PlanTier = Literal["practice", "practice_tutor"]
LearnerPlan = Literal["free", "practice", "practice_tutor"]
PlanFeature = Literal[
    "tutor", "lesson_chat", "essay_feedback",
    "all_lessons", "english", "checkpoints", "mocks", "gat", "full_planner", "unlimited_worked_solutions",
]

TIER_RANK: dict[str, int] = {"free": 0, "practice": 1, "practice_tutor": 2}
# The AI features: Practice + AI Tutor only.
AI_FEATURES = frozenset({"tutor", "lesson_chat", "essay_feedback"})
# The rest of the course beyond the free plan: any paid plan.
COURSE_FEATURES = frozenset(
    {"all_lessons", "english", "checkpoints", "mocks", "gat", "full_planner", "unlimited_worked_solutions"}
)
PLAN_FEATURES: dict[str, frozenset[str]] = {
    "free": frozenset(),
    "practice": COURSE_FEATURES,
    "practice_tutor": COURSE_FEATURES | AI_FEATURES,
}
# The free plan's worked solutions a week (the plans page: "5 worked solutions a week").
FREE_WORKED_SOLUTIONS_PER_WEEK = 5


def plan_includes(plan: str, feature: str) -> bool:
    return feature in PLAN_FEATURES.get(plan, frozenset())


class AccessView(ApiModel):
    allowed: bool
    source: AccessSource
    ends_at: datetime | None
    renewal_due: bool
    # The plan in use now: "free" without a grant; free beta and staff count as "practice_tutor".
    plan: LearnerPlan
    # Free plan only (None means unlimited): worked solutions left this week, and when the week's count resets.
    worked_solutions_left: int | None = None
    worked_solutions_reset_at: datetime | None = None


def add_month(moment: datetime) -> datetime:
    """The same day next month, or the last day of next month when it is shorter (31 Jan -> 28 Feb)."""
    year, month = (moment.year + 1, 1) if moment.month == 12 else (moment.year, moment.month + 1)
    day = min(moment.day, calendar.monthrange(year, month)[1])
    return moment.replace(year=year, month=month, day=day)


def end_of_day(day: date, timezone: str) -> datetime:
    """Access through the whole of `day` in the learner's timezone: it ends at the next midnight."""
    return datetime.combine(day + timedelta(days=1), time(0), tzinfo=ZoneInfo(timezone)).astimezone(UTC)


def paid_until(connection, student_id: str, now: datetime) -> datetime | None:
    """The end of the unbroken run of paid access that covers `now`, or None when none covers it."""
    return paid_run(connection, student_id, now)[0]


def paid_run(connection, student_id: str, now: datetime) -> tuple[datetime | None, PlanTier | None]:
    """(the end of the unbroken run of paid access that covers `now`, the highest tier of the grants covering
    `now`), or (None, None) when no grant covers it."""
    rows = connection.execute(
        # Grants follow the child's account, or their email until the account is linked to the grant.
        """select starts_at, ends_at, tier from payment_access_grants
           where (student_id = %(s)s or (student_id is null and child_email =
                  (select lower(btrim(email)) from profiles where id = %(s)s)))
             and revoked_at is null and ends_at > %(now)s order by starts_at""",
        {"s": student_id, "now": now},
    ).fetchall()
    end: datetime | None = None
    tier: PlanTier | None = None
    for row in rows:
        if row["starts_at"] > (end or now):
            break
        end = max(end or now, row["ends_at"])
        if row["starts_at"] <= now and (tier is None or TIER_RANK[row["tier"]] > TIER_RANK[tier]):
            tier = row["tier"]
    return end, tier


def free_beta_until(connection, student_id: str, now: datetime, timezone: str) -> tuple[bool, datetime | None]:
    """(has free beta access now, when it ends). No beta end date set means it has no end yet."""
    row = connection.execute(
        """select exists (select 1 from course_enrolments e join beta_invitations i on i.id = e.accepted_invitation_id
                          where e.student_id = %s and e.status = 'active' and i.free_beta) as invited,
                  (select beta_ends_on from payment_settings where id) as beta_ends_on""",
        (student_id,),
    ).fetchone()
    invited, beta_ends_on = row["invited"], row["beta_ends_on"]
    if not invited:
        return False, None
    if beta_ends_on is None:
        return True, None
    ends = end_of_day(beta_ends_on, timezone)
    return now < ends, ends


def access_for(connection, student_id: str, timezone: str, *, now: datetime | None = None) -> AccessView:
    now = now or datetime.now(UTC)
    paid_end, paid_tier = paid_run(connection, student_id, now)
    free, free_end = free_beta_until(connection, student_id, now, timezone)
    if paid_end is None and not free:
        # The free plan: in, with the free plan's limits. Nothing to renew.
        return AccessView(allowed=True, source="none", ends_at=None, renewal_due=False, plan="free")
    # Free beta testers have everything; otherwise the highest paid tier that covers now.
    plan: LearnerPlan = "practice_tutor" if free else (paid_tier or "practice")
    if free and free_end is None:
        # Open-ended free beta: nothing to renew yet.
        return AccessView(allowed=True, source="free_beta", ends_at=None, renewal_due=False, plan=plan)
    candidates = [(paid_end, "paid")] if paid_end else []
    if free:
        candidates.append((free_end, "free_beta"))
    ends_at, source = max(candidates, key=lambda item: item[0])
    return AccessView(allowed=True, source=source, ends_at=ends_at, renewal_due=ends_at - now <= RENEWAL_NOTICE,
                      plan=plan)


def learner_access(database_url: str, student_id: str, role: str | None, timezone: str) -> AccessView:
    if role in STAFF_ROLES:
        return AccessView(allowed=True, source="staff", ends_at=None, renewal_due=False, plan="practice_tutor")
    with psycopg.connect(database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row) as connection:
        return access_for(connection, student_id, timezone)


@dataclass(frozen=True)
class WorkedSolutionLimit:
    """The free plan's weekly limit: `limit` reveals in [since, until)."""

    limit: int
    since: datetime
    until: datetime


class WorkedSolutionLimitReached(Exception):
    def __init__(self, resets_at: datetime):
        super().__init__("This week's worked solutions are used up.")
        self.resets_at = resets_at


def week_window(now: datetime, timezone: str) -> tuple[datetime, datetime]:
    """(this week's Monday 00:00, next Monday 00:00) in the learner's timezone, as UTC moments."""
    zone = ZoneInfo(timezone)
    local = now.astimezone(zone).date()
    monday = local - timedelta(days=local.weekday())
    start = datetime.combine(monday, time(0), tzinfo=zone)
    end = datetime.combine(monday + timedelta(days=7), time(0), tzinfo=zone)
    return start.astimezone(UTC), end.astimezone(UTC)


def worked_solutions_used(connection, student_id: str, since: datetime, until: datetime) -> int:
    """Worked solutions revealed in [since, until): maths questions given up (the give-up endpoint returns the
    solution), from the practice log itself, so no separate counter can drift."""
    row = connection.execute(
        """select count(*) as used from session_questions assigned
           join practice_sessions sessions on sessions.id = assigned.practice_session_id
           where sessions.student_id = %s and assigned.status = 'gave_up'
             and assigned.resolved_at >= %s and assigned.resolved_at < %s""",
        (student_id, since, until),
    ).fetchone()
    return int(row["used"])


def with_worked_solutions(connection, access: AccessView, student_id: str, timezone: str,
                          *, now: datetime | None = None) -> AccessView:
    """The view with this week's worked solutions left filled in, on the free plan only."""
    if plan_includes(access.plan, "unlimited_worked_solutions"):
        return access
    start, end = week_window(now or datetime.now(UTC), timezone)
    used = worked_solutions_used(connection, student_id, start, end)
    return access.model_copy(update={
        "worked_solutions_left": max(0, FREE_WORKED_SOLUTIONS_PER_WEEK - used),
        "worked_solutions_reset_at": end,
    })


def learner_access_with_solutions(database_url: str, student_id: str, role: str | None,
                                  timezone: str) -> AccessView:
    """learner_access, with the free plan's worked solutions left this week (for /me and the give-up check)."""
    if role in STAFF_ROLES:
        return learner_access(database_url, student_id, role, timezone)
    with psycopg.connect(database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row) as connection:
        return with_worked_solutions(connection, access_for(connection, student_id, timezone), student_id, timezone)

