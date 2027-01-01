import asyncio
import json
from pathlib import Path

import httpx
from question_bank.practice import solution_for
from question_bank.validation import validate_bank

from learning_api.config import Settings
from learning_api.main import create_app

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
BANK_ROOT = (
    REPOSITORY_ROOT
    / "backend_resources/question_bank/g3_math/secondary_1/n1/v1"
)
N2_BANK_ROOT = (
    REPOSITORY_ROOT
    / "backend_resources/question_bank/g3_math/secondary_1/n2/v1"
)


def application(
    tmp_path: Path, *, allow_drafts: bool = True, repository_root: Path = REPOSITORY_ROOT
):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=repository_root,
            allow_draft_content=allow_drafts,
            practice_database=tmp_path / "practice.sqlite3",
            development_learner_id="development-learner",
        )
    )


def request(app, method: str, path: str, **kwargs):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def create_session(app, key: str = "create-lesson-01"):
    return request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        headers={"Idempotency-Key": key},
        json={"lesson_key": "n1-lesson-01", "mode": "guided_practice"},
    )


def canonical_answers(question):
    return {
        str(part["position"]): part["canonical_answer"]
        for part in solution_for(question)["parts"]
    }


def test_session_creation_is_idempotent_and_resumable(tmp_path):
    app = application(tmp_path)

    first = create_session(app)
    replay = create_session(app)

    assert first.status_code == 201
    assert replay.status_code == 201
    assert first.json() == replay.json()
    assert first.json()["question_count"] == 10
    # The lesson's questions are published, so the session is not a draft preview.
    assert first.json()["development_drafts"] is False

    current = request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{first.json()['session_id']}/next",
    )
    refreshed = request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{first.json()['session_id']}/next",
    )

    assert current.status_code == 200
    assert current.json() == refreshed.json()
    assert current.json()["question"]["stable_key"] == "n1-l1-01"
    assert current.json()["stage"] == "guided"
    encoded = json.dumps(current.json())
    assert "canonical_answer" not in encoded
    assert "canonical_expression" not in encoded
    assert '"solution"' not in encoded


def test_lesson_practice_uses_only_configured_pool_in_order(tmp_path):
    app = application(tmp_path)
    session = create_session(app, "ordered-pool").json()
    questions = {
        question.stable_key: question
        for question in validate_bank(BANK_ROOT).questions
    }
    observed = []

    for number in range(1, 11):
        current = request(
            app,
            "GET",
            f"/api/v1/practice-sessions/{session['session_id']}/next",
        ).json()
        key = current["question"]["stable_key"]
        observed.append((key, current["stage"]))
        response = request(
            app,
            "POST",
            "/api/v1/attempts",
            headers={"Idempotency-Key": f"correct-{number}"},
            json={
                "session_id": session["session_id"],
                "question_key": key,
                "question_revision": current["question"]["revision"],
                "answers": canonical_answers(questions[key]),
            },
        )
        assert response.status_code == 200
        assert response.json()["correct"] is True

    completed = request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{session['session_id']}/next",
    )
    assert completed.json()["status"] == "completed"
    assert observed == [
        ("n1-l1-01", "guided"),
        ("n1-l2-03", "independent"),
        ("n1-l3-02", "challenge"),
        ("n1-l2-016", "independent"),
        # Re-rated d2 in December 2026, so independent rather than challenge.
        ("n1-l3-011", "independent"),
        ("n1-l2-020", "independent"),
        ("n1-l3-019", "independent"),
        ("n1-l2-027", "independent"),
        ("n1-l3-024", "independent"),
        # December 2026 hard extension: a challenge question ends the lesson.
        ("n1-l4-019", "challenge"),
    ]


def test_n2_lesson_practice_runs_a_real_draft_question_flow(tmp_path):
    app = application(tmp_path)
    created = request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        headers={"Idempotency-Key": "n2-ratio-practice"},
        json={
            "lesson_key": "n2-lesson-01",
            "mode": "guided_practice",
            "question_count": 3,
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["question_count"] == 3
    questions = {
        question.stable_key: question
        for question in validate_bank(N2_BANK_ROOT).questions
    }
    session_id = created.json()["session_id"]
    observed = []

    for number in range(1, 4):
        current = request(
            app,
            "GET",
            f"/api/v1/practice-sessions/{session_id}/next",
        ).json()
        key = current["question"]["stable_key"]
        observed.append((key, current["stage"]))
        answered = request(
            app,
            "POST",
            "/api/v1/attempts",
            headers={"Idempotency-Key": f"n2-ratio-answer-{number}"},
            json={
                "session_id": session_id,
                "question_key": key,
                "question_revision": current["question"]["revision"],
                "answers": canonical_answers(questions[key]),
            },
        )
        assert answered.status_code == 200, answered.text
        assert answered.json()["correct"] is True

    completed = request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{session_id}/next",
    )
    assert completed.json()["status"] == "completed"
    assert observed == [
        ("n2-l1-001", "guided"),
        ("n2-l1-002", "guided"),
        ("n2-l1-007", "guided"),
    ]


def test_wrong_answers_unlock_hints_and_authored_solution(tmp_path, wrong_answers):
    app = application(tmp_path)
    session = create_session(app, "support-flow").json()
    current = request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{session['session_id']}/next",
    ).json()
    key = current["question"]["stable_key"]

    assert current["unlocked_hints"] == []

    second_hint_first = request(
        app,
        "POST",
        f"/api/v1/practice-sessions/{session['session_id']}/questions/{key}/hints/2",
    )
    assert second_hint_first.status_code == 409
    assert second_hint_first.json()["error"]["code"] == "hint_order"

    first_hint = request(
        app,
        "POST",
        f"/api/v1/practice-sessions/{session['session_id']}/questions/{key}/hints/1",
    )
    assert first_hint.status_code == 200
    assert first_hint.json()["parts"][0]["content"]

    for attempt in (1, 2):
        result = request(
            app,
            "POST",
            "/api/v1/attempts",
            headers={"Idempotency-Key": f"wrong-{attempt}"},
            json={
                "session_id": session["session_id"],
                "question_key": key,
                "question_revision": current["question"]["revision"],
                "answers": wrong_answers(key),
            },
        )
        assert result.status_code == 200
        assert result.json()["correct"] is False
        assert result.json()["format_error"] is False

    assert result.json()["solution_available"] is True
    resumed = request(app, "GET", f"/api/v1/practice-sessions/{session['session_id']}/next").json()
    assert resumed["unlocked_hints"] == [first_hint.json()]
    assert resumed["solution_available"] is True
    solution = request(
        app,
        "POST",
        f"/api/v1/practice-sessions/{session['session_id']}/questions/{key}/give-up",
    )
    assert solution.status_code == 200
    assert solution.json()["status"] == "gave_up"
    assert solution.json()["solution"]["parts"][0]["canonical_answer"]
    assert solution.json()["solution"]["parts"][0]["steps"]


def test_draft_practice_fails_closed_outside_preview(tmp_path, draft_content):
    app = application(tmp_path, allow_drafts=False, repository_root=draft_content)

    response = create_session(app, "production-like")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "course_not_found"


def test_draft_practice_is_flagged_in_the_development_preview(tmp_path, draft_content):
    app = application(tmp_path, repository_root=draft_content)

    response = create_session(app, "draft-preview")

    assert response.status_code == 201
    assert response.json()["development_drafts"] is True


def test_published_practice_opens_outside_preview(tmp_path):
    app = application(tmp_path, allow_drafts=False)

    response = create_session(app, "production-like")

    assert response.status_code == 201
    assert response.json()["development_drafts"] is False


def test_format_errors_do_not_penalise_the_learner(tmp_path, wrong_answers):
    app = application(tmp_path)
    session = create_session(app, "format-errors").json()
    session_id = session["session_id"]
    current = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next").json()
    question = current["question"]
    key = question["stable_key"]
    garbled = {
        "session_id": session_id,
        "question_key": key,
        "question_revision": question["revision"],
        "answers": {str(part["position"]): "not an answer" for part in question["parts"]},
    }

    for number in (1, 2, 3):
        result = request(
            app,
            "POST",
            "/api/v1/attempts",
            headers={"Idempotency-Key": f"garbled-{number}"},
            json=garbled,
        )
        assert result.status_code == 200, result.text
        body = result.json()
        assert body["format_error"] is True
        assert body["correct"] is False
        assert body["attempt_number"] == 0
        assert body["question_finished"] is False
        assert body["solution_available"] is False
        assert all(part["error"] for part in body["parts"])

    replay = request(
        app, "POST", "/api/v1/attempts", headers={"Idempotency-Key": "garbled-3"}, json=garbled
    )
    assert replay.json() == body
    locked = request(
        app,
        "POST",
        f"/api/v1/practice-sessions/{session_id}/questions/{key}/give-up",
    )
    assert locked.status_code == 403
    same = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next").json()
    assert same["question"]["stable_key"] == key
    assert same["attempt_count"] == 0

    counted = request(
        app,
        "POST",
        "/api/v1/attempts",
        headers={"Idempotency-Key": "counted-1"},
        json={**garbled, "answers": wrong_answers(key)},
    )
    assert counted.json()["format_error"] is False
    assert counted.json()["attempt_number"] == 1
    assert counted.json()["solution_available"] is False
