"""From recorded approvals to published source files, without touching the repository's own files."""

from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row
from question_bank.repository import QuestionImporter

from learning_api.admin_repository import BetaOperationsError, PostgresBetaOperationsRepository
from learning_api.content_review import (
    _subject_dimension,
    catalogue_review_items,
    request_bulk_publication,
)
from learning_api.content_review_contracts import BulkPublicationRequest
from learning_api.course_catalogue import CourseCatalogue
from learning_api.identity import AuthenticatedLearner

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services/learning_api/scripts"))
from publish_approved_content import publish_requested  # noqa: E402

REASON = "Ready for the synthetic publication test."


def _approve(connection, items, reviewer):
    for item in items:
        for dimension in (_subject_dimension(item.kind), "editorial"):
            connection.execute(
                """insert into content_review_records(item_kind, stable_key, source_revision,
                   source_content_sha256, review_fingerprint, dimension, decision, reviewer_id, notes, request_id)
                   values (%s,%s,%s,%s,%s,%s,'approved',%s,'Synthetic test decision',%s)""",
                (item.kind, item.stable_key, item.revision, item.source_hash, item.fingerprint,
                 dimension, reviewer, str(uuid4())),
            )


@pytest.fixture
def review(tmp_path):
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a migrated and imported disposable database")
    reviewer = uuid4()
    with psycopg.connect(url) as connection:
        connection.execute("truncate content_lifecycle_requests, content_review_records")
        connection.execute("insert into auth.users(id, email) values (%s, 'p@example.test')", (reviewer,))
        connection.execute(
            "insert into profiles(id, email, role) values (%s, %s, 'academic_admin')",
            (reviewer, f"publisher-{reviewer}@example.test"),
        )
    root = tmp_path / "repo"
    shutil.copytree(
        ROOT / "backend_resources", root / "backend_resources",
        ignore=shutil.ignore_patterns("review_packets", "sample_papers"),
    )
    shutil.copytree(ROOT / "backend_resources/sample_papers", root / "backend_resources/sample_papers")
    catalogue = CourseCatalogue(root, allow_drafts=True)
    administrator = AuthenticatedLearner(str(reviewer), "academic_admin", "p@example.test")
    yield url, root, catalogue, administrator
    with psycopg.connect(url) as connection:
        connection.execute("truncate content_lifecycle_requests, content_review_records")


def _request_all(url, catalogue, administrator):
    repository = PostgresBetaOperationsRepository(url)
    preview = request_bulk_publication(
        repository, catalogue, administrator, BulkPublicationRequest(reason=REASON), "r1"
    )
    assert preview["recorded"] is False
    with pytest.raises(BetaOperationsError) as stale:
        request_bulk_publication(
            repository, catalogue, administrator,
            BulkPublicationRequest(reason=REASON, expected_count=preview["total"] + 1), "r2",
        )
    assert stale.value.code == "bulk_publication_stale"
    done = request_bulk_publication(
        repository, catalogue, administrator,
        BulkPublicationRequest(reason=REASON, expected_count=preview["total"]), "r3",
    )
    assert done == {**preview, "recorded": True}
    again = request_bulk_publication(
        repository, catalogue, administrator, BulkPublicationRequest(reason=REASON), "r4"
    )
    assert again["total"] == 0
    return done


def _read_only(url):
    connection = psycopg.connect(url, row_factory=dict_row)
    connection.execute("set transaction read only")
    return connection


def _texts(root):
    return {path: path.read_text() for path in (root / "backend_resources").rglob("*.json")}


@pytest.mark.postgres
def test_only_approved_and_requested_content_is_published(review):
    url, root, catalogue, administrator = review
    items = {(item.kind, item.stable_key): item for item in catalogue_review_items(catalogue)}
    chosen = [items["question", "n1-l2-017"], items["gat_set", "gat-b001-practice-series"]]
    chosen += [i for i in items.values() if i.kind == "gat_question" and i.batch_id == chosen[1].stable_key]
    chosen += [i for i in items.values() if i.kind == "english_essay_rubric"]
    chosen += [next(i for i in items.values() if i.kind == "english_essay_prompt")]
    with psycopg.connect(url) as connection:
        _approve(connection, chosen, administrator.learner_id)
    done = _request_all(url, catalogue, administrator)
    assert done["counts"] == {
        "english_essay_prompt": 1, "english_essay_rubric": 1, "gat_set": 1, "question": 1,
    }

    before = _texts(root)
    with _read_only(url) as connection:
        result = publish_requested(connection, root)
        assert result == {**done["counts"], "gat_question": 2}
        assert publish_requested(connection, root) == {}
    changed = {path.name for path, text in _texts(root).items() if text != before[path]}
    assert len(changed) == 6 and {"n1-l2-017.json", "catalogue.json"} <= changed

    # Approvals still match after publishing, including prompts that depend on a rubric.
    edited = CourseCatalogue(root, allow_drafts=True)
    after = {(item.kind, item.stable_key): item for item in catalogue_review_items(edited)}
    assert all(after[key].fingerprint == item.fingerprint for key, item in items.items())

    # The same revision keeps its content and gains its review date in the database.
    question = next(q for q in edited.review_questions if q.stable_key == "n1-l2-017")
    with psycopg.connect(url) as connection:
        with connection.cursor() as cursor:
            assert QuestionImporter(connection).import_question(cursor, question)["status"] == "unchanged"
            cursor.execute(
                """select q.status::text, v.reviewed_at is not null from math_questions q
                   join math_question_versions v on v.question_id = q.id and v.is_current
                   where q.stable_key = 'n1-l2-017'"""
            )
            assert cursor.fetchone() == ("published", True)
        connection.rollback()


@pytest.mark.postgres
def test_files_are_put_back_when_the_result_would_fail_the_release_checks(review):
    url, root, catalogue, administrator = review
    prompt = next(i for i in catalogue_review_items(catalogue) if i.kind == "english_essay_prompt")
    with psycopg.connect(url) as connection:
        _approve(connection, [prompt], administrator.learner_id)
    _request_all(url, catalogue, administrator)
    before = _texts(root)
    with _read_only(url) as connection, pytest.raises(ValueError, match="Nothing was changed"):
        publish_requested(connection, root)  # Its rubric is still a draft.
    assert _texts(root) == before
