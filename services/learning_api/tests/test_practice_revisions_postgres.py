"""Practice keeps working when questions are revised while a session is open."""

from __future__ import annotations

import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from question_bank.practice import PracticeError

from learning_api.course_catalogue import CourseCatalogue
from learning_api.postgres_practice import PostgresPracticeEngine

ROOT = Path(__file__).resolve().parents[3]


def _database_url() -> str:
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated and imported disposable database")
    return value


def _status(url: str, session_id: str) -> str:
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select status::text from practice_sessions where id = %s", (session_id,)
        ).fetchone()[0]


@pytest.mark.postgres
def test_practice_restarts_when_its_waiting_question_was_revised() -> None:
    url = _database_url()
    learner_id = uuid4()
    with psycopg.connect(url) as connection:
        email = f"revisions-{learner_id}@example.test"
        connection.execute("insert into auth.users (id, email) values (%s, %s)", (learner_id, email))
        connection.execute(
            "insert into profiles (id, email, display_name, role) values (%s, %s, 'Learner', 'student')",
            (learner_id, email),
        )
    questions = CourseCatalogue(ROOT, allow_drafts=True).questions
    bank = questions[0].bank_key
    pool = [question for question in questions if question.bank_key == bank][:3]
    keys = [question.stable_key for question in pool]
    context = {"lesson_key": "revisions-test-lesson"}

    def engine(served):
        return PostgresPracticeEngine(url, served, str(learner_id), allow_drafts=True)

    # A practice begins and its first question is waiting.
    first = engine(pool).create_session(
        question_count=2, ordered_question_keys=keys, context=context
    )
    waiting = engine(pool).next_question(first["session_id"])["question"]["stable_key"]

    # That question is withdrawn or revised; reopening the lesson starts a fresh practice.
    remaining = [question for question in pool if question.stable_key != waiting]
    reopened = engine(remaining).create_session(
        question_count=2,
        ordered_question_keys=[question.stable_key for question in remaining],
        context=context,
    )
    assert reopened["session_id"] != first["session_id"]
    assert _status(url, first["session_id"]) == "abandoned"

    # If it changes while the practice is open, the learner is told to start again.
    waiting = engine(remaining).next_question(reopened["session_id"])["question"]["stable_key"]
    others = [question for question in remaining if question.stable_key != waiting]
    with pytest.raises(PracticeError) as updated:
        engine(others).next_question(reopened["session_id"])
    assert updated.value.code == "practice_questions_updated"
    assert _status(url, reopened["session_id"]) == "abandoned"
