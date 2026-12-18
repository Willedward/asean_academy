"""PostgreSQL reader for the learner's spaced-review queue.

Every query is bound to one learner and returns review state only. Question content is
never selected here; titles and placement come from the serving catalogue.
"""

from __future__ import annotations

from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from datetime import datetime

from psycopg.rows import dict_row

from .db import connect
from .postgres_practice import PostgresPracticeEngine
from .review_queue import ReviewQueueRecord, ReviewQueueTotals

_QUEUED = "progress.state in ('queued_for_retry', 'gave_up') and progress.due_at is not null"
# Cleared means the question climbed every step of the ladder with clean reviews.
_CLEARED = (
    "progress.state = 'correct' and progress.review_stage >= 3"
    " and progress.last_resolution = 'clean_correct'"
)
_CLEARED_AT = "coalesce(progress.last_attempted_at, progress.updated_at)"
_COLUMNS = f"""
    select questions.stable_key as question_key,
           ({_QUEUED}) as queued,
           progress.due_at,
           progress.interval_days,
           progress.review_stage,
           progress.last_resolution::text as last_resolution,
           {_CLEARED_AT} as cleared_at
    from question_progress progress
    join math_questions questions on questions.id = progress.question_id
    where progress.student_id = %s
      and questions.stable_key = any(%s)
"""


class PostgresReviewQueueReader:
    def __init__(self, connection, learner_id: str):
        self.connection = connection
        self.learner_id = learner_id

    def server_time(self) -> datetime:
        # now() is the transaction start, so every query in this read shares one instant.
        return self.connection.execute("select now() as server_time").fetchone()["server_time"]

    def active_course_keys(self) -> list[str]:
        rows = self.connection.execute(
            """
            select courses.course_key
            from course_enrolments enrolments
            join courses on courses.id = enrolments.course_id
            where enrolments.student_id = %s and enrolments.status = 'active'
            """,
            (self.learner_id,),
        ).fetchall()
        return [row["course_key"] for row in rows]

    def remaining_today(self) -> int:
        # The engine owns the daily cap; asking it keeps the number shown and the number
        # enforced identical. It reads only learner_id from its first argument.
        return PostgresPracticeEngine._daily_retry_capacity(self, self.connection)

    def totals(self, question_keys: Sequence[str]) -> ReviewQueueTotals:
        row = self.connection.execute(
            f"""
            select
                count(*) filter (where {_QUEUED} and progress.due_at <= now())::integer as due,
                count(*) filter (where {_QUEUED} and progress.due_at > now())::integer
                    as scheduled,
                count(*) filter (where {_CLEARED})::integer as cleared,
                min(progress.due_at) filter (where {_QUEUED} and progress.due_at > now())
                    as next_due_at
            from question_progress progress
            join math_questions questions on questions.id = progress.question_id
            where progress.student_id = %s
              and questions.stable_key = any(%s)
            """,
            (self.learner_id, list(question_keys)),
        ).fetchone()
        return ReviewQueueTotals(
            due=row["due"],
            scheduled=row["scheduled"],
            cleared=row["cleared"],
            next_due_at=row["next_due_at"],
        )

    def page(
        self,
        question_keys: Sequence[str],
        *,
        state: str | None,
        limit: int,
        after: tuple[datetime, str] | None,
    ) -> list[ReviewQueueRecord]:
        parameters: list = [self.learner_id, list(question_keys)]
        if state == "cleared":
            condition = _CLEARED
            position = f"({_CLEARED_AT}, questions.stable_key)"
            comparison, order = "<", f"{_CLEARED_AT} desc, questions.stable_key desc"
        else:
            condition = _QUEUED
            if state == "due":
                condition += " and progress.due_at <= now()"
            elif state == "scheduled":
                condition += " and progress.due_at > now()"
            position = "(progress.due_at, questions.stable_key)"
            comparison, order = ">", "progress.due_at, questions.stable_key"
        keyset = ""
        if after is not None:
            keyset = f"and {position} {comparison} (%s::timestamptz, %s)"
            parameters.extend(after)
        parameters.append(limit)
        rows = self.connection.execute(
            f"{_COLUMNS} and {condition} {keyset} order by {order} limit %s",
            parameters,
        ).fetchall()
        return [
            ReviewQueueRecord(
                question_key=row["question_key"],
                queued=row["queued"],
                due_at=row["due_at"],
                interval_days=row["interval_days"],
                review_stage=row["review_stage"],
                last_resolution=row["last_resolution"],
                cleared_at=row["cleared_at"],
            )
            for row in rows
        ]


class PostgresReviewQueueRepository:
    """Read-only PostgreSQL adapter with explicit learner ownership on every query."""

    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    @contextmanager
    def reader(self, learner_id: str) -> Iterator[PostgresReviewQueueReader]:
        with self._connect() as connection:
            # One read-only transaction: a queue read can never change review state.
            connection.execute("set transaction read only")
            connection.execute(
                "select set_config('request.jwt.claim.sub', %s, true)",
                (learner_id,),
            )
            yield PostgresReviewQueueReader(connection, learner_id)
