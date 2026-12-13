"""Lesson history and practice days for real invited learners on disposable PostgreSQL."""

from __future__ import annotations

import asyncio
import os
import secrets
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from question_bank.practice import solution_for

from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue
from learning_api.engagement_policy import EngagementPolicy, activity_day
from learning_api.engagement_repository import EngagementRepository
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.identity_repository import invitation_digest
from learning_api.main import create_app
from learning_api.progress_history_repository import PILOT_DEFAULT_TIMEZONE

pytestmark = pytest.mark.postgres

ROOT = Path(__file__).resolve().parents[3]
CATALOGUE = CourseCatalogue(ROOT, allow_drafts=True)
QUESTIONS = {question.stable_key: question for question in CATALOGUE.all_questions}
SEC1 = "g3-sec1-math"
LESSON = "n1-lesson-01"
HISTORY = f"/api/v1/progress/lessons/{LESSON}/history"
DAYS = "/api/v1/progress/practice-days"
NOVEMBER = {"from": "2026-11-01", "to": "2026-11-30"}


def _database_url() -> str:
    value = os.environ.get("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated, imported disposable database")
    return value


def _request(app, method: str, path: str, token: str, **kwargs):
    async def send():
        headers = dict(kwargs.pop("headers", {}))
        headers["Authorization"] = f"Bearer {token}"
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


@pytest.fixture
def context():
    """Two invited Secondary 1 learners and one signed-in user with no enrolment."""

    return _context(_database_url())


@pytest.fixture
def isolated_context():
    """The same learners in a private copy of the database.

    XP evidence is append-only, so a test that records it uses its own copy and
    leaves nothing behind for tests that copy the shared database as a template.
    """

    parent = _database_url()
    name = "progress_history_test_" + uuid4().hex
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(
            sql.SQL("create database {} template {}").format(
                sql.Identifier(name), sql.Identifier(conninfo_to_dict(parent)["dbname"])
            )
        )
    try:
        yield _context(make_conninfo(parent, dbname=name))
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database if exists {} with (force)").format(sql.Identifier(name))
            )


def _context(database_url: str) -> dict:
    people = {
        name: (secrets.token_urlsafe(24), str(uuid4()), f"{name}.{uuid4().hex}@example.test")
        for name in ("ana", "budi", "outsider")
    }
    codes = {}
    with psycopg.connect(database_url) as connection:
        version = connection.execute(
            """
            select versions.id from course_versions versions
            join courses on courses.id = versions.course_id
            where courses.course_key = %s and versions.is_current
            """,
            (SEC1,),
        ).fetchone()
        assert version is not None, f"Import {SEC1} before running PostgreSQL tests"
        for name, (_, learner_id, email) in people.items():
            connection.execute(
                "insert into auth.users(id, email) values (%s, %s)", (learner_id, email)
            )
            if name == "outsider":
                continue
            codes[name] = secrets.token_urlsafe(32)
            connection.execute(
                """
                insert into beta_invitations (token_sha256, email, course_version_id, expires_at, participant)
                values (%s, %s, %s, %s, 'adult')
                """,
                (
                    invitation_digest(codes[name]),
                    email,
                    version[0],
                    datetime.now(UTC) + timedelta(hours=1),
                ),
            )
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
        ),
        token_verifier=StaticTokenVerifier(
            {
                token: AuthenticatedLearner(learner_id, "authenticated", email)
                for token, learner_id, email in people.values()
            }
        ),
    )
    for name, code in codes.items():
        accepted = _request(
            app,
            "POST",
            "/api/v1/onboarding/accept-invitation",
            people[name][0],
            json={"invitation_code": code, "display_name": name.title()},
        )
        assert accepted.status_code == 200, accepted.text
    return {
        "app": app,
        "database_url": database_url,
        "tokens": {name: values[0] for name, values in people.items()},
        "ids": {name: values[1] for name, values in people.items()},
    }


def _answers(question_key: str) -> dict:
    return {
        str(part["position"]): part["canonical_answer"]
        for part in solution_for(QUESTIONS[question_key])["parts"]
    }


def _complete_session(app, token: str, prefix: str, *, hint_on_first: bool = False) -> str:
    created = _request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        token,
        headers={"Idempotency-Key": f"{prefix}-create"},
        json={"lesson_key": LESSON, "mode": "guided_practice"},
    )
    assert created.status_code in {200, 201}, created.text
    session_id = created.json()["session_id"]
    attempt = 0
    while True:
        current = _request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next", token)
        assert current.status_code == 200, current.text
        if current.json()["status"] == "completed":
            return session_id
        question = current.json()["question"]
        attempt += 1
        if hint_on_first and attempt == 1:
            hint = _request(
                app,
                "POST",
                f"/api/v1/practice-sessions/{session_id}/questions/"
                f"{question['stable_key']}/hints/1",
                token,
            )
            assert hint.status_code == 200, hint.text
        submitted = _request(
            app,
            "POST",
            "/api/v1/attempts",
            token,
            headers={"Idempotency-Key": f"{prefix}-{attempt}"},
            json={
                "session_id": session_id,
                "question_key": question["stable_key"],
                "question_revision": question["revision"],
                "answers": _answers(question["stable_key"]),
            },
        )
        assert submitted.status_code == 200, submitted.text
        assert submitted.json()["correct"] is True


def test_history_is_empty_then_lists_completed_sessions_newest_first(context):
    app, tokens = context["app"], context["tokens"]

    empty = _request(app, "GET", HISTORY, tokens["ana"])
    assert empty.status_code == 200, empty.text
    assert empty.json()["sessions"] == []
    assert empty.json()["state"] == "not_started"
    assert empty.json()["progress_word"] == "Not started"

    first = _complete_session(app, tokens["ana"], "ana-first", hint_on_first=True)
    with psycopg.connect(context["database_url"]) as connection:
        # A wrong-then-right question: correct in the end, not first try.
        connection.execute(
            """
            update session_questions set incorrect_attempts = 1
            where practice_session_id = %s and position = 2
            """,
            (first,),
        )
        # Make the order of the two sessions certain.
        connection.execute(
            "update practice_sessions set completed_at = completed_at - interval '1 day', "
            "created_at = created_at - interval '1 day' where id = %s",
            (first,),
        )
    second = _complete_session(app, tokens["ana"], "ana-second")

    response = _request(app, "GET", HISTORY, tokens["ana"])
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["learner_id"] == context["ids"]["ana"]
    assert (body["course_key"], body["lesson_key"]) == (SEC1, LESSON)
    assert body["state"] == "proficient"
    assert body["progress_word"] == "Learned"
    assert [item["session_id"] for item in body["sessions"]] == [second, first]
    newest, oldest = body["sessions"]
    count = oldest["question_count"]
    assert count > 2
    assert oldest == {
        "session_id": first,
        "mode": "guided_practice",
        "completed_at": oldest["completed_at"],
        "question_count": count,
        "correct_first_try": count - 1,
        "correct_count": count,
        "gave_up_count": 0,
        "eventual_correct_percentage": 100.0,
        "hints_used": 1,
    }
    assert (newest["correct_first_try"], newest["hints_used"]) == (count, 0)
    assert datetime.fromisoformat(newest["completed_at"]) > datetime.fromisoformat(
        oldest["completed_at"]
    )
    assert "answer" not in response.text and "solution" not in response.text


def test_history_and_days_stay_with_their_learner(context):
    app, tokens = context["app"], context["tokens"]
    _complete_session(app, tokens["ana"], "ana-own")

    budi_history = _request(app, "GET", HISTORY, tokens["budi"])
    budi_days = _request(app, "GET", DAYS, tokens["budi"])
    ana_days = _request(app, "GET", DAYS, tokens["ana"])

    assert budi_history.status_code == 200
    assert budi_history.json()["learner_id"] == context["ids"]["budi"]
    assert budi_history.json()["sessions"] == []
    assert budi_days.json()["days"] == []
    assert len(ana_days.json()["days"]) >= 1
    assert ana_days.json()["source"] == "learning_activity"
    assert ana_days.json()["timezone"] == PILOT_DEFAULT_TIMEZONE


def test_routes_require_sign_in_enrolment_and_an_owned_lesson(context):
    app, tokens = context["app"], context["tokens"]

    for path in (HISTORY, DAYS):
        assert _request(app, "GET", path, "not-a-token").status_code == 401
        refused = _request(app, "GET", path, tokens["outsider"])
        assert refused.status_code == 403, refused.text
    # A Secondary 2 lesson is outside this learner's enrolment.
    sec2_lesson = CATALOGUE.reports["g3-sec2-math"].lessons[0].stable_key
    other_course = _request(
        app, "GET", f"/api/v1/progress/lessons/{sec2_lesson}/history", tokens["ana"]
    )
    assert other_course.status_code == 404
    assert other_course.json()["error"]["code"] == "lesson_not_found"


def test_activity_days_follow_the_jakarta_calendar_and_the_requested_range(context):
    app, tokens, learner = context["app"], context["tokens"], context["ids"]["ana"]
    _complete_session(app, tokens["ana"], "ana-boundary")
    with psycopg.connect(context["database_url"]) as connection:
        sections = [
            row[0]
            for row in connection.execute("select id from lesson_sections limit 2").fetchall()
        ]
        assert len(sections) == 2
        # 23:30 on 10 November and 00:30 on 11 November in Jakarta.
        for section, instant in zip(
            sections,
            (datetime(2026, 11, 10, 16, 30, tzinfo=UTC), datetime(2026, 11, 10, 17, 30, tzinfo=UTC)),
            strict=True,
        ):
            connection.execute(
                """
                insert into learner_lesson_section_progress
                    (student_id, lesson_section_id, completed_at)
                values (%s, %s, %s)
                """,
                (learner, section, instant),
            )
        # Answered questions: the last second of 12 November and the first of 13 November.
        for number, instant in enumerate(
            (
                datetime(2026, 11, 12, 16, 59, 59, tzinfo=UTC),
                datetime(2026, 11, 12, 17, 0, 0, tzinfo=UTC),
            ),
            start=90,
        ):
            connection.execute(
                """
                insert into attempts (
                    student_id, session_question_id, question_version_id, attempt_number,
                    idempotency_key, answers, result, is_correct, marks_awarded, submitted_at
                )
                select student_id, session_question_id, question_version_id, %s,
                       %s, answers, result, is_correct, marks_awarded, %s
                from attempts where student_id = %s limit 1
                """,
                (number, f"boundary-{number}-{uuid4().hex}", instant, learner),
            )

    november = _request(app, "GET", DAYS, tokens["ana"], params=NOVEMBER)
    narrowed = _request(
        app, "GET", DAYS, tokens["ana"], params={"from": "2026-11-11", "to": "2026-11-12"}
    )
    default = _request(app, "GET", DAYS, tokens["ana"])

    assert november.status_code == 200, november.text
    assert november.json() == {
        "learner_id": learner,
        "timezone": "Asia/Jakarta",
        "today": november.json()["today"],
        "from_date": "2026-11-01",
        "to_date": "2026-11-30",
        "source": "learning_activity",
        "days": ["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"],
    }
    assert narrowed.json()["days"] == ["2026-11-11", "2026-11-12"]
    # With no range, the window ends on the learner's server-decided today.
    today = activity_day(datetime.now(UTC), "Asia/Jakarta")
    assert date.fromisoformat(default.json()["today"]) in {today, today + timedelta(days=1)}
    assert default.json()["to_date"] == default.json()["today"]
    assert default.json()["today"] in default.json()["days"] or (
        (date.fromisoformat(default.json()["today"]) - timedelta(days=1)).isoformat()
        in default.json()["days"]
    )


def test_range_limits(context):
    app, token = context["app"], context["tokens"]["ana"]

    reversed_range = _request(
        app, "GET", DAYS, token, params={"from": "2026-11-10", "to": "2026-11-09"}
    )
    too_long = _request(app, "GET", DAYS, token, params={"from": "2025-01-01", "to": "2026-01-02"})
    longest = _request(app, "GET", DAYS, token, params={"from": "2025-01-01", "to": "2026-01-01"})

    assert reversed_range.status_code == 422
    assert reversed_range.json()["error"]["code"] == "practice_days_range_invalid"
    assert too_long.status_code == 422
    assert too_long.json()["error"]["code"] == "practice_days_range_too_long"
    assert longest.status_code == 200, longest.text


def test_engagement_learners_get_the_same_days_as_their_streak(isolated_context):
    context = isolated_context
    app, tokens, learner = context["app"], context["tokens"], context["ids"]["ana"]
    # Practice today earns no XP here, so it must not appear once engagement decides the days.
    _complete_session(app, tokens["ana"], "ana-engagement")
    policy = EngagementPolicy.model_validate(
        {
            "policy_key": f"test-practice-days-{uuid4().hex}",
            "timezone": "Asia/Singapore",
            "daily_xp_cap": 100,
            "time_assignment": "server_receipt",
            "week_boundary": "monday_0000",
            "rules": [
                {
                    "subject": "maths",
                    "action": "practice_completed",
                    "points": 10,
                    "qualifies_streak": True,
                },
                {
                    "subject": "maths",
                    "action": "checkpoint_passed",
                    "points": 5,
                    "qualifies_streak": False,
                },
            ],
        }
    )
    moment = {"now": datetime(2026, 11, 10, 15, 30, tzinfo=UTC)}
    engagement = EngagementRepository(context["database_url"], clock=lambda: moment["now"])
    engagement.register_policy(policy)
    engagement.register_account(learner, policy.policy_key)
    # 23:30 on 10 November and 00:30 on 11 November in Singapore.
    engagement.award(learner, subject="maths", action="practice_completed", source_key="late")
    moment["now"] = datetime(2026, 11, 10, 16, 30, tzinfo=UTC)
    engagement.award(learner, subject="maths", action="practice_completed", source_key="early")
    # A reversed award and a non-qualifying award are not streak days.
    moment["now"] = datetime(2026, 11, 14, 4, 0, tzinfo=UTC)
    reversed_award = engagement.award(
        learner, subject="maths", action="practice_completed", source_key="reversed"
    )
    engagement.reverse(learner, reversed_award["event_id"], reason_code="test_correction")
    moment["now"] = datetime(2026, 11, 16, 4, 0, tzinfo=UTC)
    engagement.award(learner, subject="maths", action="checkpoint_passed", source_key="no-streak")
    moment["now"] = datetime(2026, 11, 30, 4, 0, tzinfo=UTC)
    streak = engagement.progress(learner)["streak"]

    response = _request(app, "GET", DAYS, tokens["ana"], params=NOVEMBER)
    wide = _request(app, "GET", DAYS, tokens["ana"])
    other = _request(app, "GET", DAYS, tokens["budi"], params=NOVEMBER)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["timezone"] == "Asia/Singapore"
    assert body["source"] == "engagement_streak"
    assert body["days"] == ["2026-11-10", "2026-11-11"]
    assert streak["last_activity_day"] == body["days"][-1]
    assert streak["longest_days"] == len(body["days"])
    # Today's unrewarded practice is not a streak day, so it is not a practice day either.
    assert wide.json()["today"] not in wide.json()["days"]
    # Another learner keeps the pilot calendar and their own days.
    assert other.json()["timezone"] == PILOT_DEFAULT_TIMEZONE
    assert other.json()["source"] == "learning_activity"
    assert other.json()["days"] == []
