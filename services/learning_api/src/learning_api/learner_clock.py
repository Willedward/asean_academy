"""The server's calendar day for a learner.

The browser never decides "today": due dates, streak days and week boundaries are
counted from this clock. A learner with an engagement account uses that account's
pinned policy timezone, so the day shown on the map matches the day XP and streaks are
credited to. Every other learner uses the configured pilot timezone.
"""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from psycopg.rows import dict_row

from .db import connect
from .engagement_policy import activity_day, aware_utc, week_start

# Proposed pilot default (Western Indonesia Time, no daylight saving). William has not
# confirmed the pilot timezone yet; override it with ASEAN_ACADEMY_LEARNER_TIMEZONE.
DEFAULT_LEARNER_TIMEZONE = "Asia/Jakarta"


def valid_timezone(value: str) -> str:
    """Return the IANA timezone name, or raise ValueError."""

    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError, OSError) as exc:
        raise ValueError(f"{value!r} is not a valid IANA timezone") from exc
    return value


def build_clock(now: datetime, timezone: str, policy_key: str | None = None) -> dict:
    """Build the clock object from one server timestamp.

    `policy_key` names the engagement policy the timezone came from. It is None when
    the configured pilot default was used.
    """

    moment = aware_utc(now)
    day = activity_day(moment, timezone)
    return {
        "server_time": moment,
        "timezone": timezone,
        "local_date": day,
        "week_start": week_start(day),
        "policy_key": policy_key,
    }


def clock_from_connection(connection, learner_id: str, default_timezone: str) -> dict:
    """Read the database clock and the learner's pinned engagement timezone, if any.

    The connection must return dictionary rows. Only a UUID can own an engagement
    account, so any other identifier (the local development learner) uses the default.
    """

    try:
        student_id = UUID(str(learner_id))
    except ValueError:
        student_id = None
    row = connection.execute(
        """
        select clock_timestamp() as now, accounts.policy_key,
               policies.payload ->> 'timezone' as timezone
        from (select 1) as clock
        left join engagement_accounts accounts on accounts.student_id = %s
        left join engagement_policies policies on policies.policy_key = accounts.policy_key
        """,
        (student_id,),
    ).fetchone()
    timezone, policy_key = default_timezone, None
    if row["policy_key"] is not None and row["timezone"]:
        try:
            timezone, policy_key = valid_timezone(row["timezone"]), row["policy_key"]
        except ValueError:
            # A stored policy is validated before it is registered. Fall back to the
            # pilot default instead of failing the learner's home page.
            timezone, policy_key = default_timezone, None
    return build_clock(row["now"], timezone, policy_key)


class SystemLearnerClock:
    """Local development without PostgreSQL: the process clock and the default timezone."""

    def __init__(self, default_timezone: str = DEFAULT_LEARNER_TIMEZONE):
        self.default_timezone = valid_timezone(default_timezone)

    def clock(self, learner_id: str) -> dict:
        return build_clock(datetime.now(UTC), self.default_timezone)


class PostgresLearnerClock:
    """PostgreSQL's clock, in the learner's engagement timezone or the pilot default."""

    def __init__(self, database_url: str, default_timezone: str = DEFAULT_LEARNER_TIMEZONE):
        self.database_url = database_url
        self.default_timezone = valid_timezone(default_timezone)

    def clock(self, learner_id: str) -> dict:
        with connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        ) as connection:
            return clock_from_connection(connection, learner_id, self.default_timezone)
