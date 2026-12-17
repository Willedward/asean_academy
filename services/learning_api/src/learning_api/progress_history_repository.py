"""Read-only lesson history and practice-day derivations.

Nothing here owns a table. Lesson history is derived from completed practice
sessions and their questions. Practice days are derived from the learner's
answered questions and completed lesson sections, or, when the learner has an
engagement account, from the same XP awards that feed the streak, so the
calendar and the streak always agree.
"""

from __future__ import annotations

import json
import os
import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Protocol
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from psycopg.rows import dict_row

from .db import connect
from .engagement_policy import activity_day
from .learner_clock import DEFAULT_LEARNER_TIMEZONE


# The pilot's calendar for learners with no engagement account. Engagement
# accounts pin their own timezone through their policy.
def pilot_default_timezone() -> str:
    """The configured learner timezone (the same setting the shared learner clock uses)."""

    return os.getenv("ASEAN_ACADEMY_LEARNER_TIMEZONE", "").strip() or DEFAULT_LEARNER_TIMEZONE


# Kept for callers and tests that read the default directly.
PILOT_DEFAULT_TIMEZONE = DEFAULT_LEARNER_TIMEZONE
HISTORY_SESSION_LIMIT = 50
LESSON_HISTORY_MODES = ("guided_practice", "retry_review")


@dataclass(frozen=True)
class LearnerClock:
    timezone: str
    # True when the days come from the learner's pinned engagement policy.
    engagement_account: bool
    today: date


@dataclass(frozen=True)
class LessonHistorySession:
    session_id: str
    mode: str
    completed_at: str
    question_count: int
    correct_first_try: int
    correct_count: int
    gave_up_count: int
    hints_used: int


def local_range_bounds(first: date, last: date, timezone: str) -> tuple[datetime, datetime]:
    """UTC instants covering local days ``first`` to ``last`` inclusive.

    Both ends are built from local midnights, so a day that is not 24 hours long
    in the given timezone is still covered exactly.
    """

    zone = ZoneInfo(timezone)
    return (
        datetime.combine(first, time.min, zone).astimezone(UTC),
        datetime.combine(last + timedelta(days=1), time.min, zone).astimezone(UTC),
    )


def local_days(
    instants: Iterable[datetime], timezone: str, first: date, last: date
) -> list[date]:
    """The distinct local calendar days of ``instants`` that fall in the range."""

    days = {activity_day(instant, timezone) for instant in instants}
    return sorted(day for day in days if first <= day <= last)


def _valid_timezone(value: str | None) -> str:
    if value:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            return pilot_default_timezone()
        return value
    return pilot_default_timezone()


def learner_timezone(connection, learner_id: str) -> tuple[str, bool]:
    """Return the learner's calendar timezone and whether engagement pins it.

    This is the single place the progress extensions decide whose calendar a
    learner's days use. When the shared learner clock lands, point this function
    at it and nothing else in this module needs to change.
    """

    # Engagement is a foundation: tolerate a database that predates it.
    if (
        connection.execute(
            "select to_regclass('public.engagement_accounts') as relation"
        ).fetchone()["relation"]
        is None
    ):
        return pilot_default_timezone(), False
    row = connection.execute(
        """
        select policies.payload->>'timezone' as timezone
        from engagement_accounts accounts
        join engagement_policies policies using (policy_key)
        where accounts.student_id = %s
        """,
        (learner_id,),
    ).fetchone()
    if row is None:
        return pilot_default_timezone(), False
    return _valid_timezone(row["timezone"]), True


class ProgressHistoryRepository(Protocol):
    def learner_clock(self, learner_id: str) -> LearnerClock: ...

    def lesson_history(
        self, learner_id: str, lesson_key: str
    ) -> list[LessonHistorySession]: ...

    def practice_days(
        self, learner_id: str, first: date, last: date, clock: LearnerClock
    ) -> list[date]: ...


def _iso(value) -> str:
    return value.astimezone(UTC).isoformat() if isinstance(value, datetime) else str(value)


class PostgresProgressHistoryRepository:
    """PostgreSQL adapter with explicit learner ownership on every query."""

    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    @staticmethod
    def _set_identity(connection, learner_id: str) -> None:
        # Read-only: no curriculum lock is taken, only the caller's identity is set.
        connection.execute(
            "select set_config('request.jwt.claim.sub', %s, true)",
            (learner_id,),
        )

    def learner_clock(self, learner_id: str) -> LearnerClock:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            timezone, engagement_account = learner_timezone(connection, learner_id)
            # The server's clock decides "today"; a request never supplies it.
            now = connection.execute("select clock_timestamp() as now").fetchone()["now"]
        return LearnerClock(timezone, engagement_account, activity_day(now, timezone))

    def lesson_history(self, learner_id: str, lesson_key: str) -> list[LessonHistorySession]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                """
                select
                    sessions.id::text as session_id,
                    sessions.scope->>'mode' as mode,
                    sessions.completed_at,
                    sessions.requested_question_count::integer as question_count,
                    count(*) filter (
                        where questions.status = 'correct'
                          and questions.incorrect_attempts = 0
                    )::integer as correct_first_try,
                    count(*) filter (where questions.status = 'correct')::integer
                        as correct_count,
                    count(*) filter (where questions.status = 'gave_up')::integer
                        as gave_up_count,
                    count(*) filter (where questions.highest_hint_stage > 0)::integer
                        as hints_used
                from practice_sessions sessions
                left join session_questions questions
                    on questions.practice_session_id = sessions.id
                where sessions.student_id = %s
                  and sessions.status = 'completed'
                  and sessions.scope->>'lesson_key' = %s
                  and sessions.scope->>'mode' = any(%s)
                group by sessions.id
                order by sessions.completed_at desc, sessions.id
                limit %s
                """,
                (learner_id, lesson_key, list(LESSON_HISTORY_MODES), HISTORY_SESSION_LIMIT),
            ).fetchall()
        return [
            LessonHistorySession(
                session_id=row["session_id"],
                mode=row["mode"],
                completed_at=_iso(row["completed_at"]),
                question_count=row["question_count"],
                correct_first_try=row["correct_first_try"],
                correct_count=row["correct_count"],
                gave_up_count=row["gave_up_count"],
                hints_used=row["hints_used"],
            )
            for row in rows
        ]

    def practice_days(
        self, learner_id: str, first: date, last: date, clock: LearnerClock
    ) -> list[date]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            if clock.engagement_account:
                # The same qualifying-day rule as engagement's streak summary.
                rows = connection.execute(
                    """
                    select distinct awards.credit_day as day
                    from engagement_xp_events awards
                    where awards.student_id = %s
                      and awards.kind = 'award'
                      and awards.qualifies_streak
                      and awards.credit_day between %s and %s
                      and not exists (
                          select 1 from engagement_xp_events corrections
                          where corrections.reverses_event_id = awards.id
                      )
                    order by day
                    """,
                    (learner_id, first, last),
                ).fetchall()
                return [row["day"] for row in rows]
            start, end = local_range_bounds(first, last, clock.timezone)
            parameters = {
                "learner_id": learner_id,
                "start": start,
                "end": end,
                "timezone": clock.timezone,
            }
            rows = connection.execute(
                """
                select distinct (activity.at at time zone %(timezone)s)::date as day
                from (
                    select submitted_at as at from attempts
                    where student_id = %(learner_id)s
                      and submitted_at >= %(start)s and submitted_at < %(end)s
                    union all
                    select completed_at from learner_lesson_section_progress
                    where student_id = %(learner_id)s
                      and completed_at >= %(start)s and completed_at < %(end)s
                    union all
                    select submitted_at from english_objective_attempts
                    where student_id = %(learner_id)s
                      and submitted_at >= %(start)s and submitted_at < %(end)s
                    union all
                    select submitted_at from english_checkpoint_attempts
                    where student_id = %(learner_id)s
                      and submitted_at >= %(start)s and submitted_at < %(end)s
                ) activity
                order by day
                """,
                parameters,
            ).fetchall()
        return [row["day"] for row in rows]


class SQLiteProgressHistoryRepository:
    """Local development adapter over the practice and progress SQLite file.

    The local file holds Mathematics practice only and has no engagement
    accounts, so every learner uses the pilot default calendar.
    """

    def __init__(self, database: Path):
        self.database = database

    def _connect(self):
        connection = sqlite3.connect(self.database, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("pragma busy_timeout = 10000")
        return connection

    @staticmethod
    def _tables(connection) -> set[str]:
        return {
            row["name"]
            for row in connection.execute("select name from sqlite_master where type = 'table'")
        }

    def learner_clock(self, learner_id: str) -> LearnerClock:
        timezone = PILOT_DEFAULT_TIMEZONE
        return LearnerClock(timezone, False, activity_day(datetime.now(UTC), timezone))

    def lesson_history(self, learner_id: str, lesson_key: str) -> list[LessonHistorySession]:
        with self._connect() as connection:
            required = {"learner_practice_sessions", "practice_sessions", "session_questions"}
            if not required <= self._tables(connection):
                return []
            rows = connection.execute(
                """
                select
                    sessions.id as session_id,
                    sessions.scope_json,
                    sessions.completed_at,
                    sessions.requested_count as question_count,
                    coalesce(sum(questions.status = 'correct'
                                 and questions.incorrect_attempts = 0), 0)
                        as correct_first_try,
                    coalesce(sum(questions.status = 'correct'), 0) as correct_count,
                    coalesce(sum(questions.status = 'gave_up'), 0) as gave_up_count,
                    coalesce(sum(questions.highest_hint_stage > 0), 0) as hints_used
                from learner_practice_sessions owned
                join practice_sessions sessions on sessions.id = owned.session_id
                left join session_questions questions on questions.session_id = sessions.id
                where owned.learner_id = ?
                  and owned.lesson_key = ?
                  and sessions.status = 'completed'
                  and sessions.completed_at is not null
                group by sessions.id
                order by sessions.completed_at desc, sessions.id
                """,
                (learner_id, lesson_key),
            ).fetchall()
        history = []
        for row in rows:
            mode = json.loads(row["scope_json"]).get("mode")
            if mode not in LESSON_HISTORY_MODES:
                continue
            history.append(
                LessonHistorySession(
                    session_id=row["session_id"],
                    mode=mode,
                    completed_at=_iso(datetime.fromisoformat(row["completed_at"])),
                    question_count=row["question_count"],
                    correct_first_try=row["correct_first_try"],
                    correct_count=row["correct_count"],
                    gave_up_count=row["gave_up_count"],
                    hints_used=row["hints_used"],
                )
            )
        return history[:HISTORY_SESSION_LIMIT]

    def practice_days(
        self, learner_id: str, first: date, last: date, clock: LearnerClock
    ) -> list[date]:
        start, end = local_range_bounds(first, last, clock.timezone)
        instants: list[datetime] = []
        with self._connect() as connection:
            tables = self._tables(connection)
            if {"attempts", "learner_practice_sessions", "learner_checkpoint_sessions"} <= tables:
                instants += [
                    datetime.fromisoformat(row["created_at"])
                    for row in connection.execute(
                        """
                        select attempts.created_at from attempts
                        where attempts.session_id in (
                            select session_id from learner_practice_sessions
                            where learner_id = ?
                            union
                            select session_id from learner_checkpoint_sessions
                            where learner_id = ?
                        )
                        """,
                        (learner_id, learner_id),
                    )
                ]
            if "learner_lesson_section_progress" in tables:
                instants += [
                    datetime.fromisoformat(row["completed_at"])
                    for row in connection.execute(
                        """
                        select completed_at from learner_lesson_section_progress
                        where learner_id = ?
                        """,
                        (learner_id,),
                    )
                ]
        return local_days(
            (instant for instant in instants if start <= instant < end),
            clock.timezone,
            first,
            last,
        )
