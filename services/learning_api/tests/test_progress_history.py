"""Lesson history and practice days: pure rules and the local SQLite adapter."""

from __future__ import annotations

import asyncio
import sqlite3
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from question_bank.practice import solution_for

from learning_api.config import Settings
from learning_api.engagement_policy import activity_day
from learning_api.main import create_app
from learning_api.progress_history_repository import (
    PILOT_DEFAULT_TIMEZONE,
    LearnerClock,
    SQLiteProgressHistoryRepository,
    local_days,
    local_range_bounds,
)
from learning_api.progress_history_service import (
    DEFAULT_PRACTICE_DAY_SPAN,
    MAX_PRACTICE_DAY_SPAN,
    progress_word,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
LESSON = "n1-lesson-01"
HISTORY = f"/api/v1/progress/lessons/{LESSON}/history"
DAYS = "/api/v1/progress/practice-days"


def application(tmp_path: Path, *, learner_id: str = "development-learner"):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            practice_database=tmp_path / "practice.sqlite3",
            development_learner_id=learner_id,
        )
    )


def request(app, method: str, path: str, **kwargs):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def start_session(app, key: str) -> str:
    response = request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        headers={"Idempotency-Key": key},
        json={"lesson_key": LESSON, "mode": "guided_practice"},
    )
    assert response.status_code in {200, 201}, response.text
    return response.json()["session_id"]


def current(app, session_id: str) -> dict:
    response = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next")
    assert response.status_code == 200, response.text
    return response.json()


def submit(app, session_id: str, question: dict, answers: dict, key: str) -> dict:
    response = request(
        app,
        "POST",
        "/api/v1/attempts",
        headers={"Idempotency-Key": key},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": answers,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def canonical(authored_questions, question_key: str) -> dict:
    return {
        str(part["position"]): part["canonical_answer"]
        for part in solution_for(authored_questions[question_key])["parts"]
    }


# --- pure rules ---------------------------------------------------------------


def test_jakarta_day_boundary_splits_2330_and_0030():
    late = datetime(2026, 11, 10, 16, 30, tzinfo=UTC)  # 23:30 on 10 November in Jakarta
    early = datetime(2026, 11, 10, 17, 30, tzinfo=UTC)  # 00:30 on 11 November in Jakarta

    assert activity_day(late, PILOT_DEFAULT_TIMEZONE) == date(2026, 11, 10)
    assert activity_day(early, PILOT_DEFAULT_TIMEZONE) == date(2026, 11, 11)
    assert local_days(
        [late, early, late], PILOT_DEFAULT_TIMEZONE, date(2026, 11, 1), date(2026, 11, 30)
    ) == [date(2026, 11, 10), date(2026, 11, 11)]
    # The range is applied to the local day, not the UTC date.
    assert local_days(
        [late, early], PILOT_DEFAULT_TIMEZONE, date(2026, 11, 11), date(2026, 11, 11)
    ) == [date(2026, 11, 11)]


def test_range_bounds_are_local_midnights():
    start, end = local_range_bounds(
        date(2026, 11, 10), date(2026, 11, 11), PILOT_DEFAULT_TIMEZONE
    )

    assert start == datetime(2026, 11, 9, 17, 0, tzinfo=UTC)
    assert end == datetime(2026, 11, 11, 17, 0, tzinfo=UTC)
    # A timezone with daylight saving still covers each local day exactly.
    start, end = local_range_bounds(date(2026, 3, 29), date(2026, 3, 29), "Europe/London")
    assert end - start == timedelta(hours=23)


def test_naive_timestamps_are_refused():
    with pytest.raises(ValueError):
        local_days([datetime(2026, 11, 10, 16, 30)], PILOT_DEFAULT_TIMEZONE, date.min, date.max)


def test_progress_words_cover_every_lesson_state():
    assert [
        progress_word(state)
        for state in (
            "not_started",
            "in_progress",
            "practice_completed",
            "proficient",
            "mastered",
        )
    ] == ["Not started", "Started", "Started", "Learned", "Mastered"]


# --- local SQLite adapter through the API ----------------------------------------


def test_empty_history_and_no_practice_days(tmp_path):
    app = application(tmp_path)

    history = request(app, "GET", HISTORY)
    days = request(app, "GET", DAYS)

    assert history.status_code == 200, history.text
    assert history.json() == {
        "learner_id": "development-learner",
        "course_key": "g3-sec1-math",
        "lesson_key": LESSON,
        "lesson_title": "Primes and prime factorisation",
        "state": "not_started",
        "progress_word": "Not started",
        "sessions": [],
    }
    assert days.status_code == 200, days.text
    body = days.json()
    today = activity_day(datetime.now(UTC), PILOT_DEFAULT_TIMEZONE)
    assert body["timezone"] == PILOT_DEFAULT_TIMEZONE
    assert body["source"] == "learning_activity"
    assert body["days"] == []
    assert date.fromisoformat(body["to_date"]) in {today, today + timedelta(days=1)}
    assert (
        date.fromisoformat(body["to_date"]) - date.fromisoformat(body["from_date"])
    ).days == DEFAULT_PRACTICE_DAY_SPAN - 1


def test_unknown_lesson_history_is_not_found(tmp_path):
    app = application(tmp_path)

    missing = request(app, "GET", "/api/v1/progress/lessons/n9-lesson-99/history")
    malformed = request(app, "GET", "/api/v1/progress/lessons/Not%20A%20Key/history")

    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "lesson_not_found"
    assert malformed.status_code == 422


def test_completed_session_history_counts_first_try_hints_and_give_ups(
    tmp_path, authored_questions, wrong_answers
):
    app = application(tmp_path)
    session_id = start_session(app, "history-session")

    # An active session is not history yet.
    assert request(app, "GET", HISTORY).json()["sessions"] == []

    position = 0
    while True:
        state = current(app, session_id)
        if state["status"] == "completed":
            break
        question = state["question"]
        key = question["stable_key"]
        position += 1
        if position == 1:
            # Wrong, then right: correct in the end but not first try.
            submit(app, session_id, question, wrong_answers(key), "history-wrong-1")
        if position == 2:
            hint = request(
                app,
                "POST",
                f"/api/v1/practice-sessions/{session_id}/questions/{key}/hints/1",
            )
            assert hint.status_code == 200, hint.text
        if position == 3:
            # Two counted incorrect attempts unlock Give up.
            submit(app, session_id, question, wrong_answers(key), "history-wrong-3a")
            submit(app, session_id, question, wrong_answers(key), "history-wrong-3b")
            gave_up = request(
                app,
                "POST",
                f"/api/v1/practice-sessions/{session_id}/questions/{key}/give-up",
            )
            assert gave_up.status_code == 200, gave_up.text
            continue
        result = submit(
            app, session_id, question, canonical(authored_questions, key), f"history-{position}"
        )
        assert result["correct"] is True

    response = request(app, "GET", HISTORY)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["state"] == "practice_completed"
    assert body["progress_word"] == "Started"
    assert len(body["sessions"]) == 1
    session = body["sessions"][0]
    count = session["question_count"]
    assert count == position
    assert session == {
        "session_id": session_id,
        "mode": "guided_practice",
        "completed_at": session["completed_at"],
        "question_count": count,
        "correct_first_try": count - 2,
        "correct_count": count - 1,
        "gave_up_count": 1,
        "eventual_correct_percentage": round(100 * (count - 1) / count, 2),
        "hints_used": 1,
    }
    assert datetime.fromisoformat(session["completed_at"]).utcoffset() == timedelta(0)
    # The lesson's own percentage uses the same rule.
    lesson = next(
        item
        for item in request(app, "GET", "/api/v1/progress").json()["lessons"]
        if item["lesson_key"] == LESSON
    )
    assert lesson["eventual_correct_percentage"] == session["eventual_correct_percentage"]
    # No answers, solutions or question content leave through history.
    assert "answer" not in response.text and "solution" not in response.text

    days = request(app, "GET", DAYS).json()
    today = activity_day(datetime.now(UTC), PILOT_DEFAULT_TIMEZONE)
    practised = {date.fromisoformat(day) for day in days["days"]}
    # The session can straddle local midnight; otherwise it is exactly today.
    assert practised and practised <= {today - timedelta(days=1), today}


def test_practice_day_range_limits(tmp_path):
    app = application(tmp_path)

    reversed_range = request(app, "GET", DAYS, params={"from": "2026-11-10", "to": "2026-11-09"})
    too_long = request(
        app,
        "GET",
        DAYS,
        params={
            "from": "2026-01-01",
            "to": (date(2026, 1, 1) + timedelta(days=MAX_PRACTICE_DAY_SPAN)).isoformat(),
        },
    )
    longest = request(
        app,
        "GET",
        DAYS,
        params={
            "from": "2026-01-01",
            "to": (date(2026, 1, 1) + timedelta(days=MAX_PRACTICE_DAY_SPAN - 1)).isoformat(),
        },
    )
    malformed = request(app, "GET", DAYS, params={"from": "10 November"})
    one_day = request(app, "GET", DAYS, params={"from": "2026-11-10", "to": "2026-11-10"})

    assert reversed_range.status_code == 422
    assert reversed_range.json()["error"]["code"] == "practice_days_range_invalid"
    assert too_long.status_code == 422
    assert too_long.json()["error"]["code"] == "practice_days_range_too_long"
    assert longest.status_code == 200
    assert malformed.status_code == 422
    assert one_day.status_code == 200
    assert (one_day.json()["from_date"], one_day.json()["to_date"]) == (
        "2026-11-10",
        "2026-11-10",
    )


def test_sqlite_days_use_local_dates_and_stay_with_their_learner(tmp_path):
    database = tmp_path / "practice.sqlite3"
    with sqlite3.connect(database) as connection:
        connection.executescript(
            """
            create table learner_practice_sessions (session_id text, learner_id text);
            create table learner_checkpoint_sessions (session_id text, learner_id text);
            create table attempts (session_id text, created_at text);
            create table learner_lesson_section_progress (learner_id text, completed_at text);
            insert into learner_practice_sessions values ('s-a', 'learner-a'), ('s-b', 'learner-b');
            insert into learner_checkpoint_sessions values ('c-a', 'learner-a');
            insert into attempts values
                ('s-a', '2026-11-10T16:30:00+00:00'),
                ('s-a', '2026-11-10T17:30:00+00:00'),
                ('c-a', '2026-11-13T02:00:00+00:00'),
                ('s-b', '2026-11-20T05:00:00+00:00');
            insert into learner_lesson_section_progress values
                ('learner-a', '2026-11-14T16:59:59+00:00'),
                ('learner-b', '2026-11-21T05:00:00+00:00');
            """
        )
    repository = SQLiteProgressHistoryRepository(database)
    clock = LearnerClock(PILOT_DEFAULT_TIMEZONE, False, date(2026, 11, 30))

    november = repository.practice_days("learner-a", date(2026, 11, 1), date(2026, 11, 30), clock)
    narrowed = repository.practice_days("learner-a", date(2026, 11, 11), date(2026, 11, 13), clock)
    other = repository.practice_days("learner-b", date(2026, 11, 1), date(2026, 11, 30), clock)

    assert november == [
        date(2026, 11, 10),
        date(2026, 11, 11),
        date(2026, 11, 13),
        date(2026, 11, 14),
    ]
    assert narrowed == [date(2026, 11, 11), date(2026, 11, 13)]
    assert other == [date(2026, 11, 20), date(2026, 11, 21)]
    assert repository.practice_days("nobody", date(2026, 11, 1), date(2026, 11, 30), clock) == []
    # A database with no practice tables yet has no history and no days.
    empty = SQLiteProgressHistoryRepository(tmp_path / "empty.sqlite3")
    assert empty.lesson_history("learner-a", LESSON) == []
    assert empty.practice_days("learner-a", date(2026, 11, 1), date(2026, 11, 30), clock) == []
