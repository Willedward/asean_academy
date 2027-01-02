"""Review inventory, pinned dependencies and protected/public preview boundaries."""

import copy
from collections import Counter
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest

from learning_api.admin_repository import BetaOperationsError
from learning_api.content_review import (
    _assert_expected,
    _serialize_item,
    catalogue_review_items,
    reviewer_preview,
    student_preview,
)
from learning_api.content_review_contracts import (
    ContentReviewItemResponse,
    RecordContentReviewRequest,
)
from learning_api.course_catalogue import CourseCatalogue

ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture(scope="module")
def catalogue():
    return CourseCatalogue(ROOT, allow_drafts=True)


@pytest.fixture(scope="module")
def draft_catalogue(draft_content):
    """The content as unreviewed drafts, for checks of the review flow from the start."""
    return CourseCatalogue(draft_content, allow_drafts=True)


def english(catalogue):
    return [item for item in catalogue_review_items(catalogue) if item.kind.startswith("english_")]


def changed(catalogue):
    clone = copy.copy(catalogue)
    clone.english_review_report = copy.deepcopy(catalogue.english_review_report)
    # A changed source is a new snapshot; do not inherit derived review items.
    clone.__dict__.pop("review_items", None)
    return clone


def test_all_753_english_records_are_reviewable_and_still_require_humans(draft_catalogue):
    catalogue = draft_catalogue
    items = english(catalogue)
    assert Counter(item.kind for item in items) == {
        "english_lesson": 44,
        "english_question": 496,  # includes 27 retired E6/E7/E9 items (Essay Writing island)
        "english_passage": 142,
        "english_checkpoint_form": 20,
        "english_assessment_form": 7,  # baseline, endline, reserve, mocks A–D
        "english_essay_prompt": 43,  # 35 practice + 8 mock-only
        "english_essay_rubric": 1,
    }
    retired = 0
    for item in items:
        row = ContentReviewItemResponse.model_validate(_serialize_item(item, {}, {}))
        if row.source_status == "retired":
            retired += 1
            assert row.review_state == "retired"
        else:
            assert row.source_status == "draft"
            assert row.review_state == "unreviewed"
        assert not row.can_request_publication
    assert retired == 35


@pytest.mark.parametrize("dependency", ["question", "passage", "profile", "revision"])
def test_protected_form_dependency_or_revision_change_invalidates_targets(catalogue, dependency):
    original = next(i for i in english(catalogue) if i.kind == "english_assessment_form")
    clone = changed(catalogue)
    report = clone.english_review_report
    if dependency == "question":
        next(
            q for q in report.questions if q.stable_key == original.model.question_keys[0]
        ).title += " changed"
    elif dependency == "passage":
        q = next(
            q
            for q in report.questions
            if q.stable_key in original.model.question_keys and q.passage_ref
        )
        next(p for p in report.passages if p.stable_key == q.passage_ref.stable_key).paragraphs[
            0
        ] += " changed"
    elif dependency == "profile":
        report.exam_profile.evidence_boundary += " changed"
    else:
        next(f for f in report.forms if f.form_key == original.stable_key).revision += 1
    current = next(i for i in english(clone) if i.stable_key == original.stable_key)
    assert current.fingerprint != original.fingerprint
    body = RecordContentReviewRequest(
        source_revision=original.revision,
        source_content_sha256=original.source_hash,
        review_fingerprint=original.fingerprint,
        dimension="english",
        decision="approved",
        notes="Synthetic test target only.",
    )
    with pytest.raises(BetaOperationsError, match="changed"):
        _assert_expected(current, body)


def test_rubric_edit_invalidates_prompt_approval_and_publication_without_rewriting_rows(draft_catalogue):
    catalogue = draft_catalogue
    original = next(i for i in english(catalogue) if i.kind == "english_essay_prompt")
    clone = changed(catalogue)
    clone.english_review_report.essay_rubrics[0].criteria[0].bands[0].descriptor += " changed"
    current = next(i for i in english(clone) if i.stable_key == original.stable_key)
    now = datetime.now(UTC)
    reviews = {
        (original.kind, original.stable_key, original.fingerprint, d): {
            "dimension": d,
            "decision": "approved",
            "reviewer_id": uuid4(),
            "reviewer_email": "fixture@example.test",
            "reviewer_role": "academic_admin",
            "notes": "Synthetic fixture",
            "created_at": now,
        }
        for d in ("english", "editorial")
    }
    lifecycle = {
        (original.kind, original.stable_key, original.fingerprint): {
            "lifecycle_request_id": uuid4(),
            "action": "publish",
            "requested_by": uuid4(),
            "requester_email": "fixture@example.test",
            "reason": "Synthetic fixture",
            "created_at": now,
        }
    }
    assert _serialize_item(original, reviews, lifecycle)["review_state"] == "publication_requested"
    row = _serialize_item(current, reviews, lifecycle)
    assert row["review_state"] == "unreviewed" and row["lifecycle_request"] is None
    assert row["english_review"] is None and row["editorial_review"] is None
    assert len(reviews) == 2 and len(lifecycle) == 1


def test_new_reviewer_previews_show_dependencies_while_public_previews_omit_them(catalogue):
    for kind in ("english_assessment_form", "english_essay_prompt", "english_essay_rubric"):
        item = next(i for i in english(catalogue) if i.kind == kind)
        protected = reviewer_preview(catalogue, kind, item.stable_key)
        assert protected["review_content"]["review_dependencies"]
        public = student_preview(catalogue, kind, item.stable_key)["public_content"]
        assert "review_dependencies" not in public and "provenance" not in public
        assert "correct_key" not in str(public)
        if kind == "english_assessment_form":
            assert "question_keys" not in public


def test_publication_metadata_does_not_invalidate_new_semantic_review(draft_catalogue):
    catalogue = draft_catalogue
    original = next(i for i in english(catalogue) if i.kind == "english_essay_prompt")
    clone = changed(catalogue)
    next(
        p for p in clone.english_review_report.essay_prompts if p.stable_key == original.stable_key
    ).status = "published"
    current = next(i for i in english(clone) if i.stable_key == original.stable_key)
    assert current.fingerprint == original.fingerprint
    assert current.source_hash != original.source_hash


def test_planned_form_cannot_request_publication(catalogue):
    item = next(i for i in english(catalogue) if i.kind == "english_assessment_form")
    row = ContentReviewItemResponse.model_validate(
        _serialize_item(replace(item, source_status="planned"), {}, {})
    )
    assert "Planned content must be authored before publication." in row.blockers
    assert not row.can_request_publication


def test_checkpoint_form_preview_shows_its_questions_without_changing_the_fingerprint(catalogue):
    from learning_api.content_review import english_review_fingerprint

    item = next(i for i in english(catalogue) if i.kind == "english_checkpoint_form")
    assert item.fingerprint == english_review_fingerprint(item.model)
    protected = reviewer_preview(catalogue, item.kind, item.stable_key)["review_content"]
    shown = [d["content"]["stable_key"] for d in protected["review_dependencies"] if d["kind"] == "english_question"]
    assert shown == list(item.model.question_keys)
    public = student_preview(catalogue, item.kind, item.stable_key)["public_content"]
    assert "review_dependencies" not in public
