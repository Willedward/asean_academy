"""Learner-progress repository boundary and local SQLite implementation."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Protocol

import psycopg
from psycopg.rows import dict_row

from .db import connect, transaction_setup


def _now() -> str:
    return datetime.now(UTC).isoformat()


class ProgressError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True, slots=True)
class LessonProgressRecord:
    learner_id: str
    lesson_key: str
    lesson_revision: int
    state: str
    question_count: int
    resolved_count: int
    correct_count: int
    gave_up_count: int
    eventual_correct_percentage: float
    checkpoint_passed: bool
    last_session_id: str | None
    started_at: str
    updated_at: str
    completed_at: str | None


@dataclass(frozen=True, slots=True)
class SessionProgressRecord:
    session_id: str
    learner_id: str
    lesson_key: str
    status: str
    question_count: int
    resolved_count: int
    correct_count: int
    gave_up_count: int
    updated_at: str


@dataclass(frozen=True, slots=True)
class CheckpointSessionRecord:
    session_id: str
    learner_id: str
    unit_key: str
    status: str
    question_count: int
    resolved_count: int
    correct_count: int
    incorrect_count: int
    percentage: float
    updated_at: str


class ProgressRepository(Protocol):
    def start_lesson(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> LessonProgressRecord: ...

    def attach_session(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        session_id: str,
        question_count: int,
    ) -> None: ...

    def session(
        self, learner_id: str, session_id: str
    ) -> SessionProgressRecord | None: ...

    def active_session(
        self,
        learner_id: str,
        lesson_key: str | None = None,
    ) -> SessionProgressRecord | None: ...

    def sync_session(
        self,
        learner_id: str,
        summary: dict,
        *,
        minimum_percentage: int,
    ) -> LessonProgressRecord: ...

    def attach_checkpoint_session(
        self,
        learner_id: str,
        unit_key: str,
        session_id: str,
        question_count: int,
    ) -> None: ...

    def checkpoint_session(
        self, learner_id: str, session_id: str
    ) -> CheckpointSessionRecord | None: ...

    def latest_checkpoint_session(
        self, learner_id: str, unit_key: str
    ) -> CheckpointSessionRecord | None: ...

    def latest_checkpoint_sessions(
        self, learner_id: str
    ) -> dict[str, CheckpointSessionRecord]: ...

    def sync_checkpoint(
        self,
        learner_id: str,
        summary: dict,
        *,
        lesson_keys: list[str],
        passing_percentage: int,
        policy_key: str,
    ) -> CheckpointSessionRecord: ...

    def lesson_progress(self, learner_id: str) -> list[LessonProgressRecord]: ...

    def set_section_completion(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        section_key: str,
        completed: bool,
    ) -> None: ...

    def completed_section_keys(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> list[str]: ...

    def unresolved_question_keys(self, learner_id: str) -> list[str]: ...

    def retry_schedule(self, learner_id: str) -> tuple[int, str | None]: ...

    def active_course_keys(self, learner_id: str) -> list[str]: ...


class SQLiteProgressRepository:
    """Local adapter; production PostgreSQL must implement the same behaviour."""

    def __init__(self, database: Path):
        self.database = Path(database)
        self.database.parent.mkdir(parents=True, exist_ok=True)
        self._initialize()

    def _connect(self):
        connection = sqlite3.connect(self.database, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("pragma foreign_keys = on")
        connection.execute("pragma busy_timeout = 10000")
        return connection

    def _initialize(self) -> None:
        with self._connect() as connection:
            connection.executescript(
                """
                pragma journal_mode = wal;

                create table if not exists learner_lesson_progress (
                    learner_id text not null,
                    lesson_key text not null,
                    lesson_revision integer not null,
                    state text not null check (
                        state in ('in_progress', 'practice_completed', 'proficient', 'mastered')
                    ),
                    question_count integer not null default 0,
                    resolved_count integer not null default 0,
                    correct_count integer not null default 0,
                    gave_up_count integer not null default 0,
                    eventual_correct_percentage real not null default 0,
                    checkpoint_passed integer not null default 0,
                    last_session_id text,
                    started_at text not null,
                    updated_at text not null,
                    completed_at text,
                    primary key (learner_id, lesson_key)
                );

                create table if not exists learner_lesson_section_progress (
                    learner_id text not null,
                    lesson_key text not null,
                    lesson_revision integer not null,
                    section_key text not null,
                    completed_at text not null,
                    primary key (
                        learner_id, lesson_key, lesson_revision, section_key
                    )
                );

                create index if not exists learner_section_progress_lesson_idx
                on learner_lesson_section_progress (
                    learner_id, lesson_key, lesson_revision, completed_at
                );

                create table if not exists learner_practice_sessions (
                    session_id text primary key,
                    learner_id text not null,
                    lesson_key text not null,
                    status text not null check (status in ('active', 'completed')),
                    question_count integer not null,
                    resolved_count integer not null default 0,
                    correct_count integer not null default 0,
                    gave_up_count integer not null default 0,
                    created_at text not null,
                    updated_at text not null
                );

                create index if not exists learner_active_session_idx
                on learner_practice_sessions (learner_id, status, updated_at desc);

                create table if not exists learner_checkpoint_sessions (
                    session_id text primary key,
                    learner_id text not null,
                    unit_key text not null,
                    status text not null check (status in ('active', 'completed')),
                    question_count integer not null,
                    resolved_count integer not null default 0,
                    correct_count integer not null default 0,
                    incorrect_count integer not null default 0,
                    created_at text not null,
                    updated_at text not null
                );

                create index if not exists learner_checkpoint_session_idx
                on learner_checkpoint_sessions (
                    learner_id, unit_key, status, updated_at desc
                );

                create table if not exists learner_mastery_events (
                    id text primary key,
                    learner_id text not null,
                    lesson_key text,
                    event_type text not null check (
                        event_type in (
                            'lesson_proficient', 'checkpoint_passed', 'lesson_mastered'
                        )
                    ),
                    source_session_id text not null,
                    evidence_json text not null,
                    created_at text not null,
                    unique (learner_id, event_type, source_session_id)
                );

                create trigger if not exists learner_mastery_events_no_update
                before update on learner_mastery_events
                begin
                    select raise(abort, 'mastery events are immutable');
                end;

                create trigger if not exists learner_mastery_events_no_delete
                before delete on learner_mastery_events
                begin
                    select raise(abort, 'mastery events are immutable');
                end;
                """
            )

    @staticmethod
    def _lesson(row) -> LessonProgressRecord:
        return LessonProgressRecord(
            learner_id=row["learner_id"],
            lesson_key=row["lesson_key"],
            lesson_revision=row["lesson_revision"],
            state=row["state"],
            question_count=row["question_count"],
            resolved_count=row["resolved_count"],
            correct_count=row["correct_count"],
            gave_up_count=row["gave_up_count"],
            eventual_correct_percentage=row["eventual_correct_percentage"],
            checkpoint_passed=bool(row["checkpoint_passed"]),
            last_session_id=row["last_session_id"],
            started_at=row["started_at"],
            updated_at=row["updated_at"],
            completed_at=row["completed_at"],
        )

    @staticmethod
    def _session(row) -> SessionProgressRecord:
        return SessionProgressRecord(
            session_id=row["session_id"],
            learner_id=row["learner_id"],
            lesson_key=row["lesson_key"],
            status=row["status"],
            question_count=row["question_count"],
            resolved_count=row["resolved_count"],
            correct_count=row["correct_count"],
            gave_up_count=row["gave_up_count"],
            updated_at=row["updated_at"],
        )

    def start_lesson(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> LessonProgressRecord:
        timestamp = _now()
        with self._connect() as connection:
            connection.execute(
                """
                insert into learner_lesson_progress (
                    learner_id, lesson_key, lesson_revision, state, started_at, updated_at
                ) values (?, ?, ?, 'in_progress', ?, ?)
                on conflict(learner_id, lesson_key) do update set
                    lesson_revision = excluded.lesson_revision,
                    updated_at = excluded.updated_at
                """,
                (learner_id, lesson_key, lesson_revision, timestamp, timestamp),
            )
            row = connection.execute(
                """
                select * from learner_lesson_progress
                where learner_id = ? and lesson_key = ?
                """,
                (learner_id, lesson_key),
            ).fetchone()
            return self._lesson(row)

    def attach_session(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        session_id: str,
        question_count: int,
    ) -> None:
        self.start_lesson(learner_id, lesson_key, lesson_revision)
        timestamp = _now()
        with self._connect() as connection:
            connection.execute(
                """
                insert into learner_practice_sessions (
                    session_id, learner_id, lesson_key, status, question_count,
                    created_at, updated_at
                ) values (?, ?, ?, 'active', ?, ?, ?)
                on conflict(session_id) do nothing
                """,
                (
                    session_id,
                    learner_id,
                    lesson_key,
                    question_count,
                    timestamp,
                    timestamp,
                ),
            )
            connection.execute(
                """
                update learner_lesson_progress
                set last_session_id = ?, updated_at = ?
                where learner_id = ? and lesson_key = ?
                """,
                (session_id, timestamp, learner_id, lesson_key),
            )

    def session(
        self, learner_id: str, session_id: str
    ) -> SessionProgressRecord | None:
        with self._connect() as connection:
            row = connection.execute(
                """
                select * from learner_practice_sessions
                where learner_id = ? and session_id = ?
                """,
                (learner_id, session_id),
            ).fetchone()
            return self._session(row) if row is not None else None

    def active_session(
        self,
        learner_id: str,
        lesson_key: str | None = None,
    ) -> SessionProgressRecord | None:
        query = """
            select * from learner_practice_sessions
            where learner_id = ? and status = 'active'
        """
        parameters: list[str] = [learner_id]
        if lesson_key is not None:
            query += " and lesson_key = ?"
            parameters.append(lesson_key)
        query += " order by updated_at desc limit 1"
        with self._connect() as connection:
            row = connection.execute(query, parameters).fetchone()
            return self._session(row) if row is not None else None

    def sync_session(
        self,
        learner_id: str,
        summary: dict,
        *,
        minimum_percentage: int,
    ) -> LessonProgressRecord:
        session_id = summary["session_id"]
        timestamp = _now()
        with self._connect() as connection:
            owner = connection.execute(
                """
                select * from learner_practice_sessions
                where session_id = ? and learner_id = ?
                """,
                (session_id, learner_id),
            ).fetchone()
            if owner is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The practice session is not linked to the local learner.",
                    404,
                )
            lesson_key = owner["lesson_key"]
            question_count = summary["question_count"]
            resolved_count = summary["resolved_count"]
            correct_count = summary["correct_count"]
            gave_up_count = summary["gave_up_count"]
            percentage = round(
                (100 * correct_count / question_count) if question_count else 0,
                2,
            )
            completed = summary["status"] == "completed"
            connection.execute(
                """
                update learner_practice_sessions
                set status = ?, question_count = ?, resolved_count = ?,
                    correct_count = ?, gave_up_count = ?, updated_at = ?
                where session_id = ?
                """,
                (
                    summary["status"],
                    question_count,
                    resolved_count,
                    correct_count,
                    gave_up_count,
                    timestamp,
                    session_id,
                ),
            )
            current = connection.execute(
                """
                select * from learner_lesson_progress
                where learner_id = ? and lesson_key = ?
                """,
                (learner_id, lesson_key),
            ).fetchone()
            if current is None:
                raise ProgressError(
                    "lesson_progress_missing",
                    "Lesson progress was not started for this session.",
                    409,
                )
            passed = (
                completed
                and percentage >= minimum_percentage
                and gave_up_count == 0
            )
            state = current["state"]
            if state != "mastered":
                if passed:
                    state = "proficient"
                elif completed and state != "proficient":
                    state = "practice_completed"
                elif state not in {"practice_completed", "proficient"}:
                    state = "in_progress"
            completed_at = timestamp if completed else current["completed_at"]
            connection.execute(
                """
                update learner_lesson_progress
                set state = ?, question_count = ?, resolved_count = ?,
                    correct_count = ?, gave_up_count = ?,
                    eventual_correct_percentage = ?, last_session_id = ?,
                    updated_at = ?, completed_at = ?
                where learner_id = ? and lesson_key = ?
                """,
                (
                    state,
                    question_count,
                    resolved_count,
                    correct_count,
                    gave_up_count,
                    percentage,
                    session_id,
                    timestamp,
                    completed_at,
                    learner_id,
                    lesson_key,
                ),
            )
            if state == "proficient" and current["state"] != "proficient":
                evidence = json.dumps(
                    {
                        "eventual_correct_percentage": percentage,
                        "gave_up_count": gave_up_count,
                        "minimum_percentage": minimum_percentage,
                    },
                    separators=(",", ":"),
                    sort_keys=True,
                )
                connection.execute(
                    """
                    insert or ignore into learner_mastery_events (
                        id, learner_id, lesson_key, event_type,
                        source_session_id, evidence_json, created_at
                    ) values (?, ?, ?, 'lesson_proficient', ?, ?, ?)
                    """,
                    (
                        f"{session_id}:lesson_proficient", learner_id, lesson_key,
                        session_id, evidence, timestamp,
                    ),
                )
            updated = connection.execute(
                """
                select * from learner_lesson_progress
                where learner_id = ? and lesson_key = ?
                """,
                (learner_id, lesson_key),
            ).fetchone()
            return self._lesson(updated)

    @staticmethod
    def _checkpoint(row) -> CheckpointSessionRecord:
        question_count = row["question_count"]
        correct_count = row["correct_count"]
        return CheckpointSessionRecord(
            session_id=row["session_id"],
            learner_id=row["learner_id"],
            unit_key=row["unit_key"],
            status=row["status"],
            question_count=question_count,
            resolved_count=row["resolved_count"],
            correct_count=correct_count,
            incorrect_count=row["incorrect_count"],
            percentage=round(
                (100 * correct_count / question_count) if question_count else 0, 2
            ),
            updated_at=row["updated_at"],
        )

    def attach_checkpoint_session(
        self,
        learner_id: str,
        unit_key: str,
        session_id: str,
        question_count: int,
    ) -> None:
        timestamp = _now()
        with self._connect() as connection:
            connection.execute(
                """
                insert into learner_checkpoint_sessions (
                    session_id, learner_id, unit_key, status, question_count,
                    created_at, updated_at
                ) values (?, ?, ?, 'active', ?, ?, ?)
                on conflict(session_id) do nothing
                """,
                (
                    session_id, learner_id, unit_key, question_count,
                    timestamp, timestamp,
                ),
            )

    def checkpoint_session(
        self, learner_id: str, session_id: str
    ) -> CheckpointSessionRecord | None:
        with self._connect() as connection:
            row = connection.execute(
                """
                select * from learner_checkpoint_sessions
                where learner_id = ? and session_id = ?
                """,
                (learner_id, session_id),
            ).fetchone()
        return self._checkpoint(row) if row is not None else None

    def latest_checkpoint_session(
        self, learner_id: str, unit_key: str
    ) -> CheckpointSessionRecord | None:
        with self._connect() as connection:
            row = connection.execute(
                """
                select * from learner_checkpoint_sessions
                where learner_id = ? and unit_key = ?
                order by updated_at desc limit 1
                """,
                (learner_id, unit_key),
            ).fetchone()
        return self._checkpoint(row) if row is not None else None

    def latest_checkpoint_sessions(
        self, learner_id: str
    ) -> dict[str, CheckpointSessionRecord]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select * from learner_checkpoint_sessions
                where learner_id = ?
                order by updated_at desc
                """,
                (learner_id,),
            ).fetchall()
        latest: dict[str, CheckpointSessionRecord] = {}
        for row in rows:
            latest.setdefault(row["unit_key"], self._checkpoint(row))
        return latest

    def sync_checkpoint(
        self,
        learner_id: str,
        summary: dict,
        *,
        lesson_keys: list[str],
        passing_percentage: int,
        policy_key: str,
    ) -> CheckpointSessionRecord:
        timestamp = _now()
        session_id = summary["session_id"]
        count = summary["question_count"]
        correct = summary["correct_count"]
        percentage = round((100 * correct / count) if count else 0, 2)
        completed = summary["status"] == "completed"
        passed = completed and percentage >= passing_percentage
        with self._connect() as connection:
            owner = connection.execute(
                """
                select * from learner_checkpoint_sessions
                where learner_id = ? and session_id = ?
                """,
                (learner_id, session_id),
            ).fetchone()
            if owner is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The checkpoint session is not linked to the local learner.",
                    404,
                )
            connection.execute(
                """
                update learner_checkpoint_sessions
                set status = ?, question_count = ?, resolved_count = ?,
                    correct_count = ?, incorrect_count = ?, updated_at = ?
                where session_id = ?
                """,
                (
                    summary["status"], count, summary["resolved_count"],
                    correct, summary.get("incorrect_count", 0), timestamp, session_id,
                ),
            )
            # No lesson keys (a staff check before any lesson) records no mastery.
            if passed and lesson_keys:
                placeholders = ",".join("?" for _ in lesson_keys)
                rows = connection.execute(
                    f"""
                    select lesson_key, state from learner_lesson_progress
                    where learner_id = ? and lesson_key in ({placeholders})
                    """,
                    [learner_id, *lesson_keys],
                ).fetchall()
                states = {row["lesson_key"]: row["state"] for row in rows}
                if set(states) != set(lesson_keys) or any(
                    state not in {"proficient", "mastered"} for state in states.values()
                ):
                    raise ProgressError(
                        "checkpoint_prerequisites_changed",
                        "Every lesson must remain proficient before checkpoint mastery is recorded.",
                        409,
                    )
                connection.execute(
                    f"""
                    update learner_lesson_progress
                    set state = 'mastered', checkpoint_passed = 1, updated_at = ?
                    where learner_id = ? and lesson_key in ({placeholders})
                    """,
                    [timestamp, learner_id, *lesson_keys],
                )
                evidence = json.dumps(
                    {
                        "policy_key": policy_key,
                        "passing_percentage": passing_percentage,
                        "achieved_percentage": percentage,
                        "question_count": count,
                        "lesson_keys": lesson_keys,
                    },
                    separators=(",", ":"),
                    sort_keys=True,
                )
                for event_type in ("checkpoint_passed", "lesson_mastered"):
                    connection.execute(
                        """
                        insert or ignore into learner_mastery_events (
                            id, learner_id, event_type, source_session_id,
                            evidence_json, created_at
                        ) values (?, ?, ?, ?, ?, ?)
                        """,
                        (
                            f"{session_id}:{event_type}", learner_id, event_type,
                            session_id, evidence, timestamp,
                        ),
                    )
            row = connection.execute(
                "select * from learner_checkpoint_sessions where session_id = ?",
                (session_id,),
            ).fetchone()
        return self._checkpoint(row)

    def lesson_progress(self, learner_id: str) -> list[LessonProgressRecord]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select * from learner_lesson_progress
                where learner_id = ?
                order by started_at, lesson_key
                """,
                (learner_id,),
            ).fetchall()
            return [self._lesson(row) for row in rows]

    def set_section_completion(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        section_key: str,
        completed: bool,
    ) -> None:
        with self._connect() as connection:
            if completed:
                connection.execute(
                    """
                    insert into learner_lesson_section_progress (
                        learner_id, lesson_key, lesson_revision, section_key, completed_at
                    ) values (?, ?, ?, ?, ?)
                    on conflict (
                        learner_id, lesson_key, lesson_revision, section_key
                    ) do update set completed_at = excluded.completed_at
                    """,
                    (learner_id, lesson_key, lesson_revision, section_key, _now()),
                )
            else:
                connection.execute(
                    """
                    delete from learner_lesson_section_progress
                    where learner_id = ? and lesson_key = ?
                      and lesson_revision = ? and section_key = ?
                    """,
                    (learner_id, lesson_key, lesson_revision, section_key),
                )

    def completed_section_keys(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> list[str]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select section_key from learner_lesson_section_progress
                where learner_id = ? and lesson_key = ? and lesson_revision = ?
                order by completed_at, section_key
                """,
                (learner_id, lesson_key, lesson_revision),
            ).fetchall()
        return [row["section_key"] for row in rows]

    def unresolved_question_keys(self, learner_id: str) -> list[str]:
        del learner_id  # The local adapter has exactly one development learner.
        with self._connect() as connection:
            try:
                rows = connection.execute(
                    """
                    select question_key from question_progress
                    where state in ('queued_for_retry', 'gave_up')
                    order by question_key
                    """
                ).fetchall()
            except sqlite3.OperationalError as exc:
                if "no such table: question_progress" not in str(exc):
                    raise
                return []
        return [row["question_key"] for row in rows]

    def active_course_keys(self, learner_id: str) -> list[str]:
        """The local SQLite learner has no enrolments; the service then uses every course."""
        return []

    def retry_schedule(self, learner_id: str) -> tuple[int, str | None]:
        keys = self.unresolved_question_keys(learner_id)
        return len(keys), None


def _iso(value) -> str | None:
    if value is None:
        return None
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


class PostgresProgressRepository:
    """PostgreSQL progress adapter with explicit learner ownership on every query."""

    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        )

    @staticmethod
    def _set_identity(connection, learner_id: str) -> None:
        # Once per transaction: on a shared request connection the lock and claim are held.
        if transaction_setup(connection, "curriculum_lock", learner_id):
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                               (f"curriculum:{learner_id}",))
        if transaction_setup(connection, "claim.sub", learner_id):
            connection.execute(
                "select set_config('request.jwt.claim.sub', %s, true)",
                (learner_id,),
            )

    @staticmethod
    def _lesson(row) -> LessonProgressRecord:
        return LessonProgressRecord(
            learner_id=str(row["learner_id"]),
            lesson_key=row["lesson_key"],
            lesson_revision=row["lesson_revision"],
            state=row["state"],
            question_count=row["question_count"],
            resolved_count=row["resolved_count"],
            correct_count=row["correct_count"],
            gave_up_count=row["gave_up_count"],
            eventual_correct_percentage=float(row["eventual_correct_percentage"]),
            checkpoint_passed=row["checkpoint_passed"],
            last_session_id=(
                str(row["last_session_id"]) if row["last_session_id"] else None
            ),
            started_at=_iso(row["started_at"]),
            updated_at=_iso(row["updated_at"]),
            completed_at=_iso(row["completed_at"]),
        )

    @staticmethod
    def _session(row) -> SessionProgressRecord:
        return SessionProgressRecord(
            session_id=str(row["session_id"]),
            learner_id=str(row["learner_id"]),
            lesson_key=row["lesson_key"],
            status=row["status"],
            question_count=row["question_count"],
            resolved_count=row["resolved_count"],
            correct_count=row["correct_count"],
            gave_up_count=row["gave_up_count"],
            updated_at=_iso(row["updated_at"]),
        )

    @staticmethod
    def _checkpoint(row) -> CheckpointSessionRecord:
        question_count = row["question_count"]
        correct_count = row["correct_count"]
        return CheckpointSessionRecord(
            session_id=str(row["session_id"]),
            learner_id=str(row["learner_id"]),
            unit_key=row["unit_key"],
            status=row["status"],
            question_count=question_count,
            resolved_count=row["resolved_count"],
            correct_count=correct_count,
            incorrect_count=row["incorrect_count"],
            percentage=round(
                (100 * correct_count / question_count) if question_count else 0, 2
            ),
            updated_at=_iso(row["updated_at"]),
        )

    @staticmethod
    def _lesson_identity(connection, lesson_key: str, revision: int):
        row = connection.execute(
            """
            select course_lessons.id as lesson_id, lesson_versions.id as lesson_version_id
            from course_lessons
            join lesson_versions on lesson_versions.lesson_id = course_lessons.id
            where course_lessons.lesson_key = %s and lesson_versions.revision = %s
            """,
            (lesson_key, revision),
        ).fetchone()
        if row is None:
            raise ProgressError(
                "lesson_not_imported",
                "The requested lesson revision has not been imported into PostgreSQL.",
                503,
            )
        return row

    @staticmethod
    def _section_identity(
        connection,
        lesson_key: str,
        revision: int,
        section_key: str,
    ):
        row = connection.execute(
            """
            select sections.id as section_id
            from lesson_sections sections
            join lesson_versions versions on versions.id = sections.lesson_version_id
            join course_lessons lessons on lessons.id = versions.lesson_id
            where lessons.lesson_key = %s
              and versions.revision = %s
              and sections.section_key = %s
            """,
            (lesson_key, revision, section_key),
        ).fetchone()
        if row is None:
            raise ProgressError(
                "lesson_section_not_imported",
                "The requested lesson section has not been imported into PostgreSQL.",
                503,
            )
        return row

    @staticmethod
    def _lesson_query() -> str:
        return """
            select
                progress.student_id as learner_id,
                lessons.lesson_key,
                versions.revision as lesson_revision,
                progress.state::text as state,
                progress.question_count,
                progress.resolved_count,
                progress.correct_count,
                progress.gave_up_count,
                progress.eventual_correct_percentage,
                progress.checkpoint_passed,
                progress.last_practice_session_id as last_session_id,
                progress.started_at,
                progress.updated_at,
                progress.completed_at
            from learner_lesson_progress progress
            join course_lessons lessons on lessons.id = progress.lesson_id
            join lesson_versions versions on versions.id = progress.lesson_version_id
        """

    @staticmethod
    def _session_query() -> str:
        return """
            select
                sessions.id as session_id,
                sessions.student_id as learner_id,
                sessions.scope->>'lesson_key' as lesson_key,
                sessions.status::text as status,
                sessions.requested_question_count as question_count,
                count(questions.id) filter (where questions.status <> 'pending')::integer
                    as resolved_count,
                count(questions.id) filter (where questions.status = 'correct')::integer
                    as correct_count,
                count(questions.id) filter (where questions.status = 'gave_up')::integer
                    as gave_up_count,
                coalesce(sessions.completed_at, sessions.created_at) as updated_at
            from practice_sessions sessions
            left join session_questions questions
                on questions.practice_session_id = sessions.id
        """

    @staticmethod
    def _checkpoint_query() -> str:
        return """
            select
                sessions.id as session_id,
                sessions.student_id as learner_id,
                sessions.scope->>'unit_key' as unit_key,
                sessions.status::text as status,
                sessions.requested_question_count as question_count,
                count(questions.id) filter (where questions.status <> 'pending')::integer
                    as resolved_count,
                count(questions.id) filter (where questions.status = 'correct')::integer
                    as correct_count,
                count(questions.id) filter (where questions.status = 'incorrect')::integer
                    as incorrect_count,
                coalesce(sessions.completed_at, sessions.created_at) as updated_at
            from practice_sessions sessions
            left join session_questions questions
                on questions.practice_session_id = sessions.id
        """

    def start_lesson(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> LessonProgressRecord:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            identity = self._lesson_identity(connection, lesson_key, lesson_revision)
            permitted = connection.execute("""
                select 1 from course_enrolments e
                join unit_versions u on u.course_version_id=e.course_version_id
                join unit_version_lessons m on m.unit_version_id=u.id
                where e.student_id=%s and e.status='active' and m.lesson_version_id=%s
            """, (learner_id, identity["lesson_version_id"])).fetchone()
            if permitted is None:
                raise ProgressError("course_revision_update_required",
                                    "An administrator must update your course enrolment before starting this lesson.", 409)
            connection.execute(
                """
                insert into learner_lesson_progress (
                    student_id, lesson_id, lesson_version_id, state
                ) values (%s, %s, %s, 'in_progress')
                on conflict (student_id, lesson_id) do update set
                    lesson_version_id = excluded.lesson_version_id,
                    updated_at = now()
                """,
                (learner_id, identity["lesson_id"], identity["lesson_version_id"]),
            )
            row = connection.execute(
                self._lesson_query()
                + " where progress.student_id = %s and progress.lesson_id = %s",
                (learner_id, identity["lesson_id"]),
            ).fetchone()
            return self._lesson(row)

    def attach_session(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        session_id: str,
        question_count: int,
    ) -> None:
        self.start_lesson(learner_id, lesson_key, lesson_revision)
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            owned = connection.execute(
                """
                select id from practice_sessions
                where id = %s and student_id = %s and scope->>'lesson_key' = %s
                """,
                (session_id, learner_id, lesson_key),
            ).fetchone()
            if owned is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The practice session does not belong to this learner.",
                    404,
                )
            connection.execute(
                """
                update learner_lesson_progress progress
                set last_practice_session_id = %s,
                    question_count = %s,
                    updated_at = now()
                from course_lessons lessons
                where progress.lesson_id = lessons.id
                  and progress.student_id = %s
                  and lessons.lesson_key = %s
                """,
                (session_id, question_count, learner_id, lesson_key),
            )

    def session(
        self, learner_id: str, session_id: str
    ) -> SessionProgressRecord | None:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            row = connection.execute(
                self._session_query()
                + """
                  where sessions.student_id = %s and sessions.id = %s
                    and sessions.scope ? 'lesson_key'
                  group by sessions.id
                """,
                (learner_id, session_id),
            ).fetchone()
            return self._session(row) if row else None

    def active_session(
        self,
        learner_id: str,
        lesson_key: str | None = None,
    ) -> SessionProgressRecord | None:
        conditions = [
            "sessions.student_id = %s",
            "sessions.status = 'active'",
            "sessions.scope ? 'lesson_key'",
        ]
        parameters: list[str] = [learner_id]
        if lesson_key is not None:
            conditions.append("sessions.scope->>'lesson_key' = %s")
            parameters.append(lesson_key)
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            row = connection.execute(
                self._session_query()
                + " where "
                + " and ".join(conditions)
                + " group by sessions.id order by sessions.created_at desc limit 1",
                parameters,
            ).fetchone()
            return self._session(row) if row else None

    def sync_session(
        self,
        learner_id: str,
        summary: dict,
        *,
        minimum_percentage: int,
    ) -> LessonProgressRecord:
        session_id = summary["session_id"]
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            session = connection.execute(
                """
                select id, scope->>'lesson_key' as lesson_key
                from practice_sessions
                where id = %s and student_id = %s
                for update
                """,
                (session_id, learner_id),
            ).fetchone()
            if session is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The practice session does not belong to this learner.",
                    404,
                )
            current = connection.execute(
                self._lesson_query()
                + """
                  where progress.student_id = %s and lessons.lesson_key = %s
                  for update of progress
                """,
                (learner_id, session["lesson_key"]),
            ).fetchone()
            if current is None:
                raise ProgressError(
                    "lesson_progress_missing",
                    "Lesson progress was not started for this session.",
                    409,
                )
            count = summary["question_count"]
            correct = summary["correct_count"]
            gave_up = summary["gave_up_count"]
            percentage = round((100 * correct / count) if count else 0, 2)
            completed = summary["status"] == "completed"
            passed = completed and percentage >= minimum_percentage and gave_up == 0
            state = current["state"]
            if state != "mastered":
                if passed:
                    state = "proficient"
                elif completed and state != "proficient":
                    state = "practice_completed"
                elif state not in {"practice_completed", "proficient"}:
                    state = "in_progress"
            row = connection.execute(
                """
                update learner_lesson_progress progress
                set state = %s,
                    question_count = %s,
                    resolved_count = %s,
                    correct_count = %s,
                    gave_up_count = %s,
                    eventual_correct_percentage = %s,
                    last_practice_session_id = %s,
                    updated_at = now(),
                    completed_at = case when %s then coalesce(completed_at, now()) else completed_at end
                from course_lessons lessons
                where progress.lesson_id = lessons.id
                  and progress.student_id = %s
                  and lessons.lesson_key = %s
                returning
                    progress.lesson_id,
                    progress.student_id as learner_id,
                    lessons.lesson_key,
                    progress.state::text as state,
                    progress.question_count,
                    progress.resolved_count,
                    progress.correct_count,
                    progress.gave_up_count,
                    progress.eventual_correct_percentage,
                    progress.checkpoint_passed,
                    progress.last_practice_session_id as last_session_id,
                    progress.started_at,
                    progress.updated_at,
                    progress.completed_at
                """,
                (
                    state,
                    count,
                    summary["resolved_count"],
                    correct,
                    gave_up,
                    percentage,
                    session_id,
                    completed,
                    learner_id,
                    session["lesson_key"],
                ),
            ).fetchone()
            if state == "proficient" and current["state"] != "proficient":
                connection.execute(
                    """
                    insert into mastery_events (
                        student_id, lesson_id, event_type, source_practice_session_id,
                        evidence
                    )
                    values (%s, %s, 'lesson_proficient', %s, %s::jsonb)
                    on conflict (student_id, event_type, source_practice_session_id)
                    do nothing
                    """,
                    (
                        learner_id,
                        row["lesson_id"],
                        session_id,
                        psycopg.types.json.Jsonb(
                            {
                                "eventual_correct_percentage": percentage,
                                "gave_up_count": gave_up,
                                "minimum_percentage": minimum_percentage,
                            }
                        ),
                    ),
                )
            # The update does not change the lesson version, so the revision read under the
            # row lock above still holds; no second read of the progress row is needed.
            return self._lesson({**row, "lesson_revision": current["lesson_revision"]})

    def attach_checkpoint_session(
        self,
        learner_id: str,
        unit_key: str,
        session_id: str,
        question_count: int,
    ) -> None:
        del question_count
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            owned = connection.execute(
                """
                select id from practice_sessions
                where id = %s and student_id = %s
                  and scope->>'unit_key' = %s
                  and scope->>'mode' = 'checkpoint'
                """,
                (session_id, learner_id, unit_key),
            ).fetchone()
            if owned is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The checkpoint session does not belong to this learner.",
                    404,
                )

    def checkpoint_session(
        self, learner_id: str, session_id: str
    ) -> CheckpointSessionRecord | None:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            row = connection.execute(
                self._checkpoint_query()
                + """
                  where sessions.student_id = %s and sessions.id = %s
                    and sessions.scope->>'mode' = 'checkpoint'
                  group by sessions.id
                """,
                (learner_id, session_id),
            ).fetchone()
        return self._checkpoint(row) if row else None

    def latest_checkpoint_session(
        self, learner_id: str, unit_key: str
    ) -> CheckpointSessionRecord | None:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            row = connection.execute(
                self._checkpoint_query()
                + """
                  where sessions.student_id = %s
                    and sessions.scope->>'unit_key' = %s
                    and sessions.scope->>'mode' = 'checkpoint'
                  group by sessions.id
                  order by sessions.created_at desc limit 1
                """,
                (learner_id, unit_key),
            ).fetchone()
        return self._checkpoint(row) if row else None

    def latest_checkpoint_sessions(
        self, learner_id: str
    ) -> dict[str, CheckpointSessionRecord]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                self._checkpoint_query()
                + """
                  where sessions.student_id = %s
                    and sessions.scope->>'mode' = 'checkpoint'
                  group by sessions.id
                  order by sessions.created_at desc
                """,
                (learner_id,),
            ).fetchall()
        latest: dict[str, CheckpointSessionRecord] = {}
        for row in rows:
            latest.setdefault(row["unit_key"], self._checkpoint(row))
        return latest

    def sync_checkpoint(
        self,
        learner_id: str,
        summary: dict,
        *,
        lesson_keys: list[str],
        passing_percentage: int,
        policy_key: str,
    ) -> CheckpointSessionRecord:
        session_id = summary["session_id"]
        count = summary["question_count"]
        correct = summary["correct_count"]
        percentage = round((100 * correct / count) if count else 0, 2)
        completed = summary["status"] == "completed"
        passed = completed and percentage >= passing_percentage
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            session = connection.execute(
                """
                select id, scope->>'unit_key' as unit_key
                from practice_sessions
                where id = %s and student_id = %s
                  and scope->>'mode' = 'checkpoint'
                for update
                """,
                (session_id, learner_id),
            ).fetchone()
            if session is None:
                raise ProgressError(
                    "practice_session_not_owned",
                    "The checkpoint session does not belong to this learner.",
                    404,
                )
            # No lesson keys (a staff check before any lesson) records no mastery.
            if passed and lesson_keys:
                progress_rows = connection.execute(
                    """
                    select progress.lesson_id, lessons.lesson_key, progress.state::text as state
                    from learner_lesson_progress progress
                    join course_lessons lessons on lessons.id = progress.lesson_id
                    where progress.student_id = %s and lessons.lesson_key = any(%s)
                    for update of progress
                    """,
                    (learner_id, lesson_keys),
                ).fetchall()
                states = {row["lesson_key"]: row["state"] for row in progress_rows}
                if set(states) != set(lesson_keys) or any(
                    state not in {"proficient", "mastered"} for state in states.values()
                ):
                    raise ProgressError(
                        "checkpoint_prerequisites_changed",
                        "Every lesson must remain proficient before checkpoint mastery is recorded.",
                        409,
                    )
                connection.execute(
                    """
                    update learner_lesson_progress progress
                    set state = 'mastered', checkpoint_passed = true, updated_at = now()
                    from course_lessons lessons
                    where progress.lesson_id = lessons.id
                      and progress.student_id = %s
                      and lessons.lesson_key = any(%s)
                    """,
                    (learner_id, lesson_keys),
                )
                evidence = psycopg.types.json.Jsonb(
                    {
                        "unit_key": session["unit_key"],
                        "policy_key": policy_key,
                        "passing_percentage": passing_percentage,
                        "achieved_percentage": percentage,
                        "question_count": count,
                        "lesson_keys": lesson_keys,
                    }
                )
                for event_type in ("checkpoint_passed", "lesson_mastered"):
                    connection.execute(
                        """
                        insert into mastery_events (
                            student_id, event_type, source_practice_session_id, evidence
                        ) values (%s, %s, %s, %s::jsonb)
                        on conflict (student_id, event_type, source_practice_session_id)
                        do nothing
                        """,
                        (learner_id, event_type, session_id, evidence),
                    )
        record = self.checkpoint_session(learner_id, session_id)
        assert record is not None
        return record

    def lesson_progress(self, learner_id: str) -> list[LessonProgressRecord]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                self._lesson_query()
                + " where progress.student_id = %s order by progress.started_at, lessons.lesson_key",
                (learner_id,),
            ).fetchall()
            return [self._lesson(row) for row in rows]

    def set_section_completion(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
        section_key: str,
        completed: bool,
    ) -> None:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            section = self._section_identity(
                connection,
                lesson_key,
                lesson_revision,
                section_key,
            )
            if completed:
                connection.execute(
                    """
                    insert into learner_lesson_section_progress (
                        student_id, lesson_section_id, completed_at
                    ) values (%s, %s, now())
                    on conflict (student_id, lesson_section_id)
                    do update set completed_at = excluded.completed_at
                    """,
                    (learner_id, section["section_id"]),
                )
            else:
                connection.execute(
                    """
                    delete from learner_lesson_section_progress
                    where student_id = %s and lesson_section_id = %s
                    """,
                    (learner_id, section["section_id"]),
                )

    def completed_section_keys(
        self,
        learner_id: str,
        lesson_key: str,
        lesson_revision: int,
    ) -> list[str]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                """
                select sections.section_key
                from learner_lesson_section_progress progress
                join lesson_sections sections
                  on sections.id = progress.lesson_section_id
                join lesson_versions versions
                  on versions.id = sections.lesson_version_id
                join course_lessons lessons on lessons.id = versions.lesson_id
                where progress.student_id = %s
                  and lessons.lesson_key = %s
                  and versions.revision = %s
                order by progress.completed_at, sections.section_key
                """,
                (learner_id, lesson_key, lesson_revision),
            ).fetchall()
        return [row["section_key"] for row in rows]

    def unresolved_question_keys(self, learner_id: str) -> list[str]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                """
                select questions.stable_key
                from question_progress progress
                join math_questions questions on questions.id = progress.question_id
                where progress.student_id = %s
                  and progress.state in ('queued_for_retry', 'gave_up')
                  and progress.due_at <= now()
                order by progress.due_at, questions.stable_key
                """,
                (learner_id,),
            ).fetchall()
        return [row["stable_key"] for row in rows]

    def active_course_keys(self, learner_id: str) -> list[str]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            rows = connection.execute(
                """
                select courses.course_key
                from course_enrolments enrolments
                join courses on courses.id = enrolments.course_id
                where enrolments.student_id = %s and enrolments.status = 'active'
                """,
                (learner_id,),
            ).fetchall()
        return [row["course_key"] for row in rows]

    def retry_schedule(self, learner_id: str) -> tuple[int, str | None]:
        with self._connect() as connection:
            self._set_identity(connection, learner_id)
            row = connection.execute(
                """
                select count(*)::integer as scheduled_count, min(due_at) as next_due_at
                from question_progress
                where student_id = %s
                  and state in ('queued_for_retry', 'gave_up')
                  and due_at is not null
                """,
                (learner_id,),
            ).fetchone()
        return row["scheduled_count"], _iso(row["next_due_at"])
