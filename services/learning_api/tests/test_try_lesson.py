"""Try a free lesson: what a visitor can and can't get, server marking, limits and the claim."""

from __future__ import annotations

import json

import pytest
from conftest import wrong_answer
from test_admin import request

from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api import try_lesson as try_lesson_module
from learning_api.main import create_app
from learning_api.try_lesson import (
    PLAN_VERSION,
    TOKEN_HEADER,
    TRY_PLANS,
    normalise_claim_code,
    served_plan,
)

LEARNER = "00000000-0000-4000-8000-0000000000aa"

# The plan's lesson and most of its questions are still drafts; the flow tests below treat
# them as published. test_drafts_are_never_served_to_visitors checks the real rule.
_REAL_PUBLISHED = try_lesson_module._published


@pytest.fixture(autouse=True)
def _plan_content_counts_as_published(monkeypatch):
    monkeypatch.setattr(try_lesson_module, "_published", lambda item: True)


def _app(tmp_path, **overrides):
    values = {
        "rate_limits_enabled": False,
        "try_lesson_enabled": True,
        "try_lesson_levels": ("sec1", "sec3"),
        "allow_draft_content": True,
        "practice_database": tmp_path / "practice.sqlite3",
        **overrides,
    }
    return create_app(Settings(environment="test", cors_origins=(), log_level="INFO", **values))


def _start(app, level="sec1", lang="en"):
    response = request(app, "POST", "/api/v1/try-lesson/start", json={"level": level, "lang": lang})
    assert response.status_code == 201, response.text
    return response


def _answer(app, token, key, answers):
    return request(app, "POST", "/api/v1/try-lesson/answer", headers={TOKEN_HEADER: token},
                   json={"question_key": key, "answers": answers})


def _canonical(question):
    from question_bank.practice import solution_for

    return {str(part["position"]): part["canonical_answer"] for part in solution_for(question)["parts"]}


@pytest.mark.parametrize("level", sorted(TRY_PLANS))
def test_each_plan_uses_its_own_lessons_sections_and_practice_pool(tmp_path, level):
    app = _app(tmp_path)
    served = served_plan(app.state.course_catalogue, level)
    assert served.lesson.stable_key == TRY_PLANS[level].lesson_key
    # The free lesson is the first lesson of the first unit of the level's course.
    report = app.state.course_catalogue.reports[TRY_PLANS[level].course_key]
    first_unit = min(report.course.units, key=lambda unit: unit.position)
    first_lesson = min(
        (lesson for lesson in report.lessons if lesson.unit_key == first_unit.stable_key),
        key=lambda lesson: lesson.position,
    )
    assert first_lesson.stable_key == TRY_PLANS[level].lesson_key
    assert len(served.questions) == 3 and len(served.sections) == 2


def test_drafts_are_never_served_to_visitors(tmp_path, monkeypatch):
    monkeypatch.setattr(try_lesson_module, "_published", _REAL_PUBLISHED)
    # The review site allows drafts for signed-in reviewers; a visitor still gets none.
    app = _app(tmp_path, allow_draft_content=True)
    catalogue = app.state.course_catalogue
    questions = {question.stable_key: question for question in catalogue.all_questions}
    for level, plan in TRY_PLANS.items():
        report = catalogue.report_for_lesson(plan.lesson_key)
        lesson = next(item for item in report.lessons if item.stable_key == plan.lesson_key)
        drafts = lesson.status != "published" or any(
            questions[key].status != "published" for key in plan.question_keys
        )
        response = request(app, "POST", "/api/v1/try-lesson/start", json={"level": level})
        if drafts:
            assert response.status_code == 503, response.text
            assert response.json()["error"]["code"] == "try_lesson_unavailable"
            assert "stem" not in response.text and "sections" not in response.json()
        else:
            assert response.status_code == 201, response.text
    # Once everything in a plan is published, it is served.
    monkeypatch.setattr(try_lesson_module, "_published", lambda item: True)
    assert _start(app, "sec1").status_code == 201


def test_closed_by_default(tmp_path):
    app = _app(tmp_path, try_lesson_enabled=False)
    response = request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec1"})
    assert response.status_code == 404 and response.json()["error"]["code"] == "try_lesson_closed"


def test_sec1_is_coming_later_by_default(tmp_path):
    app = _app(tmp_path, try_lesson_levels=Settings.__dataclass_fields__["try_lesson_levels"].default)
    response = request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec1"})
    assert response.status_code == 422 and response.json()["error"]["code"] == "try_lesson_level_coming_later"
    assert _start(app, "sec3").status_code in (200, 201)


def test_start_sends_no_answers_solutions_or_hints(tmp_path):
    app = _app(tmp_path)
    response = _start(app)
    body = response.json()
    assert response.headers["cache-control"] == "private, no-store"
    assert body["lesson_key"] == "n1-lesson-01" and len(body["questions"]) == 3
    # The timestamp and token are left out: an answer such as "17" can match the hour by chance.
    text = json.dumps({key: value for key, value in body.items() if key not in {"expires_at", "token"}})
    served = served_plan(app.state.course_catalogue, "sec1")
    for question in served.questions.values():
        for part in question.parts:
            response_spec = part.response
            assert response_spec.canonical_latex not in text
            for step in part.solution:
                assert json.dumps(step.model_dump(mode="json")["content"])[:60] not in text
            for hint in part.hints:
                assert hint.content[0].model_dump(mode="json").get("text", "@@") not in text
    for forbidden in ("canonical", "accepted_equivalents", "checker_config", "solution\": {", "feedback"):
        assert forbidden not in text
    assert all(item["solution"] is None and item["hints"] == [] for item in body["questions"])
    # Only the plan's questions: nothing else of the bank.
    assert [item["stable_key"] for item in body["questions"]] == list(TRY_PLANS["sec1"].question_keys)


def test_server_marks_answers_and_reveals_the_solution_only_after_answering(tmp_path):
    app = _app(tmp_path)
    token = _start(app).json()["token"]
    served = served_plan(app.state.course_catalogue, "sec1")
    first, second, third = TRY_PLANS["sec1"].question_keys

    unread = _answer(app, token, first, {"1": "hello"}).json()
    assert unread["format_error"] and unread["attempts"] == 0 and unread["solution"] is None

    wrong = {str(p.position): wrong_answer(p.response) for p in served.questions[first].parts}
    once = _answer(app, token, first, wrong).json()
    assert once["correct"] is False and once["attempts"] == 1 and not once["question_finished"]
    assert once["solution"] is None and once["hints"]  # A hint after the first miss, no answer.
    twice = _answer(app, token, first, wrong).json()
    assert twice["question_finished"] and twice["solution"]["parts"][0]["canonical_latex"]
    assert _answer(app, token, first, wrong).status_code == 409

    right = _answer(app, token, second, _canonical(served.questions[second])).json()
    assert right["correct"] and right["question_finished"] and right["solution"] is not None

    unknown = _answer(app, token, "n1-l1-01", {"1": "2^3*3^2*5"})
    assert unknown.status_code == 404  # A question from the same lesson that is not in the plan.

    resumed = request(app, "GET", "/api/v1/try-lesson", headers={TOKEN_HEADER: token}).json()
    states = {item["stable_key"]: item for item in resumed["questions"]}
    assert states[first]["status"] == "incorrect" and states[second]["status"] == "correct"
    assert states[third]["solution"] is None

    result = request(app, "POST", "/api/v1/try-lesson/finish", headers={TOKEN_HEADER: token},
                     json={"sections_read": ["n1-01-prime-factorisation", "n1-01-example-3", "not-a-section"]}).json()
    assert result["questions_correct"] == 1 and result["first_try_correct"] == 1
    assert result["sections_read"] == 2 and result["claim_code"].startswith("NS-")
    assert result["lesson_practice_total"] == 10


def test_a_token_is_required_and_cannot_be_guessed(tmp_path):
    app = _app(tmp_path)
    _start(app)
    assert request(app, "GET", "/api/v1/try-lesson").status_code == 401
    assert request(app, "GET", "/api/v1/try-lesson", headers={TOKEN_HEADER: "x" * 43}).status_code == 410


def test_rate_limits(tmp_path):
    app = _app(tmp_path, rate_limits_enabled=True)
    codes = [request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec3"}).status_code
             for _ in range(13)]
    assert codes[:12] == [201] * 12 and codes[12] == 429

    app = _app(tmp_path, rate_limits_enabled=True)
    token = _start(app).json()["token"]
    key = TRY_PLANS["sec1"].question_keys[2]
    statuses = [_answer(app, token, key, {"1": "not a number"}).status_code for _ in range(41)]
    assert statuses[-1] == 429 and statuses[0] == 200


def test_reads_and_starts_are_limited_per_ipv6_network_and_overall(tmp_path, monkeypatch):
    from dataclasses import replace

    from learning_api.abuse import POLICIES

    # Resuming is public, so it has its own IP limit (review L3).
    monkeypatch.setitem(POLICIES, "try_lesson_read_ip", replace(POLICIES["try_lesson_read_ip"], limit=2))
    app = _app(tmp_path, rate_limits_enabled=True)
    token = _start(app, "sec3").json()["token"]
    reads = [request(app, "GET", "/api/v1/try-lesson", headers={TOKEN_HEADER: token}).status_code
             for _ in range(3)]
    assert reads == [200, 200, 429]

    # Every address in one IPv6 /64 shares the start limit (review L4).
    app = _app(tmp_path, rate_limits_enabled=True, trust_proxy_headers=True)
    codes = [
        request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec3"},
                headers={"x-forwarded-for": f"2001:db8:1:2::{n:x}"}).status_code
        for n in range(1, 14)
    ]
    assert codes[:12] == [201] * 12 and codes[12] == 429
    other = request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec3"},
                    headers={"x-forwarded-for": "2001:db8:1:3::1"})
    assert other.status_code == 201

    # And one daily cap for everyone.
    monkeypatch.setitem(POLICIES, "try_lesson_start_global",
                        replace(POLICIES["try_lesson_start_global"], limit=2))
    app = _app(tmp_path, rate_limits_enabled=True, trust_proxy_headers=True)
    capped = [
        request(app, "POST", "/api/v1/try-lesson/start", json={"level": "sec3"},
                headers={"x-forwarded-for": f"198.51.100.{n}"}).status_code
        for n in range(1, 4)
    ]
    assert capped == [201, 201, 429]


def test_claim_adds_the_lesson_to_the_new_students_progress_once(tmp_path):
    app = _app(tmp_path)
    token = _start(app, "sec1", "id").json()["token"]
    result = request(app, "POST", "/api/v1/try-lesson/finish", headers={TOKEN_HEADER: token},
                     json={"sections_read": ["n1-01-prime-factorisation"]}).json()
    code = result["claim_code"]

    assert request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": code}).status_code == 401

    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(LEARNER, "student", "kid@example.test")
    assert request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": "NS-AAAA-AAAA"}).status_code == 404
    claimed = request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": code.lower().replace("-", " ")})
    assert claimed.status_code == 200, claimed.text
    assert claimed.json() | {"lesson_title": None} == {
        "status": "claimed", "lesson_key": "n1-lesson-01", "lesson_title": None, "counted": True,
        "sections_counted": 1, "reason": None, "lesson_href": "/lessons/n1-lesson-01"}
    progress = request(app, "GET", "/api/v1/lessons/n1-lesson-01/section-progress").json()
    assert progress["completed_section_keys"] == ["n1-01-prime-factorisation"]
    again = request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": code}).json()
    assert again["status"] == "already_yours"

    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
        "00000000-0000-4000-8000-0000000000bb", "student", "other@example.test")
    # Someone else's code looks exactly like a wrong one.
    taken = request(app, "POST", "/api/v1/try-lesson/claim", json={"claim_code": code})
    assert taken.status_code == 404 and taken.json()["error"]["code"] == "try_lesson_code_invalid"
    # And a finished lesson that is claimed can no longer be answered.
    assert _answer(app, token, TRY_PLANS["sec1"].question_keys[0], {"1": "2"}).status_code == 409


def test_only_hashes_are_kept_and_no_typed_answers(tmp_path):
    app = _app(tmp_path)
    token = _start(app).json()["token"]
    _answer(app, token, TRY_PLANS["sec1"].question_keys[2], {"1": "123456789"})
    row = next(iter(app.state.try_lesson_repository.rows.values()))
    stored = json.dumps(row, default=str)
    assert token not in stored and "123456789" not in stored
    assert row["status"] == "in_progress" and row["plan_version"] == PLAN_VERSION


def test_claim_codes_read_aloud_or_typed_loosely():
    assert normalise_claim_code("ns-abcd-efgh") == "ABCDEFGH"
    assert normalise_claim_code(" abcd efgh ") == "ABCDEFGH"
