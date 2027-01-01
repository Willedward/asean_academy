"""Question selection reads only the candidates' progress, with the same ranking as before."""

from __future__ import annotations

import os
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row

from learning_api.course_catalogue import CourseCatalogue
from learning_api.postgres_practice import PostgresPracticeEngine

ROOT = Path(__file__).resolve().parents[3]


def _database_url() -> str:
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated and imported disposable database")
    return value


@pytest.mark.postgres
def test_selection_ranks_candidates_and_ignores_other_history() -> None:
    url = _database_url()
    learner_id = uuid4()
    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    groups: dict[tuple[str, int], list] = defaultdict(list)
    for question in catalogue.questions:
        groups[(question.primary_outcome, question.difficulty)].append(question)
    (outcome, difficulty), pool = next(
        (key, items) for key, items in sorted(groups.items()) if len(items) >= 3
    )
    retry_target = pool[1]
    others = [q for q in catalogue.questions if q.primary_outcome != outcome][:40]
    assert others

    with psycopg.connect(url, row_factory=dict_row) as connection:
        email = f"selection-{learner_id}@example.test"
        connection.execute("insert into auth.users (id, email) values (%s, %s)", (learner_id, email))
        connection.execute(
            "insert into profiles (id, email, display_name, role) values (%s, %s, 'Learner', 'student')",
            (learner_id, email),
        )
        keys = [retry_target.stable_key, *(q.stable_key for q in others)]
        rows = connection.execute(
            """
            select questions.id as question_id, questions.stable_key, versions.id as version_id
            from math_questions questions
            join math_question_versions versions
              on versions.question_id = questions.id and versions.is_current
            where questions.stable_key = any(%s)
            """,
            (keys,),
        ).fetchall()
        now = datetime.now(UTC)
        for row in rows:
            # History outside the session's pool, plus one due retry inside it.
            connection.execute(
                """
                insert into question_progress (
                    student_id, question_id, latest_question_version_id, state,
                    attempts_total, incorrect_total, last_attempted_at, due_at
                ) values (%s, %s, %s, 'gave_up', 1, 1, %s, %s)
                on conflict do nothing
                """,
                (learner_id, row["question_id"], row["version_id"],
                 now - timedelta(days=3), now - timedelta(days=1)),
            )

    engine = PostgresPracticeEngine(url, catalogue.questions, str(learner_id), allow_drafts=True)
    session = engine.create_session(
        question_count=2, difficulties=[difficulty], outcomes=[outcome],
        context={"mode": "checkpoint", "unit_key": "n1"}, idempotency_key=str(uuid4()),
    )
    engine.next_question(session["session_id"])

    with psycopg.connect(url, row_factory=dict_row) as connection:
        served = connection.execute(
            """
            select questions.stable_key, assigned.selection_reason
            from session_questions assigned
            join math_question_versions versions on versions.id = assigned.question_version_id
            join math_questions questions on questions.id = versions.question_id
            where assigned.practice_session_id = %s
            order by assigned.position
            """,
            (session["session_id"],),
        ).fetchall()
    assert served[0]["stable_key"] == retry_target.stable_key
    assert served[0]["selection_reason"] == "required_retry"
    assert {row["stable_key"] for row in served} <= {q.stable_key for q in pool}
