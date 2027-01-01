"""PostgreSQL proof for lesson chats, scope labels, strikes and the admin off-topic counts."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from test_launch_readiness_postgres import catalogue as catalogue  # noqa: F401
from test_launch_readiness_postgres import clean_template as clean_template  # noqa: F401
from test_launch_readiness_postgres import database as database  # noqa: F401

from learning_api.ai_usage import build_report
from learning_api.tutor_repository import PostgresTutorRepository, TutorError, TutorLimits

pytestmark = pytest.mark.postgres
LIMITS = TutorLimits(50, 400_000, 10_000_000, 600_000_000, 7000, 1000, 250_000)


def learner(url):
    student = str(uuid4())
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id,email) values(%s,'lesson@example.test')", (student,))
        connection.execute(
            """update lesson_versions set status='published'
               where is_current and lesson_id=(select id from course_lessons where lesson_key='n2-lesson-02')"""
        )
    return student


def say(repo, session_id, scope):
    repo.append_message(session_id, role="student", mode=None, content={"blocks": [{"type": "text", "content": "hi"}]})
    return repo.append_message(
        session_id, role="assistant", mode="socratic_prompt", content={"blocks": [{"type": "text", "content": "ok"}]},
        model_name="m", prompt_version="p", safety_outcome="off_topic_redirected" if scope != "this_lesson" else "accepted",
        scope=scope,
    )


def test_lesson_session_grounding_and_resume(database):  # noqa: F811
    student = learner(database)
    # The real lessons are all published; send every lesson but the first three of N2 back
    # to draft so the test can prove learners never see drafts.
    with psycopg.connect(database) as connection:
        connection.execute(
            """update lesson_versions set status='draft'
               where lesson_id in (select id from course_lessons where lesson_key not in
               ('n2-lesson-01','n2-lesson-02','n2-lesson-03'))"""
        )
    repo = PostgresTutorRepository(database)

    session = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")
    again = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")
    grounding = repo.grounding(student, session["session_id"])

    assert session["anchor"] == "lesson" and session["question_key"] is None
    assert session["lesson_title"] == "Writing a ratio in its simplest form"
    assert again["session_id"] == session["session_id"]
    card = grounding.topic_card
    assert card["syllabus_codes"] == ["2.2"] and card["level"] == "Secondary 1"
    assert card["earlier_lessons"] == [{"lesson_key": "n2-lesson-01", "title": "Ratios involving rational numbers"}]
    assert any(item["section_type"] == "active_recall" for item in grounding.lesson_sections)
    # Learners only see published lessons in the list of other lessons.
    assert {item["lesson_key"] for item in grounding.lesson_catalogue} <= {
        "n2-lesson-01", "n2-lesson-02", "n2-lesson-03"
    }
    assert grounding.question_difficulty == 2
    with pytest.raises(TutorError) as unpublished:
        repo.create_lesson_session(student, lesson_key="n7-lesson-08", model_policy_version="v1")
    assert unpublished.value.code == "tutor_grounding_unavailable"
    drafts = PostgresTutorRepository(database, allow_draft_grounding=True)
    assert drafts.create_lesson_session(student, lesson_key="n7-lesson-08", model_policy_version="v1")["anchor"] == "lesson"


def test_scope_is_stored_and_strikes_follow_the_lesson_across_sessions(database):  # noqa: F811
    student = learner(database)
    repo = PostgresTutorRepository(database)
    first = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")["session_id"]
    message = say(repo, first, "not_maths")
    say(repo, first, "this_lesson")
    repo.close_session(student, first)
    second = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")["session_id"]
    say(repo, second, "other_maths")
    say(repo, second, "other_lesson")

    state = repo.scope_state(student, second)
    session = repo.get_session(student, second)

    assert message["scope"] == "not_maths"
    assert second != first
    assert (state.chat_off_topic_today, state.learner_off_topic_today) == (3, 3)
    assert state.previous_learner_message == "hi"
    assert state.last_learner_message_at is not None
    assert session["off_topic_state"] == "chat_closed_off_topic"
    assert repo.quota(student, LIMITS).daily_messages_remaining == 50


def test_constraints_tie_the_anchor_and_the_label(database):  # noqa: F811
    student = learner(database)
    repo = PostgresTutorRepository(database)
    session_id = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")["session_id"]
    with psycopg.connect(database) as connection, pytest.raises(psycopg.errors.CheckViolation):
        connection.execute(
            """insert into tutor_sessions(student_id, lesson_version_id, anchor_kind, answer_lock_state,
                   model_policy_version)
               select student_id, lesson_version_id, 'question', answer_lock_state, 'v1'
               from tutor_sessions where id=%s""",
            (session_id,),
        )
    with psycopg.connect(database) as connection, pytest.raises(psycopg.errors.CheckViolation):
        connection.execute(
            """insert into tutor_messages(tutor_session_id, student_id, role, content, safety_outcome, scope)
               values (%s, %s, 'student', '{"blocks": []}', 'accepted', 'not_maths')""",
            (session_id, student),
        )
    stored = repo.append_message(
        session_id, role="assistant", mode="socratic_prompt", content={"blocks": []}, model_name="fixed",
        prompt_version="p", safety_outcome="precheck_redirected", scope=None,
    )
    assert stored["safety_outcome"] == "precheck_redirected"


def test_admin_report_counts_off_topic_per_student_per_week_without_text(database):  # noqa: F811
    student = learner(database)
    repo = PostgresTutorRepository(database)
    session_id = repo.create_lesson_session(student, lesson_key="n2-lesson-02", model_policy_version="v1")["session_id"]
    for scope in ("not_maths", "other_maths", "this_lesson", "unsafe"):
        say(repo, session_id, scope)
    today = datetime.now(UTC).date()

    report = build_report(database, "UTC", "week", today - timedelta(days=6), today)
    tutor_only = build_report(database, "UTC", "week", today - timedelta(days=6), today, feature="essay_feedback")

    assert [(str(row.student_id), row.off_topic_messages) for row in report.off_topic] == [(student, 2)]
    assert report.off_topic[0].week_start == today - timedelta(days=today.weekday())
    assert "content" not in report.off_topic[0].model_dump()
    assert tutor_only.off_topic == []
