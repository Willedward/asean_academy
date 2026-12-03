"""Unit tests for the learner review queue: policy steps, placement, paging and privacy."""

from __future__ import annotations

import asyncio
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest

from learning_api import dependencies
from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue
from learning_api.main import create_app
from learning_api.retry_policy import transition_retry
from learning_api.review_queue import (
    DAILY_REVIEW_LIMIT,
    REVIEW_STAGE_COUNT,
    ReviewQueueError,
    ReviewQueueRecord,
    ReviewQueueService,
    ReviewQueueTotals,
    _placements,
    decode_cursor,
    encode_cursor,
    iterate_queue,
)
from learning_api.review_queue_contracts import ReviewQueueItem, ReviewQueueResponse

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
CATALOGUE = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True)
SEC1, SEC2 = "g3-sec1-math", "g3-sec2-math"
# 3 December 2026, 10:00 in Jakarta (UTC+7, no daylight saving).
NOW = datetime(2026, 12, 3, 3, 0, tzinfo=UTC)
LEARNER = "development-learner"

ITEM_FIELDS = {
    "question_key",
    "question_title",
    "course_key",
    "unit_key",
    "unit_title",
    "lesson_key",
    "lesson_title",
    "state",
    "reason",
    "review_stage",
    "step",
    "stage_count",
    "interval_days",
    "due_at",
    "due_in_days",
    "cleared_at",
    "variant_available",
}
RESPONSE_FIELDS = {
    "learner_id",
    "course_key",
    "state",
    "clock",
    "counts",
    "next_due_at",
    "stage_count",
    "daily_limit",
    "remaining_today",
    "items",
    "next_cursor",
}


def queued(key, *, due, interval=2, stage=0, reason="gave_up") -> ReviewQueueRecord:
    return ReviewQueueRecord(
        question_key=key,
        queued=True,
        due_at=due,
        interval_days=interval,
        review_stage=stage,
        last_resolution=reason,
        cleared_at=due - timedelta(days=interval),
    )


def cleared(key, *, at) -> ReviewQueueRecord:
    return ReviewQueueRecord(
        question_key=key,
        queued=False,
        due_at=None,
        interval_days=None,
        review_stage=3,
        last_resolution="clean_correct",
        cleared_at=at,
    )


class FakeReader:
    """Applies the documented filter, order and keyset rules to in-memory records."""

    def __init__(self, records, *, active, remaining, now):
        self.records, self.active, self.remaining, self.now = records, active, remaining, now

    def server_time(self):
        return self.now

    def active_course_keys(self):
        return list(self.active)

    def remaining_today(self):
        return self.remaining

    def _state(self, record):
        if not record.queued:
            return "cleared"
        return "due" if record.due_at <= self.now else "scheduled"

    def totals(self, question_keys):
        states = [self._state(r) for r in self.records if r.question_key in set(question_keys)]
        future = [
            r.due_at
            for r in self.records
            if r.question_key in set(question_keys) and self._state(r) == "scheduled"
        ]
        return ReviewQueueTotals(
            due=states.count("due"),
            scheduled=states.count("scheduled"),
            cleared=states.count("cleared"),
            next_due_at=min(future, default=None),
        )

    def page(self, question_keys, *, state, limit, after):
        keys = set(question_keys)
        rows = [r for r in self.records if r.question_key in keys]
        if state == "cleared":
            rows = [r for r in rows if self._state(r) == "cleared"]
            position = lambda r: (r.cleared_at, r.question_key)  # noqa: E731
            rows.sort(key=position, reverse=True)
            if after is not None:
                rows = [r for r in rows if position(r) < after]
        else:
            wanted = {"due", "scheduled"} if state is None else {state}
            rows = [r for r in rows if self._state(r) in wanted]
            position = lambda r: (r.due_at, r.question_key)  # noqa: E731
            rows.sort(key=position)
            if after is not None:
                rows = [r for r in rows if position(r) > after]
        return rows[:limit]


class FakeRepository:
    def __init__(self, records=(), *, active=(), remaining=DAILY_REVIEW_LIMIT, now=NOW):
        self.records, self.active, self.remaining, self.now = (
            list(records),
            active,
            remaining,
            now,
        )
        self.learners: list[str] = []

    @contextmanager
    def reader(self, learner_id):
        self.learners.append(learner_id)
        yield FakeReader(
            self.records, active=self.active, remaining=self.remaining, now=self.now
        )


def service(records=(), **options) -> ReviewQueueService:
    return ReviewQueueService(CATALOGUE, FakeRepository(records, **options), LEARNER)


def course_keys(course_key: str, count: int) -> list[str]:
    placements = _placements([CATALOGUE.reports[course_key]])
    return sorted(placements)[:count]


def variant_pair() -> tuple[str, str]:
    """A placed question that has a same-skill reserve, and one that has none."""

    placements = _placements(CATALOGUE.reports.values())
    with_variant = next(key for key in sorted(placements) if placements[key].has_variant)
    without = next(key for key in sorted(placements) if not placements[key].has_variant)
    return with_variant, without


def test_stage_count_follows_the_retry_policy() -> None:
    # Step 1 waits 2 days after a miss (4 after help), step 2 waits 7, step 3 waits 14.
    assert REVIEW_STAGE_COUNT == 3
    first = transition_retry(mode="guided_practice", correct=False, gave_up=True, now=NOW)
    assert (first.review_stage, first.interval_days) == (0, 2)
    helped = transition_retry(
        mode="guided_practice", correct=True, highest_hint_stage=1, now=NOW
    )
    assert (helped.review_stage, helped.interval_days) == (0, 4)
    stage, intervals = 0, []
    while True:
        step = transition_retry(
            mode="retry_review", correct=True, previous_review_stage=stage, now=NOW
        )
        if not step.scheduled:
            break
        stage = step.review_stage
        intervals.append(step.interval_days)
    assert intervals == [7, 14]
    assert stage + 1 == REVIEW_STAGE_COUNT


def test_every_placed_question_sits_in_a_lesson_that_teaches_its_outcome() -> None:
    placements = _placements(CATALOGUE.reports.values())
    assert len(placements) > 1500
    for report in CATALOGUE.reports.values():
        lessons = {lesson.stable_key: lesson for lesson in report.lessons}
        units = {unit.stable_key: unit for unit in report.course.units}
        for question in report.questions:
            placement = placements.get(question.stable_key)
            if placement is None:
                continue
            assert placement.course_key == report.course.stable_key
            lesson = lessons[placement.lesson_key]
            assert question.primary_outcome in lesson.outcomes
            assert placement.lesson_key in {
                reference.stable_key for reference in units[placement.unit_key].lessons
            }
            assert placement.question_title == question.title


def test_an_empty_queue_is_a_valid_response() -> None:
    response = service().queue()
    assert response["items"] == []
    assert response["counts"] == {"due": 0, "scheduled": 0, "cleared": 0}
    assert response["next_due_at"] is None and response["next_cursor"] is None
    assert response["daily_limit"] == response["remaining_today"] == DAILY_REVIEW_LIMIT
    assert response["clock"]["local_date"].isoformat() == "2026-12-03"
    ReviewQueueResponse.model_validate(response)


def test_rows_are_ordered_by_due_time_and_split_into_due_and_scheduled() -> None:
    a, b, c, d = course_keys(SEC1, 4)
    records = [
        queued(c, due=NOW + timedelta(days=6), interval=7, stage=1, reason="clean_correct"),
        queued(a, due=NOW - timedelta(days=3)),
        queued(d, due=NOW + timedelta(days=13), interval=14, stage=2, reason="clean_correct"),
        queued(b, due=NOW, interval=4, reason="assisted_correct"),
    ]
    response = service(records).queue()
    assert [item["question_key"] for item in response["items"]] == [a, b, c, d]
    assert [item["state"] for item in response["items"]] == [
        "due",
        "due",
        "scheduled",
        "scheduled",
    ]
    assert response["counts"] == {"due": 2, "scheduled": 2, "cleared": 0}
    assert response["next_due_at"] == NOW + timedelta(days=6)
    assert [(i["step"], i["interval_days"], i["due_in_days"]) for i in response["items"]] == [
        (1, 2, -3),
        (1, 4, 0),
        (2, 7, 6),
        (3, 14, 13),
    ]
    assert [item["reason"] for item in response["items"]] == [
        "gave_up",
        "assisted_correct",
        "clean_correct",
        "clean_correct",
    ]
    assert {item["stage_count"] for item in response["items"]} == {REVIEW_STAGE_COUNT}
    for item in response["items"]:
        assert item["course_key"] == SEC1
        assert item["lesson_title"] and item["unit_title"] and item["question_title"]
        assert item["cleared_at"] is None


def test_state_filters_return_only_that_state() -> None:
    a, b, c = course_keys(SEC1, 3)
    records = [
        queued(a, due=NOW - timedelta(hours=1)),
        queued(b, due=NOW + timedelta(days=2)),
        cleared(c, at=NOW - timedelta(days=5)),
    ]
    queue = service(records)
    assert [i["question_key"] for i in queue.queue(state="due")["items"]] == [a]
    assert [i["question_key"] for i in queue.queue(state="scheduled")["items"]] == [b]
    assert [i["question_key"] for i in queue.queue()["items"]] == [a, b]
    done = queue.queue(state="cleared")["items"]
    assert [i["question_key"] for i in done] == [c]
    assert done[0]["state"] == "cleared"
    assert done[0]["step"] == done[0]["stage_count"] == REVIEW_STAGE_COUNT
    assert done[0]["review_stage"] == 3
    assert done[0]["due_at"] is None and done[0]["due_in_days"] is None
    assert done[0]["interval_days"] is None
    assert done[0]["cleared_at"] == NOW - timedelta(days=5)
    assert done[0]["variant_available"] is False
    # Counts always describe the whole queue, whatever the filter.
    assert queue.queue(state="due")["counts"] == {"due": 1, "scheduled": 1, "cleared": 1}
    with pytest.raises(ReviewQueueError) as error:
        queue.queue(state="soon")
    assert error.value.code == "invalid_state"


def test_due_days_use_the_jakarta_calendar_not_utc() -> None:
    a, b = course_keys(SEC1, 2)
    # 16:59 UTC is 23:59 today in Jakarta; 17:00 UTC is midnight tomorrow.
    records = [
        queued(a, due=datetime(2026, 12, 3, 16, 59, tzinfo=UTC)),
        queued(b, due=datetime(2026, 12, 3, 17, 0, tzinfo=UTC)),
    ]
    items = service(records).queue()["items"]
    assert [(i["state"], i["due_in_days"]) for i in items] == [
        ("scheduled", 0),
        ("scheduled", 1),
    ]
    # At 23:30 in Jakarta it is still 3 December there although UTC shows 16:30.
    late = service(records, now=datetime(2026, 12, 3, 16, 30, tzinfo=UTC)).queue()
    assert late["clock"]["local_date"].isoformat() == "2026-12-03"
    assert late["clock"]["timezone"] == "Asia/Jakarta"


def test_pages_cover_every_row_once_and_cursors_are_bound_to_their_request() -> None:
    keys = course_keys(SEC1, 7)
    # Two rows share a due time to prove the question key breaks the tie.
    records = [queued(key, due=NOW + timedelta(hours=index // 2)) for index, key in enumerate(keys)]
    queue = service(records)
    first = queue.queue(limit=3)
    assert len(first["items"]) == 3 and first["next_cursor"]
    second = queue.queue(limit=3, cursor=first["next_cursor"])
    third = queue.queue(limit=3, cursor=second["next_cursor"])
    assert third["next_cursor"] is None
    seen = [i["question_key"] for page in (first, second, third) for i in page["items"]]
    assert seen == [i["question_key"] for i in queue.queue()["items"]]
    assert sorted(seen) == sorted(keys) and len(seen) == len(set(seen))
    assert [i["question_key"] for i in iterate_queue(queue, limit=2)] == seen
    exact = queue.queue(limit=7)
    assert len(exact["items"]) == 7 and exact["next_cursor"] is None

    for bad in ("not-a-cursor", "e30", encode_cursor("cleared|*", NOW, keys[0])):
        with pytest.raises(ReviewQueueError) as error:
            queue.queue(cursor=bad)
        assert error.value.code == "invalid_cursor"
    with pytest.raises(ReviewQueueError):
        queue.queue(cursor=first["next_cursor"], course_key=SEC1)
    with pytest.raises(ReviewQueueError):
        decode_cursor(encode_cursor("active|*", NOW.replace(tzinfo=None), "k")[:-4], "active|*")
    for limit in (0, 101):
        with pytest.raises(ReviewQueueError) as error:
            queue.queue(limit=limit)
        assert error.value.code == "invalid_limit"


def test_cleared_rows_page_newest_first() -> None:
    keys = course_keys(SEC1, 5)
    records = [cleared(key, at=NOW - timedelta(days=index)) for index, key in enumerate(keys)]
    queue = service(records)
    pages = list(iterate_queue(queue, state="cleared", limit=2))
    assert [i["question_key"] for i in pages] == keys
    assert queue.queue()["items"] == []


def test_course_filter_and_enrolment_scope() -> None:
    (one,), (two,) = course_keys(SEC1, 1), course_keys(SEC2, 1)
    records = [queued(one, due=NOW - timedelta(days=1)), queued(two, due=NOW - timedelta(days=2))]
    both = service(records, active=(SEC1, SEC2))
    assert [i["course_key"] for i in both.queue()["items"]] == [SEC2, SEC1]
    only = both.queue(course_key=SEC2)
    assert [i["question_key"] for i in only["items"]] == [two]
    assert only["course_key"] == SEC2 and only["counts"]["due"] == 1
    # A learner enrolled in Secondary 1 only never sees Secondary 2 rows.
    sec1 = service(records, active=(SEC1,))
    assert [i["question_key"] for i in sec1.queue()["items"]] == [one]
    assert sec1.queue()["counts"]["due"] == 1
    for missing in (SEC2, "no-such-course"):
        with pytest.raises(ReviewQueueError) as error:
            sec1.queue(course_key=missing)
        assert (error.value.code, error.value.status) == ("course_not_found", 404)


def test_variant_is_offered_only_from_the_second_step_and_when_a_reserve_exists() -> None:
    with_variant, without = variant_pair()
    records = [
        queued(with_variant, due=NOW - timedelta(days=1), stage=0),
        queued(without, due=NOW - timedelta(days=2), interval=7, stage=1, reason="clean_correct"),
    ]
    items = {i["question_key"]: i for i in service(records).queue()["items"]}
    assert items[with_variant]["variant_available"] is False
    assert items[without]["variant_available"] is False
    records[0] = queued(
        with_variant, due=NOW - timedelta(days=1), interval=7, stage=1, reason="clean_correct"
    )
    items = {i["question_key"]: i for i in service(records).queue()["items"]}
    assert items[with_variant]["variant_available"] is True


def test_rows_outside_the_serving_catalogue_are_never_requested() -> None:
    seen: dict = {}

    class Recording(FakeReader):
        def page(self, question_keys, **options):
            seen["keys"] = list(question_keys)
            return super().page(question_keys, **options)

    class Repository(FakeRepository):
        @contextmanager
        def reader(self, learner_id):
            yield Recording(self.records, active=(SEC1,), remaining=2, now=NOW)

    response = ReviewQueueService(CATALOGUE, Repository(), LEARNER).queue()
    placed = _placements([CATALOGUE.reports[SEC1]])
    assert seen["keys"] == sorted(placed)
    assert response["remaining_today"] == 2


def test_remaining_today_is_clamped_to_the_daily_limit() -> None:
    assert service(remaining=0).queue()["remaining_today"] == 0
    assert service(remaining=99).queue()["remaining_today"] == DAILY_REVIEW_LIMIT


# ---------------------------------------------------------------- HTTP contract


def application(tmp_path: Path, repository=None):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            practice_database=tmp_path / "practice.sqlite3",
            development_learner_id=LEARNER,
        )
    )
    app.state.course_catalogue = CATALOGUE
    if repository is not None:
        app.dependency_overrides[dependencies.review_queue_repository] = lambda: repository
    return app


def request(app, path: str):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get(path)

    return asyncio.run(send())


def _every_key(value) -> set[str]:
    if isinstance(value, dict):
        return set(value) | {key for item in value.values() for key in _every_key(item)}
    if isinstance(value, list):
        return {key for item in value for key in _every_key(item)}
    return set()


def test_http_response_carries_only_the_published_fields_and_no_answers(tmp_path) -> None:
    with_variant, _ = variant_pair()
    question = next(q for q in CATALOGUE.all_questions if q.stable_key == with_variant)
    repository = FakeRepository(
        [
            queued(
                with_variant,
                due=NOW - timedelta(days=1),
                interval=7,
                stage=1,
                reason="clean_correct",
            ),
            cleared(course_keys(SEC1, 1)[0], at=NOW - timedelta(days=9)),
        ]
    )
    response = request(application(tmp_path, repository), "/api/v1/review-queue")
    assert response.status_code == 200, response.text
    body = response.json()
    assert set(body) == RESPONSE_FIELDS
    assert set(body["clock"]) == {"server_time", "timezone", "local_date"}
    assert set(body["counts"]) == {"due", "scheduled", "cleared"}
    assert [set(item) for item in body["items"]] == [ITEM_FIELDS]
    assert set(ReviewQueueItem.model_fields) == ITEM_FIELDS
    assert set(ReviewQueueResponse.model_fields) == RESPONSE_FIELDS
    assert repository.learners == [LEARNER]

    forbidden = {
        "stem",
        "parts",
        "prompt",
        "response",
        "canonical_answer",
        "canonical_latex",
        "accepted_answers",
        "hints",
        "solution",
        "assets",
        "served_key",
        "variant_key",
        "reserve_key",
    }
    assert not _every_key(body) & forbidden
    # The stand-in reserve question is never named.
    placements = _placements(CATALOGUE.reports.values())
    reserve_keys = {
        item.question_key
        for report in CATALOGUE.reports.values()
        for pool in report.pools.pools
        if pool.type == "adaptive_reserve"
        for item in pool.items
    }
    listed = {item["question_key"] for item in body["items"]}
    assert listed == {with_variant}
    assert placements[with_variant].has_variant
    for part in question.parts:
        for hint in part.hints:
            for block in hint.content:
                text = getattr(block, "text", None)
                if text:
                    assert text not in response.text
    assert not (reserve_keys - listed) & set(response.text.replace('"', " ").split())

    done = request(application(tmp_path, repository), "/api/v1/review-queue?state=cleared")
    assert done.status_code == 200
    assert [set(item) for item in done.json()["items"]] == [ITEM_FIELDS]


def test_http_validation_and_errors(tmp_path) -> None:
    app = application(tmp_path, FakeRepository())
    assert request(app, "/api/v1/review-queue?state=soon").status_code == 422
    assert request(app, "/api/v1/review-queue?limit=0").status_code == 422
    assert request(app, "/api/v1/review-queue?limit=101").status_code == 422
    assert request(app, "/api/v1/review-queue?course_key=Not%20A%20Key").status_code == 422
    bad_cursor = request(app, "/api/v1/review-queue?cursor=nonsense")
    assert bad_cursor.status_code == 400
    assert bad_cursor.json()["error"]["code"] == "invalid_cursor"
    missing = request(app, "/api/v1/review-queue?course_key=no-such-course")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "course_not_found"


def test_http_requires_the_database_when_none_is_configured(tmp_path) -> None:
    response = request(application(tmp_path), "/api/v1/review-queue")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "review_queue_not_configured"
