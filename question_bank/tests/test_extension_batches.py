"""Topic extension batches (William, 15 December 2026): hard questions beyond the first 104.

``-mock-b`` questions are review-only and held for the timed mock papers; ``-challenge-b``
questions end their lesson's practice pool, so every learner meets them once, late in the lesson.
"""

import json
import shutil
from pathlib import Path

import pytest
from pydantic import ValidationError

from question_bank.authoring import (
    QuestionBatchManifest,
    load_manifest,
    plan_extension_batch,
    validate_authoring_pipeline,
)
from question_bank.catalogue import load_blueprint
from question_bank.course_validation import validate_course
from question_bank.maths_mocks import MockItem, load_forms, resolve_form
from question_bank.repository import content_hash

ROOT = Path(__file__).resolve().parents[2]
BANK = ROOT / "backend_resources/question_bank/g3_math"
SYLLABUS = ROOT / "backend_resources/syllabi/g3_math/v1/catalogue.json"
HOUSE_RULES = ROOT / "backend_resources/question_bank/authoring/house-rules-v2.json"
SEC1 = ROOT / "backend_resources/courses/g3_math/secondary_1/n1/v1"


def manifest(batch_id, keys, difficulty=4, level="secondary_1", topic="N7"):
    return {
        "batch_id": batch_id,
        "bank_key": f"g3-sec{level[-1]}-{topic.lower()}-v1",
        "curriculum_version": "g3_math_v1_draft",
        "school_level": level,
        "topic_code": topic,
        "status": "planned",
        "created_at": "2026-12-15T00:00:00Z",
        "generator": {
            "provider": "unassigned",
            "model": "unassigned",
            "generator_version": "unassigned",
            "prompt_version": "math-question-authoring-v2",
        },
        "source_references": [{"path": "syllabus.json", "sha256": "0" * 64, "role": "syllabus"}],
        "allocation": [{"outcome_code": "7.4", "difficulty": difficulty, "count": len(keys)}],
        "expected_question_count": len(keys),
        "question_keys": keys,
    }


def test_extension_manifests_are_small_hard_and_use_their_key_ranges():
    mock = QuestionBatchManifest.model_validate(
        manifest("g3-sec1-n7-mock-b001", ["n7-l4-701", "n7-l4-702"])
    )
    assert mock.is_mock_reserve and mock.extension_kind == "mock"
    challenge = QuestionBatchManifest.model_validate(
        manifest("g3-sec1-n7-challenge-b001", ["n7-l4-017"])
    )
    assert challenge.extension_kind == "challenge" and not challenge.is_mock_reserve
    refused = [
        manifest("g3-sec1-n7-mock-b001", [f"n7-l4-{n}" for n in range(701, 712)]),  # 11
        manifest("g3-sec1-n7-mock-b001", ["n7-l3-701"], difficulty=3),  # not hard
        manifest("g3-sec1-n7-mock-b001", ["n7-l4-017"]),  # topic number, not reserve
        manifest("g3-sec1-n7-mock-b001", ["n7-l4-751"]),  # Sec 2 reserve range
        manifest("g3-sec1-n7-challenge-b001", ["n7-l4-701"]),  # reserve number
    ]
    for payload in refused:
        with pytest.raises(ValidationError):
            QuestionBatchManifest.model_validate(payload)


def test_an_authored_extension_batch_may_hold_re_rated_questions():
    # Only planning requires difficulty 4-5; a reviewed question may be re-rated lower.
    payload = manifest("g3-sec1-n7-mock-b001", ["n7-l4-701"], difficulty=3)
    payload.update(
        status="ready_for_review",
        generator={
            "provider": "anthropic",
            "model": "claude",
            "generator_version": "hard-extension-2026-12",
            "prompt_version": "math-question-authoring-v2",
        },
    )
    assert QuestionBatchManifest.model_validate(payload).allocation[0].difficulty == 3


def test_planning_an_extension_grows_the_blueprint_and_reserves_keys(tmp_path):
    root = tmp_path / "repo"
    bank = root / "backend_resources/question_bank/g3_math/secondary_1/n7/v1"
    shutil.copytree(BANK / "secondary_1/n7/v1", bank)
    for source in (SYLLABUS, HOUSE_RULES):
        target = root / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(source, target)
    before = load_blueprint(bank / "blueprint.json")
    syllabus = root / SYLLABUS.relative_to(ROOT)
    rules = root / HOUSE_RULES.relative_to(ROOT)
    path = plan_extension_batch(
        bank / "blueprint.json", root, syllabus, rules, {("7.4", 5): 2, ("7.1", 4): 1}
    )
    planned = load_manifest(path)
    mock_batches = sorted(p.stem for p in (bank / "batches").glob("g3-sec1-n7-mock-b*.json"))
    assert planned.batch_id == mock_batches[-1]
    assert planned.status == "planned"
    serials = [int(p.stem[-3:]) for p in (bank / "questions").glob("n7-l*-7*.json")]
    nxt = max(serials) + 1
    assert planned.question_keys == [f"n7-l4-{nxt}", f"n7-l5-{nxt + 1}", f"n7-l5-{nxt + 2}"]
    after = load_blueprint(bank / "blueprint.json")
    assert after.question_count == before.question_count + 3
    assert after.difficulty_distribution["5"] == before.difficulty_distribution["5"] + 2
    challenge = load_manifest(
        plan_extension_batch(
            bank / "blueprint.json", root, syllabus, rules, {("7.2", 4): 1}, kind="challenge"
        )
    )
    challenge_batches = sorted((bank / "batches").glob("g3-sec1-n7-challenge-b*.json"))
    assert challenge.batch_id == challenge_batches[-1].stem
    used = [int(p.stem[-3:]) for p in (bank / "questions").glob("n7-l4-0*.json")]
    assert challenge.question_keys == [f"n7-l4-{max(used) + 1:03d}"]
    report = validate_authoring_pipeline(bank.parent.parent, syllabus, repository_root=root)
    assert "batch_plan_coverage" not in {issue.code for issue in report.errors}
    for bad in ({("7.4", 3): 1}, {("9.9", 4): 1}, {("7.4", 4): 11}):
        with pytest.raises(ValueError):
            plan_extension_batch(bank / "blueprint.json", root, syllabus, rules, bad)


def _reserve_keys():
    return {
        key
        for path in BANK.glob("*/*/v1/batches/*-mock-b*.json")
        for key in load_manifest(path).question_keys
    }


def test_mock_reserve_questions_stay_out_of_learner_pools(course_bank_root, tmp_path):
    report = validate_course(SEC1, course_bank_root)
    assert report.valid
    reserve = report.mock_reserve_keys
    assert reserve and reserve <= _reserve_keys()
    assert reserve <= report.review_only_keys
    assert not reserve & {q.stable_key for q in report.questions}
    course_root = tmp_path / "course"
    shutil.copytree(SEC1, course_root)
    pool_path = course_root / "question_pools/n7.json"
    payload = json.loads(pool_path.read_text())
    n7_reserve = sorted(key for key in reserve if key.startswith("n7-"))
    payload["pools"][-1]["items"][-1]["question_key"] = n7_reserve[0]
    pool_path.write_text(json.dumps(payload))
    codes = {issue.code for issue in validate_course(course_root, course_bank_root).errors}
    assert "pool_contains_mock_reserve_question" in codes


def test_challenge_questions_end_their_lesson_pool(course_bank_root, tmp_path):
    challenge = {
        key
        for path in BANK.glob("*/*/v1/batches/*-challenge-b*.json")
        for key in load_manifest(path).question_keys
    }
    report = validate_course(SEC1, course_bank_root)
    placed = [
        (pool, item)
        for pool in report.pools.pools
        for item in pool.items
        if item.question_key in challenge
    ]
    assert placed
    difficulty = {
        q.stable_key: q.difficulty for b in report.bank_reports.values() for q in b.questions
    }
    for pool, item in placed:
        # A challenge question re-rated below 3 (December 2026) keeps its place, at a lower stage.
        stage = "challenge" if difficulty[item.question_key] >= 3 else "independent"
        assert pool.type == "lesson_practice" and item.stage == stage
        # Challenge questions form the tail of the pool (old batches and new ones together).
        in_pool = sum(other.question_key in challenge for other in pool.items)
        assert item.position > len(pool.items) - in_pool
    course_root = tmp_path / "course"
    shutil.copytree(SEC1, course_root)
    pool_path = course_root / "question_pools/n7.json"
    payload = json.loads(pool_path.read_text())
    items = payload["pools"][3]["items"]
    items[0]["question_key"], items[-1]["question_key"] = (
        items[-1]["question_key"],
        items[0]["question_key"],
    )
    pool_path.write_text(json.dumps(payload))
    codes = {issue.code for issue in validate_course(course_root, course_bank_root).errors}
    assert {"challenge_question_not_last", "challenge_question_placement"} & codes


def test_mocks_may_use_reserve_questions_but_never_borrow_them():
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "build_maths_mocks", ROOT / "question_bank/scripts/build_maths_mocks.py"
    )
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    catalogue = builder.Catalogue()
    form = load_forms(ROOT)[0]
    questions = {
        q.stable_key: q
        for r in catalogue.reports.values()
        for b in r.bank_reports.values()
        for q in b.questions
    }
    # The first reserve question still rated hard after the December 2026 re-rating.
    key = next(k for k in sorted(_reserve_keys()) if questions[k].difficulty >= 4)
    q = questions[key]
    item = MockItem(key=key, revision=q.revision, sha256=content_hash(q))
    assert resolve_form(form.model_copy(update={"items": [item]}), catalogue, published=False)
    borrowed = item.model_copy(update={"borrowed_from": "g3-sec1-math/n7-adaptive-reserve"})
    with pytest.raises(ValueError, match="Mock-reserve"):
        resolve_form(form.model_copy(update={"items": [borrowed]}), catalogue, published=False)
