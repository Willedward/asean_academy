"""Question bank on disposable PostgreSQL: saved questions are per learner, and a bank set
passes the session scope and selection checks of migration 202612250090."""

from __future__ import annotations

from uuid import uuid4

import psycopg
import pytest
from test_learner_preferences_postgres import _learners
from test_two_course_postgres import _request

pytestmark = pytest.mark.postgres


def _listing(app, token, **params):
    response = _request(app, "GET", "/api/v1/question-bank/questions", token, params=params)
    assert response.status_code == 200, response.text
    return response.json()


def test_saved_questions_belong_to_one_learner():
    _, app, _, tokens, _ = _learners(2)
    first = _listing(app, tokens[0], limit=2)["items"][0]["question_key"]
    saved = _request(app, "PUT", f"/api/v1/question-bank/saved/{first}", tokens[0])
    assert saved.status_code == 200 and saved.json()["saved"] is True
    again = _request(app, "PUT", f"/api/v1/question-bank/saved/{first}", tokens[0])
    assert again.status_code == 200
    assert [i["question_key"] for i in _listing(app, tokens[0], tab="saved")["items"]] == [first]
    assert _listing(app, tokens[1], tab="saved")["total"] == 0
    _request(app, "DELETE", f"/api/v1/question-bank/saved/{first}", tokens[0])
    assert _listing(app, tokens[0], tab="saved")["total"] == 0


def test_bank_set_runs_and_its_misses_show_up(wrong_answers):
    database_url, app, learner_ids, tokens, _ = _learners(1)
    items = _listing(app, tokens[0], limit=3)["items"]
    keys = [item["question_key"] for item in items if not item["locked"]][:2]
    created = _request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        tokens[0],
        headers={"Idempotency-Key": f"bank-{uuid4()}"},
        json={"question_keys": keys},
    )
    assert created.status_code == 201, created.text
    session_id = created.json()["session_id"]
    current = _request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next", tokens[0]).json()
    assert current["question"]["stable_key"] == keys[0]
    # Giving up opens only after two wrong attempts.
    for attempt in range(2):
        wrong = _request(
            app,
            "POST",
            "/api/v1/attempts",
            tokens[0],
            headers={"Idempotency-Key": f"bank-wrong-{attempt}-{uuid4()}"},
            json={
                "session_id": session_id,
                "question_key": keys[0],
                "question_revision": current["question"]["revision"],
                "answers": wrong_answers(keys[0]),
            },
        )
        assert wrong.status_code == 200, wrong.text
    gave_up = _request(
        app,
        "POST",
        f"/api/v1/practice-sessions/{session_id}/questions/{keys[0]}/give-up",
        tokens[0],
    )
    assert gave_up.status_code == 200, gave_up.text
    missed = _listing(app, tokens[0], tab="missed")
    assert keys[0] in [item["question_key"] for item in missed["items"]]
    assert missed["counts"]["missed"] >= 1
    assert keys[1] not in [item["question_key"] for item in missed["items"]]
    with psycopg.connect(database_url) as connection:
        row = connection.execute(
            "select scope->>'mode', requested_question_count from practice_sessions where id = %s",
            (session_id,),
        ).fetchone()
        reason = connection.execute(
            "select selection_reason from session_questions where practice_session_id = %s",
            (session_id,),
        ).fetchone()
    assert row == ("question_bank", 2)
    assert reason == ("learner_selected",)
    # Another learner cannot open the set.
    _, other_app, _, other_tokens, _ = _learners(1)
    hidden = _request(other_app, "GET", f"/api/v1/practice-sessions/{session_id}", other_tokens[0])
    assert hidden.status_code == 404
