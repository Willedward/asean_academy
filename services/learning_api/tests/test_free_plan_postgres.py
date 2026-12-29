"""The free plan (17 Dec 2026): with the paywall on, a student with no grant is let in but limited to what the plans
page promises for Free. With it off nothing changes; staff, free beta and paid plans are not limited."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4
from zoneinfo import ZoneInfo

import psycopg
import pytest
from psycopg.rows import dict_row
from test_admin import request
from test_manual_payments_postgres import form, submit, world  # noqa: F401
from test_plan_tiers_postgres import add_plans, approve

from learning_api.dependencies import lesson_allowed, plan_allows
from learning_api.identity import AuthenticatedLearner
from learning_api.paid_access import (
    COURSE_FEATURES,
    access_for,
    learner_access,
    with_worked_solutions,
)
from learning_api.parent_accounts import ParentRepository

pytestmark = pytest.mark.postgres

FREE_LESSON, LOCKED_LESSON = "n1-lesson-01", "n1-lesson-02"

# (method, path, feature): the parts of the course beyond the free plan, each refused with its feature.
LOCKED = [
    ("GET", f"/api/v1/lessons/{LOCKED_LESSON}", "all_lessons"),
    ("POST", f"/api/v1/lessons/{LOCKED_LESSON}/start", "all_lessons"),
    ("GET", f"/api/v1/lessons/{LOCKED_LESSON}/section-progress", "all_lessons"),
    ("POST", "/api/v1/english/practice-sessions", "english"),
    ("POST", "/api/v1/english/checkpoint-sessions", "english"),
    ("GET", "/api/v1/english/lessons/e1-lesson-01", "english"),
    ("POST", "/api/v1/english/essay-drafts", "english"),
    ("GET", "/api/v1/english/words/today", "english"),
    ("POST", "/api/v1/english/words/answers", "english"),
    ("POST", "/api/v1/english/mock-sessions", "mocks"),
    ("POST", "/api/v1/maths-mocks/sessions", "mocks"),
    ("POST", "/api/v1/gat/test-sessions", "gat"),
    ("POST", "/api/v1/gat/practice-sessions", "gat"),
]


def call(app, method, path, body=None):
    headers = {"Idempotency-Key": str(uuid4())}
    if method == "GET":
        return request(app, method, path, headers=headers)
    return request(app, method, path, json=body if body is not None else {}, headers=headers)


def code(response):
    return response.json().get("error", {}).get("code") if response.status_code >= 400 else None


def start_practice(app, lesson_key, **body):
    return call(app, "POST", "/api/v1/practice-sessions", {"lesson_key": lesson_key, **body})


def give_up_current(app, url, session_id):
    """Make the current question eligible for give-up (two wrong attempts), then give up."""
    question = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next").json()["question"]
    with psycopg.connect(url) as connection:
        connection.execute(
            """update session_questions set incorrect_attempts = 2
               where practice_session_id = %s and status = 'pending'""", (session_id,))
    return request(app, "POST",
                   f"/api/v1/practice-sessions/{session_id}/questions/{question['stable_key']}/give-up")


def assert_everything_open(app):
    assert call(app, "GET", f"/api/v1/lessons/{LOCKED_LESSON}").status_code == 200
    assert code(start_practice(app, LOCKED_LESSON)) != "plan_upgrade_required"
    for method, path, _ in LOCKED:
        assert code(call(app, method, path)) != "plan_upgrade_required", path


def test_paywall_off_changes_nothing(world):  # noqa: F811
    off = world["app_with"](allow_draft_content=True)
    world["as_user"](off, "child")
    assert request(off, "GET", "/api/v1/me").json()["access"] is None
    assert_everything_open(off)
    assert code(start_practice(off, None, unit_key="g3-sec1-n1", mode="checkpoint")) != "plan_upgrade_required"


def test_free_plan_gets_its_part_of_the_course_and_nothing_more(world):  # noqa: F811
    on = world["app_with"](paid_access_enabled=True, allow_draft_content=True)
    world["as_user"](on, "child")
    me = request(on, "GET", "/api/v1/me").json()["access"]
    assert me["allowed"] and me["plan"] == "free" and me["source"] == "none" and me["worked_solutions_left"] == 5

    # Free: the readiness check, the first lesson of each unit with its practice, the course map and progress.
    assert code(request(on, "GET", "/api/v1/diagnostics/next")) != "plan_upgrade_required"
    assert code(request(on, "GET", "/api/v1/english/diagnostics/next")) != "plan_upgrade_required"
    assert call(on, "GET", f"/api/v1/lessons/{FREE_LESSON}").status_code == 200
    assert call(on, "POST", f"/api/v1/lessons/{FREE_LESSON}/start").status_code == 200
    assert start_practice(on, FREE_LESSON).status_code == 201
    assert request(on, "GET", "/api/v1/progress").status_code == 200
    assert request(on, "GET", "/api/v1/english/course-map").status_code < 500

    for method, path, feature in LOCKED:
        response = call(on, method, path)
        assert response.status_code == 403 and code(response) == "plan_upgrade_required", (path, response.text)
        assert response.json()["error"]["details"] == {"feature": feature}, path
    locked = start_practice(on, LOCKED_LESSON)
    assert code(locked) == "plan_upgrade_required"
    assert locked.json()["error"]["message"] == "This is part of the full course. Ask your parent to choose a plan."
    checkpoint = start_practice(on, None, unit_key="g3-sec1-n1", mode="checkpoint")
    assert code(checkpoint) == "plan_upgrade_required"
    assert checkpoint.json()["error"]["details"] == {"feature": "checkpoints"}

    # The parent dashboard still shows no plan (the free plan is not a subscription).
    parent = ParentRepository(world["url"])
    with psycopg.connect(world["url"], row_factory=dict_row) as connection:
        assert parent._access(connection, str(world["users"]["child"][0]))["active"] is False


def test_five_worked_solutions_a_week_then_monday_resets(world):  # noqa: F811
    url = world["url"]
    on = world["app_with"](paid_access_enabled=True, allow_draft_content=True)
    world["as_user"](on, "child")
    started = start_practice(on, FREE_LESSON, question_count=8)
    assert started.status_code == 201, started.text
    session = started.json()["session_id"]
    for left in (4, 3, 2, 1, 0):
        response = give_up_current(on, url, session)
        assert response.status_code == 200, response.text
        assert response.json()["solution"]
        assert request(on, "GET", "/api/v1/me").json()["access"]["worked_solutions_left"] == left

    # The 6th: the question is still skipped, but without its solution, and the skip is not counted.
    skipped = give_up_current(on, url, session)
    assert skipped.status_code == 200, skipped.text
    assert skipped.json()["solution"] is None
    resets_at = datetime.fromisoformat(skipped.json()["solution_withheld_until"])
    # Monday 00:00 in the learner's timezone (Asia/Jakarta, UTC+7), within the next week.
    local = resets_at.astimezone(ZoneInfo("Asia/Jakarta"))
    assert local.weekday() == 0 and (local.hour, local.minute) == (0, 0)
    assert timedelta(0) < resets_at - datetime.now(UTC) <= timedelta(days=7)
    with psycopg.connect(url) as connection:
        shown = connection.execute(
            """select solution_shown, count(*) from session_questions
               where practice_session_id = %s and status = 'gave_up' group by 1 order by 1""",
            (session,)).fetchall()
    assert shown == [(False, 1), (True, 5)]
    assert request(on, "GET", "/api/v1/me").json()["access"]["worked_solutions_left"] == 0
    # Hints stay free.
    question = request(on, "GET", f"/api/v1/practice-sessions/{session}/next").json()["question"]
    hint = request(on, "POST", f"/api/v1/practice-sessions/{session}/questions/{question['stable_key']}/hints/1")
    assert code(hint) not in {"plan_upgrade_required", "worked_solution_limit_reached"}

    # A week later the count starts again.
    with psycopg.connect(url) as connection:
        connection.execute(
            """update session_questions set resolved_at = resolved_at - interval '7 days'
               where practice_session_id = %s and status = 'gave_up'""", (session,))
    assert request(on, "GET", "/api/v1/me").json()["access"]["worked_solutions_left"] == 5
    again = give_up_current(on, url, session)
    assert again.status_code == 200 and again.json()["solution"]


def test_week_runs_monday_to_monday_in_the_learner_timezone(world):  # noqa: F811
    url, child = world["url"], str(world["users"]["child"][0])
    with psycopg.connect(url, row_factory=dict_row) as connection:
        state = access_for(connection, child, "Asia/Jakarta")
        # Sunday 23:30 in Jakarta is still the old week; Monday 00:00 starts the next.
        sunday = datetime(2026, 12, 20, 16, 30, tzinfo=UTC)
        monday = datetime(2026, 12, 20, 17, 0, tzinfo=UTC)
        assert with_worked_solutions(connection, state, child, "Asia/Jakarta", now=sunday).worked_solutions_reset_at \
            == monday
        assert with_worked_solutions(connection, state, child, "Asia/Jakarta", now=monday).worked_solutions_reset_at \
            == monday + timedelta(days=7)


def test_practice_tier_gets_the_whole_course_but_not_the_ai(world):  # noqa: F811
    url, staff_app = world["url"], world["app"]
    plans = add_plans(staff_app, world)
    approve(staff_app, url, submit(staff_app, form(plans[("monthly", "practice")], world["child_email"])))
    on = world["app_with"](paid_access_enabled=True, allow_draft_content=True)
    world["as_user"](on, "child")
    me = request(on, "GET", "/api/v1/me").json()["access"]
    assert me["plan"] == "practice" and me["worked_solutions_left"] is None
    assert_everything_open(on)
    learner = AuthenticatedLearner(str(world["users"]["child"][0]), "student", world["child_email"])
    for feature in COURSE_FEATURES:
        assert plan_allows(SimpleNamespace(app=on, state=SimpleNamespace()), learner, feature), feature
    for feature in ("tutor", "lesson_chat", "essay_feedback"):
        assert not plan_allows(SimpleNamespace(app=on, state=SimpleNamespace()), learner, feature), feature
    # Unlimited worked solutions.
    started = start_practice(on, FREE_LESSON, question_count=8)
    assert started.status_code == 201, started.text
    session = started.json()["session_id"]
    for _ in range(6):
        assert give_up_current(on, url, session).status_code == 200


def test_staff_and_free_beta_are_not_limited(world):  # noqa: F811
    url, child = world["url"], world["users"]["child"][0]
    on = world["app_with"](paid_access_enabled=True, allow_draft_content=True)
    staff = AuthenticatedLearner(str(world["users"]["staff"][0]), "academic_admin", "staff@example.test")
    staff_request = SimpleNamespace(app=on, state=SimpleNamespace(
        learner_access=learner_access(url, staff.learner_id, "academic_admin", "Asia/Jakarta")))
    assert lesson_allowed(staff_request, staff, LOCKED_LESSON)
    for feature in COURSE_FEATURES:
        assert plan_allows(staff_request, staff, feature), feature
    with psycopg.connect(url) as connection:
        version = connection.execute(
            "select course_version_id from course_enrolments where student_id = %s", (child,)).fetchone()[0]
        invitation = connection.execute(
            """insert into beta_invitations (token_sha256, email, course_version_id, expires_at, participant)
               values (md5(random()::text) || md5(random()::text), %s, %s, now() + interval '1 day', 'adult')
               returning id""", (world["child_email"], version)).fetchone()[0]
        connection.execute("update course_enrolments set accepted_invitation_id = %s where student_id = %s",
                           (invitation, child))
    world["as_user"](on, "child")
    assert request(on, "GET", "/api/v1/me").json()["access"]["plan"] == "practice_tutor"
    assert_everything_open(on)
