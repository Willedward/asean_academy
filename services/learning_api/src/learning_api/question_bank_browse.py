"""Browse the Mathematics question bank: topics, filters, search, saved questions (25 Dec 2026).

Read-only over content. The catalogue supplies titles and placement (the review queue's
placement rule, so a question sits under the same topic and lesson everywhere); the
repository supplies the learner's own state: how each question went and which they saved.

What is in the bank: questions of the learner's active courses that sit in a lesson
practice pool, and that the practice engine can serve. Unit checkpoint questions stay
out, so a checkpoint is never seen in advance, and so do the Mixed problems islands,
which unlock only at the end of a level. Adaptive reserve questions stay out too: they
are kept unseen for adaptive practice and for mocks to borrow.

The free plan follows paid_access: questions of a lesson that is not a free first lesson
are listed but locked, and a practice set that holds one is refused with the usual
plan_upgrade_required. Answers and worked solutions are never listed; a question opens
in a normal practice session and the free plan's weekly worked-solution limit applies there.
"""

from __future__ import annotations

import re
import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from threading import Lock
from typing import Protocol
from uuid import UUID

from psycopg.rows import dict_row

from .course_catalogue import CourseCatalogue
from .db import connect
from .question_bank_browse_contracts import (
    PRACTICE_SET_LIMIT,
    BankTab,
    CalculatorFilter,
    DifficultyBand,
    QuestionProgress,
)
from .review_queue import _placements

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 50
MAX_SEARCH_LENGTH = 80

# The five difficulty levels (question_bank/difficulty.py) shown as three words.
DIFFICULTY_BANDS: dict[DifficultyBand, frozenset[int]] = {
    "easy": frozenset({1, 2}),
    "medium": frozenset({3}),
    "hard": frozenset({4, 5}),
}


def difficulty_band(level: int) -> DifficultyBand:
    return next(band for band, levels in DIFFICULTY_BANDS.items() if level in levels)


def progress_from(
    state: str | None,
    attempts: int,
    incorrect: int,
    correct: int = 0,
    last_resolution: str | None = None,
) -> QuestionProgress:
    """One question's state for the bank, from question_progress.

    missed: the latest result was wrong or the answer was shown, and it is not answered right since.
    correct: the latest result was right, with or without help.
    PostgreSQL keeps last_resolution (a give-up is queued for retry there); the local SQLite engine does
    not, but it marks a give-up as gave_up.
    """
    if state is None or (state == "unseen" and attempts == 0):
        return "not_tried"
    if state == "correct":
        return "correct"
    if state == "gave_up" or last_resolution in {"gave_up", "checkpoint_incorrect", "incorrect"}:
        return "missed"
    if last_resolution in {"clean_correct", "assisted_correct"}:
        return "correct"
    if state == "attempting":
        return "missed" if incorrect > 0 else "tried"
    if state == "queued_for_retry":
        return "correct" if correct > 0 else "missed"
    return "tried"


class QuestionBankError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True, slots=True)
class BankEntry:
    question_key: str
    revision: int
    title: str
    difficulty: int
    calculator_allowed: bool
    total_marks: int
    course_key: str
    level: int
    unit_key: str
    unit_position: int
    topic_title: str
    lesson_key: str
    lesson_position: int
    lesson_title: str
    search_text: str


class QuestionBankRepository(Protocol):
    def progress(
        self, learner_id: str, question_keys: Iterable[str]
    ) -> dict[str, QuestionProgress]: ...

    def saved(self, learner_id: str) -> set[str]: ...

    def set_saved(self, learner_id: str, question_key: str, saved: bool) -> None: ...


# The snapshot is held in the value so an id() is never reused by a new snapshot.
_ENTRY_CACHE: dict[tuple[int, frozenset[str]], tuple[object, list[BankEntry]]] = {}
_ENTRY_CACHE_LOCK = Lock()


def bank_entries(catalogue: CourseCatalogue, servable_keys: set[str]) -> list[BankEntry]:
    """Every browsable question of every course, in course, unit, lesson and difficulty order.

    Cached per catalogue snapshot: a content sync swaps the reports object, which changes the key."""

    snapshot = catalogue.reports
    cache_key = (id(snapshot), frozenset(servable_keys))
    with _ENTRY_CACHE_LOCK:
        cached = _ENTRY_CACHE.get(cache_key)
    if cached is not None and cached[0] is snapshot:
        return cached[1]
    entries = _build_entries(list(snapshot.values()), servable_keys)
    with _ENTRY_CACHE_LOCK:
        if len(_ENTRY_CACHE) > 8:
            _ENTRY_CACHE.clear()
        _ENTRY_CACHE[cache_key] = (snapshot, entries)
    return entries


def _build_entries(reports: list, servable_keys: set[str]) -> list[BankEntry]:
    placements = _placements(reports)
    entries: list[BankEntry] = []
    for report in reports:
        course = report.course
        level = 1 if course.school_level == "secondary_1" else 2
        units = {unit.stable_key: unit for unit in course.units}
        lessons = {lesson.stable_key: lesson for lesson in report.lessons}
        in_lesson_pools: set[str] = set()
        in_checkpoints: set[str] = set()
        for pool in report.pools.pools:
            keys = {item.question_key for item in pool.items}
            # adaptive_reserve pools stay out: kept unseen for adaptive practice and mocks.
            if pool.type == "lesson_practice":
                in_lesson_pools |= keys
            elif pool.type == "unit_checkpoint":
                in_checkpoints |= keys
        for question in report.questions:
            key = question.stable_key
            placement = placements.get(key)
            if (
                placement is None
                or key not in servable_keys
                or key not in in_lesson_pools
                or key in in_checkpoints
                or placement.unit_key.endswith("-mixed")
            ):
                continue
            unit = units.get(placement.unit_key)
            lesson = lessons.get(placement.lesson_key)
            if unit is None or lesson is None:
                continue
            entries.append(
                BankEntry(
                    question_key=key,
                    revision=question.revision,
                    title=question.title,
                    difficulty=question.difficulty,
                    calculator_allowed=question.calculator_allowed,
                    total_marks=question.total_marks,
                    course_key=course.stable_key,
                    level=level,
                    unit_key=unit.stable_key,
                    unit_position=unit.position,
                    topic_title=unit.title,
                    lesson_key=lesson.stable_key,
                    lesson_position=lesson.position,
                    lesson_title=lesson.title,
                    search_text=" ".join((question.title, unit.title, lesson.title)).casefold(),
                )
            )
    entries.sort(
        key=lambda e: (e.level, e.unit_position, e.lesson_position, e.difficulty, e.question_key)
    )
    return entries


_WORD = re.compile(r"[^\W_]+")


def _matches_search(entry: BankEntry, query: str) -> bool:
    """Every typed word must start a word of the title, topic or lesson: "ratio" finds "Ratio and
    proportion" but not "operations", and "frac" finds "fractions"."""
    words = _WORD.findall(entry.search_text)
    return all(
        any(word.startswith(term) for word in words) for term in _WORD.findall(query.casefold())
    )


def _cursor_offset(cursor: str | None) -> int:
    if cursor is None:
        return 0
    if not cursor.isdigit() or len(cursor) > 6:
        raise QuestionBankError("invalid_cursor", "The page cursor is not valid.")
    return int(cursor)


class QuestionBankService:
    def __init__(
        self,
        catalogue: CourseCatalogue,
        repository: QuestionBankRepository,
        learner_id: str,
        *,
        servable_keys: set[str],
        active_course_keys: list[str],
        all_lessons: bool,
    ):
        self.catalogue = catalogue
        self.repository = repository
        self.learner_id = learner_id
        self.all_lessons = all_lessons
        active = set(active_course_keys)
        entries = bank_entries(catalogue, servable_keys)
        # A learner with no enrolment in the catalogue is the local development learner
        # (ProgressService._active_reports); production reaches here only when enrolled.
        self.entries = [e for e in entries if e.course_key in active] if active else entries
        self.by_key = {entry.question_key: entry for entry in self.entries}

    def _locked(self, entry: BankEntry) -> bool:
        return not self.all_lessons and not self.catalogue.lesson_is_free(entry.lesson_key)

    def browse(
        self,
        *,
        course_key: str | None = None,
        unit_key: str | None = None,
        lesson_key: str | None = None,
        difficulty: list[DifficultyBand] | None = None,
        calculator: CalculatorFilter | None = None,
        tab: BankTab = "all",
        search: str | None = None,
        cursor: str | None = None,
        limit: int = DEFAULT_PAGE_SIZE,
    ) -> dict:
        offset = _cursor_offset(cursor)
        search = (search or "").strip()
        progress = self.repository.progress(self.learner_id, self.by_key)
        saved = self.repository.saved(self.learner_id) & set(self.by_key)
        state = lambda e: progress.get(e.question_key, "not_tried")  # noqa: E731
        levels = (
            set().union(*(DIFFICULTY_BANDS[band] for band in difficulty)) if difficulty else None
        )

        filtered = [
            e
            for e in self.entries
            if (course_key is None or e.course_key == course_key)
            and (unit_key is None or e.unit_key == unit_key)
            and (lesson_key is None or e.lesson_key == lesson_key)
            and (levels is None or e.difficulty in levels)
            and (calculator is None or e.calculator_allowed == (calculator == "allowed"))
            and (not search or _matches_search(e, search))
        ]
        by_tab = {
            "all": filtered,
            "not_tried": [e for e in filtered if state(e) == "not_tried"],
            "missed": [e for e in filtered if state(e) == "missed"],
            "saved": [e for e in filtered if e.question_key in saved],
        }
        chosen = by_tab[tab]
        page = chosen[offset : offset + limit]
        next_offset = offset + limit
        return {
            "subjects": [
                {"key": "maths", "title": "Maths", "available": True},
                # English and GAT questions are served only inside their own lessons and
                # timed sets, not as a browsable bank yet.
                {"key": "english", "title": "English", "available": False},
                {"key": "gat", "title": "GAT", "available": False},
            ],
            "levels": self._levels(),
            "topics": self._topics(progress),
            "counts": {name: len(items) for name, items in by_tab.items()},
            "total": len(chosen),
            "items": [self._item(e, state(e), e.question_key in saved) for e in page],
            "next_cursor": str(next_offset) if next_offset < len(chosen) else None,
            "practice_set_limit": PRACTICE_SET_LIMIT,
            "locked_count": sum(1 for e in chosen if self._locked(e)),
        }

    def _item(self, e: BankEntry, progress: QuestionProgress, saved: bool) -> dict:
        return {
            "question_key": e.question_key,
            "revision": e.revision,
            "title": e.title,
            "difficulty": e.difficulty,
            "difficulty_band": difficulty_band(e.difficulty),
            "calculator_allowed": e.calculator_allowed,
            "total_marks": e.total_marks,
            "course_key": e.course_key,
            "level": e.level,
            "unit_key": e.unit_key,
            "topic_title": e.topic_title,
            "lesson_key": e.lesson_key,
            "lesson_title": e.lesson_title,
            "progress": progress,
            "saved": saved,
            "locked": self._locked(e),
        }

    def _levels(self) -> list[dict]:
        levels: dict[str, dict] = {}
        for e in self.entries:
            level = levels.setdefault(
                e.course_key,
                {
                    "course_key": e.course_key,
                    "level": e.level,
                    "title": f"Level {e.level}",
                    "question_count": 0,
                },
            )
            level["question_count"] += 1
        return list(levels.values())

    def _topics(self, progress: dict[str, QuestionProgress]) -> list[dict]:
        topics: dict[str, dict] = {}
        lessons: dict[tuple[str, str], dict] = {}
        for e in self.entries:
            topic = topics.setdefault(
                e.unit_key,
                {
                    "unit_key": e.unit_key,
                    "title": e.topic_title,
                    "course_key": e.course_key,
                    "level": e.level,
                    "question_count": 0,
                    "tried_count": 0,
                    "lessons": [],
                },
            )
            topic["question_count"] += 1
            if progress.get(e.question_key, "not_tried") != "not_tried":
                topic["tried_count"] += 1
            lesson = lessons.get((e.unit_key, e.lesson_key))
            if lesson is None:
                lesson = {"lesson_key": e.lesson_key, "title": e.lesson_title, "question_count": 0}
                lessons[(e.unit_key, e.lesson_key)] = lesson
                topic["lessons"].append(lesson)
            lesson["question_count"] += 1
        return list(topics.values())

    def practice_set(self, question_keys: list[str]) -> list[BankEntry]:
        """Check a "Practise these" set: known, unique, open on this plan. Returns entries in order."""

        if len(question_keys) != len(set(question_keys)):
            raise QuestionBankError("duplicate_questions", "Each question can be in a set once.")
        if not 1 <= len(question_keys) <= PRACTICE_SET_LIMIT:
            raise QuestionBankError(
                "invalid_question_count",
                f"A practice set holds 1 to {PRACTICE_SET_LIMIT} questions.",
            )
        entries = []
        for key in question_keys:
            entry = self.by_key.get(key)
            if entry is None:
                raise QuestionBankError(
                    "question_not_in_bank", "That question is not in your question bank.", 404
                )
            entries.append(entry)
        return entries

    def locked_lessons(self, entries: list[BankEntry]) -> list[str]:
        return [e.lesson_key for e in entries if self._locked(e)]

    def set_saved(self, question_key: str, saved: bool) -> dict:
        if question_key not in self.by_key:
            raise QuestionBankError(
                "question_not_in_bank", "That question is not in your question bank.", 404
            )
        self.repository.set_saved(self.learner_id, question_key, saved)
        return {"question_key": question_key, "saved": saved}


class PostgresQuestionBankRepository:
    """Every query is bound to the authenticated learner's own rows."""

    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        )

    def progress(
        self, learner_id: str, question_keys: Iterable[str]
    ) -> dict[str, QuestionProgress]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select questions.stable_key, progress.state::text as state,
                       progress.attempts_total, progress.incorrect_total, progress.correct_total,
                       progress.last_resolution::text as last_resolution
                from question_progress progress
                join math_questions questions on questions.id = progress.question_id
                where progress.student_id = %s and questions.stable_key = any(%s)
                """,
                (UUID(str(learner_id)), list(question_keys)),
            ).fetchall()
        return {
            row["stable_key"]: progress_from(
                row["state"],
                row["attempts_total"],
                row["incorrect_total"],
                row["correct_total"],
                row["last_resolution"],
            )
            for row in rows
        }

    def saved(self, learner_id: str) -> set[str]:
        with self._connect() as connection:
            rows = connection.execute(
                "select question_key from learner_saved_questions where student_id = %s",
                (UUID(str(learner_id)),),
            ).fetchall()
        return {row["question_key"] for row in rows}

    def set_saved(self, learner_id: str, question_key: str, saved: bool) -> None:
        with self._connect() as connection:
            if saved:
                connection.execute(
                    """
                    insert into learner_saved_questions (student_id, question_key)
                    values (%s, %s)
                    on conflict (student_id, question_key) do nothing
                    """,
                    (UUID(str(learner_id)), question_key),
                )
            else:
                connection.execute(
                    "delete from learner_saved_questions where student_id = %s and question_key = %s",
                    (UUID(str(learner_id)), question_key),
                )


class LocalQuestionBankRepository:
    """Local development without PostgreSQL: progress from the single-learner SQLite
    practice database, saved questions in memory (like the English words fallback)."""

    def __init__(self, practice_database: Path):
        self.practice_database = Path(practice_database)
        self._saved: dict[str, set[str]] = {}
        self._lock = Lock()

    def progress(
        self, learner_id: str, question_keys: Iterable[str]
    ) -> dict[str, QuestionProgress]:
        if not self.practice_database.exists():
            return {}
        wanted = set(question_keys)
        connection = sqlite3.connect(self.practice_database, timeout=10)
        try:
            exists = connection.execute(
                "select 1 from sqlite_master where type = 'table' and name = 'question_progress'"
            ).fetchone()
            if exists is None:
                return {}
            rows = connection.execute(
                "select question_key, state, attempts_total, incorrect_total, correct_total"
                " from question_progress"
            ).fetchall()
        finally:
            connection.close()
        return {
            key: progress_from(state, attempts, incorrect, correct)
            for key, state, attempts, incorrect, correct in rows
            if key in wanted
        }

    def saved(self, learner_id: str) -> set[str]:
        with self._lock:
            return set(self._saved.get(learner_id, set()))

    def set_saved(self, learner_id: str, question_key: str, saved: bool) -> None:
        with self._lock:
            keys = self._saved.setdefault(learner_id, set())
            if saved:
                keys.add(question_key)
            else:
                keys.discard(question_key)
