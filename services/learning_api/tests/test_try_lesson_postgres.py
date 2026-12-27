"""Try a free lesson against PostgreSQL: stored as hashes, claimed once into the student's progress."""

from __future__ import annotations

import os
from uuid import uuid4

import psycopg
import pytest
from test_admin import request

from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api import try_lesson as try_lesson_module
from learning_api.main import create_app
from learning_api.try_lesson import TOKEN_HEADER, TRY_PLANS

pytestmark = pytest.mark.postgres


@pytest.fixture(autouse=True)
def _plan_content_counts_as_published(monkeypatch):
    # Most of the plan is still draft; visitors only get published content (test_try_lesson.py).
    monkeypatch.setattr(try_lesson_module, "_published", lambda item: True)


@pytest.fixture
def url():
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Requires a disposable database")
    return value


def _student(url, course_key="g3-sec1-math"):
    learner = str(uuid4())
    email = f"{learner}@example.invalid"
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id,email) values(%s,%s)", (learner, email))
        connection.execute("insert into profiles(id,role,email,display_name) values(%s,'student',%s,'Trial')",
                           (learner, email))
        connection.execute(
            "insert into course_enrolments(student_id,course_id,course_version_id) select %s,c.id,v.id "
            "from courses c join course_versions v on v.course_id=c.id where c.course_key=%s and v.is_current",
            (learner, course_key),
        )
    return learner


def _app(url):
    settings = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                        rate_limits_enabled=False, try_lesson_enabled=True, try_lesson_levels=("sec1", "sec3"),
                        allow_draft_content=True)
    return create_app(settings)


def _finish(app, level="sec1", read=("n1-01-prime-factorisation", "n1-01-example-3")):
    started = request(app, "POST", "/api/v1/try-lesson/start", json={"level": level, "lang": "id"})
    assert started.status_code == 201, started.text
    token = started.json()["token"]
    key = TRY_PLANS[level].question_keys[0]
    assert request(app, "POST", "/api/v1/try-lesson/answer", headers={TOKEN_HEADER: token},
                   json={"question_key": key, "answers": {"1": "2^2*3^3*7"}}).json()["correct"] is True
    result = request(app, "POST", "/api/v1/try-lesson/finish", headers={TOKEN_HEADER: token},
                     json={"sections_read": list(read)})
    assert result.status_code == 200, result.text
    return token, result.json()


def test_attempt_is_stored_without_the_token_or_answers_and_claimed_once(url):
    app = _app(url)
    token, result = _finish(app)
    with psycopg.connect(url) as connection:
        row = connection.execute(
            "select token_sha256, questions::text, status, student_id, ip_sha256 from guest_lesson_attempts "
            "where status = 'finished' order by created_at desc limit 1").fetchone()
    assert row[0] != token and token not in row[1] and "2^2" not in row[1]
    assert row[2] == "finished" and row[3] is None

    learner = _student(url)
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(learner, "student", "kid@example.invalid")
    claimed = request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": result["claim_code"]})
    assert claimed.status_code == 200, claimed.text
    assert claimed.json()["counted"] is True and claimed.json()["sections_counted"] == 2
    progress = request(app, "GET", "/api/v1/lessons/n1-lesson-01/section-progress").json()
    assert sorted(progress["completed_section_keys"]) == ["n1-01-example-3", "n1-01-prime-factorisation"]
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select count(*) from guest_lesson_attempts where student_id = %s and status = 'claimed'",
            (learner,)).fetchone()[0] == 1

    other = _student(url)
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(other, "student", "o@example.invalid")
    assert request(app, "POST", "/api/v1/try-lesson/claim",
                   json={"claim_code": result["claim_code"]}).status_code == 404


def test_a_lesson_from_another_level_is_kept_but_not_counted(url):
    app = _app(url)
    _token, result = _finish(app)
    learner = _student(url, "g3-sec2-math")
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(learner, "student", "k@example.invalid")
    claimed = request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": result["claim_code"]}).json()
    assert claimed["status"] == "claimed" and claimed["counted"] is False and claimed["reason"] == "course_not_found"


def test_expired_unclaimed_attempts_are_erased(url):
    app = _app(url)
    _finish(app)
    with psycopg.connect(url) as connection:
        connection.execute("update guest_lesson_attempts set claim_expires_at = now() - interval '1 minute', "
                           "expires_at = now() - interval '1 minute' where status <> 'claimed'")
    request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec3"})
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select count(*) from guest_lesson_attempts where status <> 'claimed' and claim_expires_at <= now()"
        ).fetchone()[0] == 0


def test_visitors_and_signed_in_roles_cannot_read_the_table(url):
    with psycopg.connect(url) as connection:
        grants = connection.execute(
            """select count(*) from information_schema.role_table_grants
               where table_name in ('guest_lesson_attempts', 'push_subscriptions', 'study_reminders')
                 and grantee in ('anon', 'authenticated')""").fetchone()[0]
    assert grants == 0
