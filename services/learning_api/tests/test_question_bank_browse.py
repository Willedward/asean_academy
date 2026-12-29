"""Question bank: browse, filters, search, saved questions and practice sets (local engine)."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import httpx
import pytest
from question_bank.practice import solution_for

from learning_api import dependencies
from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue
from learning_api.main import create_app
from learning_api.question_bank_browse import (
    DIFFICULTY_BANDS,
    LocalQuestionBankRepository,
    QuestionBankError,
    QuestionBankService,
    bank_entries,
    difficulty_band,
    progress_from,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
CATALOGUE = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True)
ALL_KEYS = {question.stable_key for question in CATALOGUE.all_questions}
# Content fields that must never appear in a list response.
PRIVATE_FIELDS = {
    "stem",
    "parts",
    "solution",
    "steps",
    "hints",
    "canonical_answer",
    "canonical_latex",
}


def application(tmp_path: Path):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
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


def service(repository=None, **overrides) -> QuestionBankService:
    options = {
        "servable_keys": ALL_KEYS,
        "active_course_keys": [],
        "all_lessons": True,
        **overrides,
    }
    return QuestionBankService(
        CATALOGUE,
        repository or LocalQuestionBankRepository(Path("/nonexistent.sqlite3")),
        "development-learner",
        **options,
    )


def _keys(obj) -> set[str]:
    if isinstance(obj, dict):
        return set(obj) | set().union(*(_keys(v) for v in obj.values()))
    if isinstance(obj, list):
        return set().union(*(_keys(v) for v in obj)) if obj else set()
    return set()


def test_difficulty_bands_cover_every_level_once():
    levels = sorted(level for band in DIFFICULTY_BANDS.values() for level in band)
    assert levels == [1, 2, 3, 4, 5]
    assert [difficulty_band(n) for n in (1, 2, 3, 4, 5)] == [
        "easy",
        "easy",
        "medium",
        "hard",
        "hard",
    ]


@pytest.mark.parametrize(
    ("state", "attempts", "incorrect", "correct", "resolution", "expected"),
    [
        (None, 0, 0, 0, None, "not_tried"),
        ("unseen", 0, 0, 0, None, "not_tried"),
        ("correct", 1, 0, 1, "clean_correct", "correct"),
        ("correct", 3, 2, 1, None, "correct"),
        # SQLite: a give-up is gave_up; right after a miss is queued with a correct answer
        ("gave_up", 2, 2, 0, None, "missed"),
        ("queued_for_retry", 2, 1, 1, None, "correct"),
        ("attempting", 1, 1, 0, None, "missed"),
        # PostgreSQL: a give-up is queued for retry with last_resolution gave_up
        ("queued_for_retry", 2, 2, 0, "gave_up", "missed"),
        ("queued_for_retry", 2, 1, 1, "assisted_correct", "correct"),
        ("attempting", 3, 2, 1, "incorrect", "missed"),
    ],
)
def test_progress_words(state, attempts, incorrect, correct, resolution, expected):
    assert progress_from(state, attempts, incorrect, correct, resolution) == expected


def test_bank_leaves_out_checkpoints_mixed_and_unservable_questions():
    entries = bank_entries(CATALOGUE, ALL_KEYS)
    assert entries
    checkpoint_keys = {
        item.question_key
        for report in CATALOGUE.reports.values()
        for pool in report.pools.pools
        if pool.type == "unit_checkpoint"
        for item in pool.items
    }
    keys = {entry.question_key for entry in entries}
    assert not keys & checkpoint_keys
    assert not any(entry.unit_key.endswith("-mixed") for entry in entries)
    assert {entry.level for entry in entries} == {1, 2}
    published = {q.stable_key for q in CATALOGUE.all_questions if q.status == "published"}
    assert {e.question_key for e in bank_entries(CATALOGUE, published)} <= published


def test_bank_leaves_out_adaptive_reserve_questions():
    reports = CATALOGUE.reports.values()
    lesson_practice = {
        item.question_key
        for report in reports
        for pool in report.pools.pools
        if pool.type == "lesson_practice"
        for item in pool.items
    }
    reserve_only = {
        item.question_key
        for report in reports
        for pool in report.pools.pools
        if pool.type == "adaptive_reserve"
        for item in pool.items
    } - lesson_practice
    assert reserve_only, "the catalogue has adaptive reserve questions"
    bank = service()
    assert not {entry.question_key for entry in bank.entries} & reserve_only
    listed = {item["question_key"] for item in bank.browse(limit=50)["items"]}
    assert not listed & reserve_only
    reserve_key = sorted(reserve_only)[0]
    with pytest.raises(QuestionBankError) as refused:
        bank.practice_set([reserve_key])
    assert refused.value.code == "question_not_in_bank"
    with pytest.raises(QuestionBankError):
        bank.set_saved(reserve_key, True)


def test_filters_search_and_tabs():
    bank = service()
    everything = bank.browse(limit=50)
    assert everything["counts"]["all"] == len(bank.entries)
    assert everything["counts"]["not_tried"] == len(bank.entries)
    assert everything["counts"]["missed"] == everything["counts"]["saved"] == 0
    topic = everything["topics"][0]
    lesson = topic["lessons"][0]

    by_topic = bank.browse(unit_key=topic["unit_key"], limit=50)
    assert by_topic["total"] == topic["question_count"]
    assert {item["unit_key"] for item in by_topic["items"]} == {topic["unit_key"]}

    by_lesson = bank.browse(lesson_key=lesson["lesson_key"], limit=50)
    assert by_lesson["total"] == lesson["question_count"]

    hard = bank.browse(difficulty=["hard"], limit=50)
    assert hard["items"] and all(item["difficulty"] >= 4 for item in hard["items"])
    easy_or_medium = bank.browse(difficulty=["easy", "medium"], limit=50)
    assert all(item["difficulty"] <= 3 for item in easy_or_medium["items"])
    assert hard["total"] + easy_or_medium["total"] == everything["total"]

    no_calc = bank.browse(calculator="not_allowed", limit=50)
    calc = bank.browse(calculator="allowed", limit=50)
    assert no_calc["total"] + calc["total"] == everything["total"]
    assert all(item["calculator_allowed"] is False for item in no_calc["items"])

    title = everything["items"][0]["title"]
    found = bank.browse(search=title.upper(), limit=50)
    assert title in {item["title"] for item in found["items"]}
    by_topic_name = bank.browse(search=topic["title"].lower(), limit=50)
    assert by_topic_name["total"] >= topic["question_count"]
    assert bank.browse(search="zzzz-no-such-question")["total"] == 0


def test_paging_walks_every_question_once():
    bank = service()
    seen, cursor = [], None
    while True:
        page = bank.browse(cursor=cursor, limit=50)
        seen.extend(item["question_key"] for item in page["items"])
        cursor = page["next_cursor"]
        if cursor is None:
            break
    assert len(seen) == len(set(seen)) == len(bank.entries)
    with pytest.raises(QuestionBankError):
        bank.browse(cursor="not-a-number")


def test_enrolled_courses_only():
    bank = service(active_course_keys=["g3-sec1-math"])
    assert {entry.course_key for entry in bank.entries} == {"g3-sec1-math"}
    assert [level["level"] for level in bank.browse()["levels"]] == [1]


def test_free_plan_locks_lessons_beyond_the_first():
    bank = service(all_lessons=False)
    result = bank.browse(limit=50)
    locked = [
        item
        for item in bank.browse(limit=50, unit_key=result["topics"][0]["unit_key"])["items"]
        if item["locked"]
    ]
    for item in locked:
        assert not CATALOGUE.lesson_is_free(item["lesson_key"])
    assert result["locked_count"] > 0
    assert service().browse()["locked_count"] == 0


def test_saved_tab_and_practice_set_rules():
    repository = LocalQuestionBankRepository(Path("/nonexistent.sqlite3"))
    bank = service(repository=repository)
    first, second = bank.entries[0].question_key, bank.entries[1].question_key
    assert bank.set_saved(first, True) == {"question_key": first, "saved": True}
    saved = bank.browse(tab="saved")
    assert [item["question_key"] for item in saved["items"]] == [first]
    assert saved["items"][0]["saved"] is True
    bank.set_saved(first, False)
    assert bank.browse(tab="saved")["total"] == 0
    with pytest.raises(QuestionBankError) as unknown:
        bank.set_saved("n1-l1-9999", True)
    assert unknown.value.status == 404

    assert [e.question_key for e in bank.practice_set([second, first])] == [second, first]
    with pytest.raises(QuestionBankError):
        bank.practice_set([first, first])
    with pytest.raises(QuestionBankError):
        bank.practice_set([e.question_key for e in bank.entries[:11]])


def test_list_endpoint_never_sends_question_content(tmp_path):
    app = application(tmp_path)
    response = request(app, "GET", "/api/v1/question-bank/questions", params={"limit": 50})
    assert response.status_code == 200
    body = response.json()
    assert body["items"] and body["practice_set_limit"] == 10
    assert not _keys(body) & PRIVATE_FIELDS
    assert [subject["key"] for subject in body["subjects"]] == ["maths", "english", "gat"]
    assert [subject["available"] for subject in body["subjects"]] == [True, False, False]
    text = json.dumps(body)
    question = next(
        q for q in CATALOGUE.all_questions if q.stable_key == body["items"][0]["question_key"]
    )
    for part in solution_for(question)["parts"]:
        assert f'"{part["canonical_latex"]}"' not in text or not part["canonical_latex"]


def test_list_endpoint_uses_the_learner_page_read_limit(tmp_path, monkeypatch):
    from dataclasses import replace

    from learning_api.abuse import POLICIES

    monkeypatch.setitem(
        POLICIES, "learner_page_read", replace(POLICIES["learner_page_read"], limit=1)
    )
    app = application(tmp_path)
    assert request(app, "GET", "/api/v1/question-bank/questions").status_code == 200
    blocked = request(app, "GET", "/api/v1/question-bank/questions")
    assert blocked.status_code == 429


def test_endpoints_validate_input(tmp_path):
    app = application(tmp_path)
    assert (
        request(app, "GET", "/api/v1/question-bank/questions", params={"tab": "nope"}).status_code
        == 422
    )
    assert (
        request(
            app, "GET", "/api/v1/question-bank/questions", params={"difficulty": "extreme"}
        ).status_code
        == 422
    )
    assert (
        request(app, "GET", "/api/v1/question-bank/questions", params={"q": "x" * 81}).status_code
        == 422
    )
    assert request(app, "PUT", "/api/v1/question-bank/saved/not-a-key").status_code == 422
    assert request(app, "PUT", "/api/v1/question-bank/saved/n1-l1-9999").status_code == 404
    too_many = request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        headers={"Idempotency-Key": "too-many"},
        json={"question_keys": [f"n1-l1-{n:02d}" for n in range(1, 12)]},
    )
    assert too_many.status_code == 422
    no_key = request(
        app, "POST", "/api/v1/question-bank/practice-sets", json={"question_keys": ["n1-l1-01"]}
    )
    assert no_key.status_code == 422


def test_save_then_practise_a_set_with_the_normal_marking(tmp_path):
    app = application(tmp_path)
    listing = request(app, "GET", "/api/v1/question-bank/questions", params={"limit": 3}).json()
    keys = [item["question_key"] for item in listing["items"]]

    saved = request(app, "PUT", f"/api/v1/question-bank/saved/{keys[0]}")
    assert saved.status_code == 200 and saved.json() == {"question_key": keys[0], "saved": True}
    tab = request(app, "GET", "/api/v1/question-bank/questions", params={"tab": "saved"}).json()
    assert [item["question_key"] for item in tab["items"]] == [keys[0]]
    assert request(app, "DELETE", f"/api/v1/question-bank/saved/{keys[0]}").json()["saved"] is False

    created = request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        headers={"Idempotency-Key": "bank-set-1"},
        json={"question_keys": keys},
    )
    assert created.status_code == 201, created.text
    session = created.json()
    assert session["mode"] == "question_bank"
    assert session["question_count"] == 3
    assert session["lesson_key"] is None and session["unit_key"] is None
    replay = request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        headers={"Idempotency-Key": "bank-set-1"},
        json={"question_keys": keys},
    )
    assert replay.json()["session_id"] == session["session_id"]

    session_id = session["session_id"]
    first = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next").json()
    assert first["question"]["stable_key"] == keys[0]
    question = next(q for q in CATALOGUE.all_questions if q.stable_key == keys[0])
    wrong = {str(part.position): "7" for part in question.parts}
    attempt = request(
        app,
        "POST",
        "/api/v1/attempts",
        headers={"Idempotency-Key": "bank-attempt-1"},
        json={
            "session_id": session_id,
            "question_key": keys[0],
            "question_revision": first["question"]["revision"],
            "answers": wrong,
        },
    )
    assert attempt.status_code == 200, attempt.text
    assert attempt.json()["correct"] is False

    missed = request(app, "GET", "/api/v1/question-bank/questions", params={"tab": "missed"}).json()
    assert keys[0] in {item["question_key"] for item in missed["items"]}
    summary = request(app, "GET", f"/api/v1/practice-sessions/{session_id}")
    assert summary.status_code == 200 and summary.json()["mode"] == "question_bank"


def test_lesson_practice_cannot_start_a_bank_mode(tmp_path):
    app = application(tmp_path)
    response = request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        headers={"Idempotency-Key": "wrong-mode"},
        json={"mode": "question_bank", "lesson_key": "n1-lesson-01"},
    )
    assert response.status_code == 422


def test_free_plan_set_with_a_locked_question_is_refused(tmp_path, monkeypatch):
    app = application(tmp_path)
    monkeypatch.setattr(dependencies, "plan_allows", lambda request, learner, feature: False)
    listing = request(app, "GET", "/api/v1/question-bank/questions", params={"limit": 50}).json()
    locked = next(item for item in listing["items"] if item["locked"])
    free = next(item for item in listing["items"] if not item["locked"])
    refused = request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        headers={"Idempotency-Key": "locked-set"},
        json={"question_keys": [free["question_key"], locked["question_key"]]},
    )
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "plan_upgrade_required"
    allowed = request(
        app,
        "POST",
        "/api/v1/question-bank/practice-sets",
        headers={"Idempotency-Key": "free-set"},
        json={"question_keys": [free["question_key"]]},
    )
    assert allowed.status_code == 201


def test_search_matches_the_start_of_words_only():
    from types import SimpleNamespace

    from learning_api.question_bank_browse import _matches_search

    entry = SimpleNamespace(search_text="prime factors of 1260 numbers and their operations")
    assert _matches_search(entry, "prime")
    assert _matches_search(entry, "Fact 1260")
    assert not _matches_search(entry, "ratio")  # inside "operations"
    assert not _matches_search(entry, "prime ratio")
    ratio = SimpleNamespace(search_text="share in a ratio ratio and proportion")
    assert _matches_search(ratio, "ratio")
