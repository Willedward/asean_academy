"""Review-queue integration tests against real retry rows on disposable PostgreSQL."""

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row

from learning_api.course_catalogue import CourseCatalogue
from learning_api.postgres_practice import PostgresPracticeEngine
from learning_api.review_queue import (
    DAILY_REVIEW_LIMIT,
    REVIEW_STAGE_COUNT,
    ReviewQueueService,
    _placements,
    iterate_queue,
)
from learning_api.review_queue_contracts import ReviewQueueResponse
from learning_api.review_queue_repository import PostgresReviewQueueRepository

ROOT = Path(__file__).resolve().parents[3]
SEC1, SEC2 = "g3-sec1-math", "g3-sec2-math"


def _database_url() -> str:
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated and imported disposable database")
    return value


@pytest.fixture(scope="module")
def catalogue() -> CourseCatalogue:
    return CourseCatalogue(ROOT, allow_drafts=True)


def _learner(connection, label: str):
    learner_id = uuid4()
    email = f"review-queue-{label}-{learner_id}@example.test"
    connection.execute("insert into auth.users (id, email) values (%s, %s)", (learner_id, email))
    connection.execute(
        """
        insert into profiles (id, email, display_name, role)
        values (%s, %s, 'Review queue learner', 'student')
        """,
        (learner_id, email),
    )
    return learner_id


def _enrol(connection, learner_id, course_key: str) -> None:
    version = connection.execute(
        """
        select versions.id, versions.course_id
        from course_versions versions
        join courses on courses.id = versions.course_id
        where courses.course_key = %s
        order by versions.revision desc
        limit 1
        """,
        (course_key,),
    ).fetchone()
    connection.execute(
        """
        insert into course_enrolments (student_id, course_id, course_version_id)
        values (%s, %s, %s)
        """,
        (learner_id, version["course_id"], version["id"]),
    )


def _progress(
    connection,
    learner_id,
    key: str,
    *,
    state: str = "queued_for_retry",
    due: datetime | None,
    interval: int | None,
    stage: int,
    reason: str | None,
    attempted: datetime,
) -> None:
    identity = connection.execute(
        """
        select questions.id as question_id, versions.id as version_id
        from math_questions questions
        join math_question_versions versions
          on versions.question_id = questions.id and versions.is_current
        where questions.stable_key = %s
        """,
        (key,),
    ).fetchone()
    connection.execute(
        """
        insert into question_progress (
            student_id, question_id, latest_question_version_id, state,
            attempts_total, incorrect_total, last_attempted_at, due_at,
            interval_days, review_stage, review_streak, last_resolution
        ) values (%s, %s, %s, %s, 1, 1, %s, %s, %s, %s, 0, %s)
        """,
        (
            learner_id,
            identity["question_id"],
            identity["version_id"],
            state,
            attempted,
            due,
            interval,
            stage,
            reason,
        ),
    )


def _keys(catalogue, course_key: str) -> tuple[list[str], str]:
    """Placed questions of one course: plain ones, and one with a same-skill reserve."""

    placements = _placements([catalogue.reports[course_key]])
    with_variant = next(key for key in sorted(placements) if placements[key].has_variant)
    plain = [key for key in sorted(placements) if key != with_variant]
    return plain, with_variant


@pytest.mark.postgres
def test_queue_lists_real_rows_in_order_for_one_learner_only(catalogue) -> None:
    url = _database_url()
    plain, with_variant = _keys(catalogue, SEC1)
    sec2_plain, _ = _keys(catalogue, SEC2)
    now = datetime.now(UTC)
    with psycopg.connect(url, row_factory=dict_row) as connection:
        learner_id = _learner(connection, "owner")
        other_id = _learner(connection, "other")
        _enrol(connection, learner_id, SEC1)
        _enrol(connection, learner_id, SEC2)
        _enrol(connection, other_id, SEC1)
        rows = [
            # key, state, due offset (days), interval, stage, reason
            (plain[0], "gave_up", -3, 2, 0, "gave_up"),
            (plain[1], "queued_for_retry", -2, 2, 0, "checkpoint_incorrect"),
            (with_variant, "queued_for_retry", -1, 7, 1, "clean_correct"),
            (sec2_plain[0], "queued_for_retry", 3, 4, 0, "assisted_correct"),
            (plain[2], "queued_for_retry", 13, 14, 2, "clean_correct"),
        ]
        for key, state, offset, interval, stage, reason in rows:
            _progress(
                connection,
                learner_id,
                key,
                state=state,
                due=now + timedelta(days=offset),
                interval=interval,
                stage=stage,
                reason=reason,
                attempted=now + timedelta(days=offset - interval),
            )
        # Cleared through the whole ladder, newest first in the cleared list.
        for index, key in enumerate(plain[3:5]):
            _progress(
                connection,
                learner_id,
                key,
                state="correct",
                due=None,
                interval=None,
                stage=3,
                reason="clean_correct",
                attempted=now - timedelta(days=1 + index),
            )
        # Never part of the queue: right first time, and still being attempted.
        _progress(
            connection, learner_id, plain[5], state="correct", due=None, interval=None,
            stage=0, reason="clean_correct", attempted=now,
        )
        _progress(
            connection, learner_id, plain[6], state="attempting", due=None, interval=None,
            stage=0, reason="incorrect", attempted=now,
        )
        # Another learner's rows, including one on the same question.
        _progress(
            connection, other_id, plain[0], due=now - timedelta(days=9), interval=2,
            stage=0, reason="gave_up", attempted=now - timedelta(days=11),
        )
        _progress(
            connection, other_id, plain[7], due=now + timedelta(days=1), interval=2,
            stage=0, reason="gave_up", attempted=now - timedelta(days=1),
        )

    repository = PostgresReviewQueueRepository(url)
    service = ReviewQueueService(catalogue, repository, str(learner_id))
    response = service.queue()
    ReviewQueueResponse.model_validate(response)
    items = response["items"]
    assert [item["question_key"] for item in items] == [row[0] for row in rows]
    assert [item["state"] for item in items] == ["due", "due", "due", "scheduled", "scheduled"]
    assert [item["reason"] for item in items] == [row[5] for row in rows]
    assert [(item["step"], item["interval_days"]) for item in items] == [
        (1, 2),
        (1, 2),
        (2, 7),
        (1, 4),
        (3, 14),
    ]
    assert {item["stage_count"] for item in items} == {REVIEW_STAGE_COUNT}
    assert [item["course_key"] for item in items] == [SEC1, SEC1, SEC1, SEC2, SEC1]
    assert [item["variant_available"] for item in items] == [False, False, True, False, False]
    assert all(item["due_at"].utcoffset() == timedelta(0) for item in items)
    assert response["clock"]["server_time"].utcoffset() == timedelta(0)
    assert response["next_due_at"].utcoffset() == timedelta(0)
    assert [item["due_in_days"] <= 0 for item in items] == [True, True, True, False, False]
    assert items[4]["due_in_days"] in {13, 14}
    assert response["counts"] == {"due": 3, "scheduled": 2, "cleared": 2}
    assert abs(response["next_due_at"] - (now + timedelta(days=3))) < timedelta(seconds=1)
    assert abs(response["clock"]["server_time"] - datetime.now(UTC)) < timedelta(minutes=1)

    assert [i["question_key"] for i in service.queue(state="due")["items"]] == [
        row[0] for row in rows[:3]
    ]
    assert [i["question_key"] for i in service.queue(state="scheduled")["items"]] == [
        row[0] for row in rows[3:]
    ]
    done = service.queue(state="cleared")["items"]
    assert [i["question_key"] for i in done] == plain[3:5]
    assert all(i["state"] == "cleared" and i["due_at"] is None for i in done)
    assert all(i["cleared_at"] is not None and i["step"] == REVIEW_STAGE_COUNT for i in done)

    # Keyset pages from SQL cover every row once, in the same order.
    paged = [i["question_key"] for i in iterate_queue(service, limit=2)]
    assert paged == [row[0] for row in rows]
    assert [i["question_key"] for i in iterate_queue(service, state="cleared", limit=1)] == (
        plain[3:5]
    )

    # Course filter.
    sec2 = service.queue(course_key=SEC2)
    assert [i["question_key"] for i in sec2["items"]] == [sec2_plain[0]]
    assert sec2["counts"] == {"due": 0, "scheduled": 1, "cleared": 0}

    # The other learner sees only their own two rows.
    other = ReviewQueueService(catalogue, repository, str(other_id)).queue()
    assert [i["question_key"] for i in other["items"]] == [plain[0], plain[7]]
    assert other["counts"] == {"due": 1, "scheduled": 1, "cleared": 0}
    assert other["learner_id"] == str(other_id)

    # A learner with nothing recorded gets a valid empty queue.
    with psycopg.connect(url, row_factory=dict_row) as connection:
        empty_id = _learner(connection, "empty")
        _enrol(connection, empty_id, SEC1)
    empty = ReviewQueueService(catalogue, repository, str(empty_id)).queue()
    assert empty["items"] == [] and empty["next_cursor"] is None
    assert empty["counts"] == {"due": 0, "scheduled": 0, "cleared": 0}
    assert empty["remaining_today"] == DAILY_REVIEW_LIMIT


@pytest.mark.postgres
def test_a_real_give_up_and_the_daily_cap_show_in_the_queue(
    catalogue, authored_questions, wrong_answers
) -> None:
    url = _database_url()
    plain, _ = _keys(catalogue, SEC1)
    placements = _placements([catalogue.reports[SEC1]])
    with psycopg.connect(url, row_factory=dict_row) as connection:
        learner_id = _learner(connection, "engine")
    engine = PostgresPracticeEngine(url, catalogue.questions, str(learner_id), allow_drafts=True)
    repository = PostgresReviewQueueRepository(url)
    service = ReviewQueueService(catalogue, repository, str(learner_id))

    # With no review started today the limit shown is the limit the engine enforces.
    with repository.reader(str(learner_id)) as reader:
        assert reader.remaining_today() == DAILY_REVIEW_LIMIT
    assert service.queue()["remaining_today"] == DAILY_REVIEW_LIMIT

    key = plain[0]
    created = engine.create_session(
        question_count=1,
        ordered_question_keys=[key],
        context={
            "lesson_key": placements[key].lesson_key,
            "mode": "guided_practice",
            "selection_reason": "configured_lesson_pool",
        },
        idempotency_key=str(uuid4()),
    )
    engine.next_question(created["session_id"])
    # Give up unlocks after two counted incorrect attempts.
    for _ in range(2):
        engine.submit_attempt(
            session_id=created["session_id"],
            stable_key=key,
            revision=authored_questions[key].revision,
            answers=wrong_answers(key),
            idempotency_key=str(uuid4()),
        )
    # Still being attempted: not in the queue yet.
    assert service.queue()["items"] == []
    engine.give_up(created["session_id"], key)

    response = service.queue()
    assert [(i["question_key"], i["state"], i["reason"]) for i in response["items"]] == [
        (key, "scheduled", "gave_up")
    ]
    item = response["items"][0]
    assert (item["step"], item["interval_days"], item["review_stage"]) == (1, 2, 0)
    assert item["due_in_days"] in {1, 2, 3}
    assert item["lesson_key"] == placements[key].lesson_key
    assert response["counts"] == {"due": 0, "scheduled": 1, "cleared": 0}
    assert response["next_due_at"] == item["due_at"]

    # Bring it due, start a two-question review session, and the allowance drops by two.
    with psycopg.connect(url, row_factory=dict_row) as connection:
        connection.execute(
            "update question_progress set due_at = now() - interval '1 hour' where student_id = %s",
            (learner_id,),
        )
    assert service.queue()["counts"] == {"due": 1, "scheduled": 0, "cleared": 0}
    # The engine reuses an active session of the same lesson, so review under another lesson.
    other_lesson = next(
        placement.lesson_key
        for placement in placements.values()
        if placement.lesson_key != placements[key].lesson_key
    )
    engine.create_session(
        question_count=2,
        ordered_question_keys=[key, plain[1]],
        context={
            "lesson_key": other_lesson,
            "mode": "retry_review",
            "selection_reason": "required_retry",
        },
        idempotency_key=str(uuid4()),
    )
    after = service.queue()
    assert after["daily_limit"] == DAILY_REVIEW_LIMIT
    assert after["remaining_today"] == DAILY_REVIEW_LIMIT - 2
    with psycopg.connect(url, row_factory=dict_row) as connection:
        assert after["remaining_today"] == engine._daily_retry_capacity(connection)


@pytest.mark.postgres
def test_a_queue_read_cannot_write(catalogue) -> None:
    url = _database_url()
    with psycopg.connect(url, row_factory=dict_row) as connection:
        learner_id = _learner(connection, "read-only")
    repository = PostgresReviewQueueRepository(url)
    with pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        with repository.reader(str(learner_id)) as reader:
            reader.connection.execute(
                "update question_progress set review_stage = 0 where student_id = %s",
                (learner_id,),
            )
