"""Read-only service for the learner's Mathematics spaced-review queue.

The queue is a view over ``question_progress``: it lists what is due, what is scheduled
and what has been cleared, without changing the 2/4/7/14-day policy in ``retry_policy``.
Lesson and unit placement comes from the serving catalogue, with the same rule the
learning home uses to count unresolved retries, so the two never disagree.
"""

from __future__ import annotations

import base64
import binascii
import json
from collections.abc import Iterable, Iterator, Sequence
from contextlib import AbstractContextManager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol
from zoneinfo import ZoneInfo

from .course_catalogue import CourseCatalogue
from .learner_clock import DEFAULT_LEARNER_TIMEZONE
from .retry_policy import transition_retry

# The pilot's calendar. Replace with the learner clock once it is served by the API, so
# due days, streak days and week boundaries all come from one timezone.
PILOT_TIMEZONE = DEFAULT_LEARNER_TIMEZONE  # the app passes settings.learner_timezone (dependencies.py)
# The practice engine refuses to start more review questions than this in one day.
DAILY_REVIEW_LIMIT = 5
DEFAULT_PAGE_SIZE = 50
MAX_PAGE_SIZE = 100

QUEUE_STATES = ("due", "scheduled", "cleared")


def _review_stage_count() -> int:
    """Count the scheduled steps of the retry policy by walking clean reviews."""

    stage, steps = 0, 1
    for _ in range(16):
        transition = transition_retry(
            mode="retry_review",
            correct=True,
            previous_interval_days=2,
            previous_review_stage=stage,
        )
        if not transition.scheduled:
            return steps
        stage, steps = transition.review_stage, steps + 1
    raise RuntimeError("The retry policy never clears a clean review.")


REVIEW_STAGE_COUNT = _review_stage_count()


class ReviewQueueError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


@dataclass(frozen=True, slots=True)
class ReviewQueueRecord:
    """One learner's stored review state for one question. Never holds content."""

    question_key: str
    queued: bool
    due_at: datetime | None
    interval_days: int | None
    review_stage: int
    last_resolution: str | None
    cleared_at: datetime | None


@dataclass(frozen=True, slots=True)
class ReviewQueueTotals:
    due: int
    scheduled: int
    cleared: int
    next_due_at: datetime | None


class ReviewQueueReader(Protocol):
    """One consistent read of a learner's queue (a single database transaction)."""

    def server_time(self) -> datetime: ...

    def active_course_keys(self) -> list[str]: ...

    def remaining_today(self) -> int: ...

    def totals(self, question_keys: Sequence[str]) -> ReviewQueueTotals: ...

    def page(
        self,
        question_keys: Sequence[str],
        *,
        state: str | None,
        limit: int,
        after: tuple[datetime, str] | None,
    ) -> list[ReviewQueueRecord]: ...


class ReviewQueueRepository(Protocol):
    def reader(self, learner_id: str) -> AbstractContextManager[ReviewQueueReader]: ...


@dataclass(frozen=True, slots=True)
class _Placement:
    course_key: str
    unit_key: str
    unit_title: str
    lesson_key: str
    lesson_title: str
    question_title: str
    has_variant: bool


def _placements(reports: Iterable) -> dict[str, _Placement]:
    """Map each question to its course, unit and lesson.

    Uses the rule of ``ProgressService._retry_counts``: the question's bank selects the
    unit, and the first lesson of that unit teaching the question's primary outcome owns
    it. ``has_variant`` mirrors ``PostgresPracticeEngine.retry_assignments``: a reserve
    question of the same bank with the same outcome and difficulty can stand in.
    """

    placements: dict[str, _Placement] = {}
    for report in reports:
        units = {unit.stable_key: unit for unit in report.course.units}
        unit_of_lesson = {
            reference.stable_key: unit.stable_key
            for unit in report.course.units
            for reference in unit.lessons
        }
        lessons_by_unit: dict[str, list] = {}
        for lesson in report.lessons:
            unit_key = unit_of_lesson.get(lesson.stable_key)
            if unit_key is not None:
                lessons_by_unit.setdefault(unit_key, []).append(lesson)
        manifests: dict[str, object] = {}
        for manifest in report.pools.manifests:
            manifests.setdefault(manifest.bank_key, manifest)
        questions = {question.stable_key: question for question in report.questions}
        reserves: dict[str, dict[tuple[str, int], set[str]]] = {}
        for bank_key, manifest in manifests.items():
            skills: dict[tuple[str, int], set[str]] = {}
            for pool in manifest.pools:
                if pool.type != "adaptive_reserve":
                    continue
                for item in pool.items:
                    reserve = questions.get(item.question_key)
                    if reserve is not None:
                        skills.setdefault(
                            (reserve.primary_outcome, reserve.difficulty), set()
                        ).add(reserve.stable_key)
            reserves[bank_key] = skills
        for question in report.questions:
            mixed_lesson = getattr(report, "mixed_placements", {}).get(question.stable_key)
            if mixed_lesson:
                lesson = next(item for item in report.lessons if item.stable_key == mixed_lesson)
                placements[question.stable_key] = _Placement(
                    course_key=report.course.stable_key, unit_key=lesson.unit_key,
                    unit_title="Mixed problems", lesson_key=mixed_lesson,
                    lesson_title=lesson.title, question_title=question.title, has_variant=False,
                )
                continue
            manifest = manifests.get(question.bank_key)
            unit = units.get(manifest.unit_key) if manifest is not None else None
            if unit is None:
                continue
            lesson = next(
                (
                    candidate
                    for candidate in lessons_by_unit.get(unit.stable_key, [])
                    if question.primary_outcome in candidate.outcomes
                ),
                None,
            )
            if lesson is None:
                continue
            same_skill = reserves[question.bank_key].get(
                (question.primary_outcome, question.difficulty), set()
            )
            placements[question.stable_key] = _Placement(
                course_key=report.course.stable_key,
                unit_key=unit.stable_key,
                unit_title=unit.title,
                lesson_key=lesson.stable_key,
                lesson_title=lesson.title,
                question_title=question.title,
                has_variant=bool(same_skill - {question.stable_key}),
            )
    return placements


def _aware(value: datetime) -> datetime:
    """Every timestamp leaves the API in UTC, whatever the database session's zone."""

    return (value if value.tzinfo is not None else value.replace(tzinfo=UTC)).astimezone(UTC)


def encode_cursor(scope: str, moment: datetime, question_key: str) -> str:
    raw = json.dumps(
        {"v": 1, "s": scope, "t": _aware(moment).isoformat(), "k": question_key},
        separators=(",", ":"),
    )
    return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")


def decode_cursor(value: str, scope: str) -> tuple[datetime, str]:
    invalid = ReviewQueueError(
        "invalid_cursor", "The review queue cursor is not valid for this request."
    )
    try:
        padded = value + "=" * (-len(value) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode()))
    except (binascii.Error, UnicodeError, ValueError) as exc:
        raise invalid from exc
    if (
        not isinstance(payload, dict)
        or payload.get("v") != 1
        or payload.get("s") != scope
        or not isinstance(payload.get("k"), str)
        or not isinstance(payload.get("t"), str)
    ):
        raise invalid
    try:
        moment = datetime.fromisoformat(payload["t"])
    except ValueError as exc:
        raise invalid from exc
    if moment.tzinfo is None:
        raise invalid
    return moment, payload["k"]


class ReviewQueueService:
    def __init__(
        self,
        catalogue: CourseCatalogue,
        repository: ReviewQueueRepository,
        learner_id: str,
        *,
        timezone: str = PILOT_TIMEZONE,
    ):
        self.catalogue = catalogue
        self.repository = repository
        self.learner_id = learner_id
        self.timezone = timezone

    def _reports(self, active_course_keys: Iterable[str], course_key: str | None) -> list:
        """The learner's active courses in catalogue order, as the progress service does."""

        active = set(active_course_keys)
        reports = self.catalogue.reports
        selected = [report for key, report in reports.items() if key in active] or list(
            reports.values()
        )
        if course_key is None:
            return selected
        chosen = [report for report in selected if report.course.stable_key == course_key]
        if not chosen:
            raise ReviewQueueError("course_not_found", "The requested course was not found.", 404)
        return chosen

    def _item(
        self,
        record: ReviewQueueRecord,
        placement: _Placement,
        *,
        now: datetime,
        zone: ZoneInfo,
    ) -> dict:
        today = now.astimezone(zone).date()
        if record.queued and record.due_at is not None:
            due_at = _aware(record.due_at)
            state = "due" if due_at <= now else "scheduled"
            due_in_days = (due_at.astimezone(zone).date() - today).days
            interval_days = record.interval_days
            cleared_at = None
            # The engine serves a same-skill reserve question from the second step onwards.
            variant_available = record.review_stage >= 1 and placement.has_variant
        else:
            state, due_at, due_in_days, interval_days = "cleared", None, None, None
            cleared_at = _aware(record.cleared_at) if record.cleared_at is not None else None
            variant_available = False
        return {
            "question_key": record.question_key,
            "question_title": placement.question_title,
            "course_key": placement.course_key,
            "unit_key": placement.unit_key,
            "unit_title": placement.unit_title,
            "lesson_key": placement.lesson_key,
            "lesson_title": placement.lesson_title,
            "state": state,
            "reason": record.last_resolution,
            "review_stage": record.review_stage,
            "step": min(record.review_stage + 1, REVIEW_STAGE_COUNT),
            "stage_count": REVIEW_STAGE_COUNT,
            "interval_days": interval_days,
            "due_at": due_at,
            "due_in_days": due_in_days,
            "cleared_at": cleared_at,
            "variant_available": variant_available,
        }

    def queue(
        self,
        *,
        course_key: str | None = None,
        state: str | None = None,
        cursor: str | None = None,
        limit: int = DEFAULT_PAGE_SIZE,
    ) -> dict:
        if state is not None and state not in QUEUE_STATES:
            raise ReviewQueueError("invalid_state", "Use due, scheduled or cleared.")
        if not 1 <= limit <= MAX_PAGE_SIZE:
            raise ReviewQueueError(
                "invalid_limit", f"Use a page size from 1 to {MAX_PAGE_SIZE}."
            )
        scope = f"{state or 'active'}|{course_key or '*'}"
        after = decode_cursor(cursor, scope) if cursor else None
        zone = ZoneInfo(self.timezone)
        with self.repository.reader(self.learner_id) as reader:
            placements = _placements(
                self._reports(reader.active_course_keys(), course_key)
            )
            keys = sorted(placements)
            now = _aware(reader.server_time())
            totals = reader.totals(keys)
            remaining = reader.remaining_today()
            records = reader.page(keys, state=state, limit=limit + 1, after=after)
        page, more = records[:limit], len(records) > limit
        next_cursor = None
        if more:
            last = page[-1]
            moment = last.cleared_at if state == "cleared" else last.due_at
            next_cursor = encode_cursor(scope, moment, last.question_key)
        return {
            "learner_id": self.learner_id,
            "course_key": course_key,
            "state": state,
            "clock": {
                "server_time": now,
                "timezone": self.timezone,
                "local_date": now.astimezone(zone).date(),
            },
            "counts": {
                "due": totals.due,
                "scheduled": totals.scheduled,
                "cleared": totals.cleared,
            },
            "next_due_at": (
                _aware(totals.next_due_at) if totals.next_due_at is not None else None
            ),
            "stage_count": REVIEW_STAGE_COUNT,
            "daily_limit": DAILY_REVIEW_LIMIT,
            "remaining_today": max(0, min(remaining, DAILY_REVIEW_LIMIT)),
            "items": [
                self._item(record, placements[record.question_key], now=now, zone=zone)
                for record in page
            ],
            "next_cursor": next_cursor,
        }


def iterate_queue(service: ReviewQueueService, **filters) -> Iterator[dict]:
    """Yield every item across pages. For tests and tooling, not request handlers."""

    cursor = None
    while True:
        response = service.queue(cursor=cursor, **filters)
        yield from response["items"]
        cursor = response["next_cursor"]
        if cursor is None:
            return
