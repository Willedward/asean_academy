"""Storage for Words progress: in memory for local development and tests, PostgreSQL otherwise.

Both run one change at a time per learner and list: read the learner's day and rows, let the service decide,
then write the one changed row.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import asdict
from datetime import UTC, date, datetime
from threading import Lock
from typing import Protocol, TypeVar
from uuid import UUID
from zoneinfo import ZoneInfo

from psycopg.rows import dict_row

from .db import connect
from .english_words import WordProgress
from .learner_clock import DEFAULT_LEARNER_TIMEZONE, clock_from_connection, valid_timezone

T = TypeVar("T")
# change(today, rows) -> (the row to save or None, the result)
Change = Callable[[date, dict[str, WordProgress]], tuple[WordProgress | None, T]]

_COLUMNS = (
    "word_id", "step", "learned_on", "ladder_from", "due_on", "last_answered_on", "last_correct",
    "reviews_correct", "reviews_wrong",
)


class WordProgressRepository(Protocol):
    def read(self, learner_id: str, list_key: str) -> tuple[date, dict[str, WordProgress]]: ...
    def change(self, learner_id: str, list_key: str, change: Change[T]) -> T: ...


class InMemoryWordProgressRepository:
    def __init__(self, today: Callable[[], date] | None = None, timezone: str = DEFAULT_LEARNER_TIMEZONE):
        zone = ZoneInfo(valid_timezone(timezone))
        self.today = today or (lambda: datetime.now(UTC).astimezone(zone).date())
        self.rows: dict[tuple[str, str], dict[str, WordProgress]] = {}
        self.lock = Lock()

    def read(self, learner_id: str, list_key: str) -> tuple[date, dict[str, WordProgress]]:
        with self.lock:
            return self.today(), dict(self.rows.get((learner_id, list_key), {}))

    def change(self, learner_id: str, list_key: str, change: Change[T]) -> T:
        with self.lock:
            rows = self.rows.setdefault((learner_id, list_key), {})
            saved, result = change(self.today(), dict(rows))
            if saved is not None:
                rows[saved.word_id] = saved
            return result


def _progress(row: dict) -> WordProgress:
    return WordProgress(**{name: row[name] for name in _COLUMNS})


class PostgresWordProgressRepository:
    """Every statement is scoped to the authenticated learner's own rows."""

    def __init__(self, database_url: str, default_timezone: str = DEFAULT_LEARNER_TIMEZONE):
        self.database_url = database_url
        self.default_timezone = valid_timezone(default_timezone)

    def _connect(self):
        return connect(self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)

    def _rows(self, connection, student_id: UUID, list_key: str) -> dict[str, WordProgress]:
        rows = connection.execute(
            f"select {', '.join(_COLUMNS)} from english_word_progress where student_id = %s and list_key = %s",
            (student_id, list_key),
        ).fetchall()
        return {row["word_id"]: _progress(row) for row in rows}

    def read(self, learner_id: str, list_key: str) -> tuple[date, dict[str, WordProgress]]:
        student_id = UUID(str(learner_id))
        with self._connect() as connection:
            today = clock_from_connection(connection, learner_id, self.default_timezone)["local_date"]
            return today, self._rows(connection, student_id, list_key)

    def change(self, learner_id: str, list_key: str, change: Change[T]) -> T:
        student_id = UUID(str(learner_id))
        with self._connect() as connection, connection.transaction():
            # One answer at a time per learner and list, so two taps cannot both use the same slot.
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                (f"english_word_progress:{student_id}:{list_key}",),
            )
            today = clock_from_connection(connection, learner_id, self.default_timezone)["local_date"]
            saved, result = change(today, self._rows(connection, student_id, list_key))
            if saved is not None:
                values = asdict(saved)
                connection.execute(
                    f"""
                    insert into english_word_progress (student_id, list_key, {', '.join(_COLUMNS)})
                    values (%(student_id)s, %(list_key)s, {', '.join(f'%({name})s' for name in _COLUMNS)})
                    on conflict (student_id, list_key, word_id) do update set
                        {', '.join(f'{name} = excluded.{name}' for name in _COLUMNS if name != 'word_id')},
                        updated_at = clock_timestamp()
                    """,
                    {**values, "student_id": student_id, "list_key": list_key},
                )
            return result
