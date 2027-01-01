"""New kinds use real append-only review/lifecycle tables on disposable databases only."""

import copy
from dataclasses import replace
from uuid import uuid4

import psycopg
import pytest
from test_launch_readiness_postgres import catalogue as catalogue
from test_launch_readiness_postgres import clean_template as clean_template
from test_launch_readiness_postgres import database as database

from learning_api.admin_repository import BetaOperationsError, PostgresBetaOperationsRepository
from learning_api.content_review import (
    catalogue_review_items,
    list_review_queue,
    record_review,
    request_lifecycle,
    verify_release_workflow,
)
from learning_api.content_review_contracts import CreateLifecycleRequest, RecordContentReviewRequest
from learning_api.course_catalogue import CourseCatalogue
from learning_api.identity import AuthenticatedLearner

pytestmark = pytest.mark.postgres


@pytest.fixture(scope="module")
def draft_catalogue(draft_content):
    """The real English content is published; review and publication start from drafts."""
    return CourseCatalogue(draft_content, allow_drafts=True)


@pytest.mark.parametrize(
    "kind", ["english_assessment_form", "english_essay_prompt", "english_essay_rubric"]
)
def test_new_kinds_require_both_reviews_and_stale_dependencies_invalidate_requests(
    database, draft_catalogue, kind
):
    catalogue = draft_catalogue
    admins = {}
    with psycopg.connect(database) as connection:
        for role in ("academic_admin", "content_admin"):
            actor = AuthenticatedLearner(str(uuid4()), role, f"{uuid4()}@example.test")
            connection.execute(
                "insert into auth.users(id,email) values(%s,%s)", (actor.learner_id, actor.email)
            )
            connection.execute(
                "insert into profiles(id,email,display_name,role) values(%s,%s,'Synthetic reviewer',%s)",
                (actor.learner_id, actor.email, role),
            )
            admins[role] = actor
    repo = PostgresBetaOperationsRepository(database)
    item = next(i for i in catalogue_review_items(catalogue) if i.kind == kind)
    identity = dict(
        source_revision=item.revision,
        source_content_sha256=item.source_hash,
        review_fingerprint=item.fingerprint,
    )
    publication = CreateLifecycleRequest(
        **identity, action="publish", reason="Synthetic fixture request, not a real approval."
    )
    with pytest.raises(BetaOperationsError, match="approval"):
        request_lifecycle(
            repo,
            catalogue,
            admins["academic_admin"],
            kind,
            item.stable_key,
            publication,
            "fixture-blocked",
        )
    with pytest.raises(BetaOperationsError, match="academic administrator"):
        record_review(
            repo,
            catalogue,
            admins["content_admin"],
            kind,
            item.stable_key,
            RecordContentReviewRequest(
                **identity,
                dimension="english",
                decision="approved",
                notes="Synthetic fixture review.",
            ),
            "fixture-denied",
        )
    for dimension, role in (("english", "academic_admin"), ("editorial", "content_admin")):
        record_review(
            repo,
            catalogue,
            admins[role],
            kind,
            item.stable_key,
            RecordContentReviewRequest(
                **identity,
                dimension=dimension,
                decision="approved",
                notes="Synthetic fixture review.",
            ),
            "fixture-review",
        )
    request_lifecycle(
        repo,
        catalogue,
        admins["academic_admin"],
        kind,
        item.stable_key,
        publication,
        "fixture-publication",
    )
    if kind != "english_essay_rubric":
        with repo._connect() as connection:
            with pytest.raises(BetaOperationsError, match="unpublished review dependency"):
                verify_release_workflow(
                    connection, catalogue, items=[replace(item, source_status="published")]
                )
    clone = copy.copy(catalogue)
    clone.english_review_report = copy.deepcopy(catalogue.english_review_report)
    # A changed source is a new snapshot; do not inherit derived review items.
    clone.__dict__.pop("review_items", None)
    if kind == "english_assessment_form":
        clone.english_review_report.exam_profile.evidence_boundary += " changed"
    elif kind == "english_essay_prompt":
        clone.english_review_report.essay_rubrics[0].criteria[0].description += " changed"
    else:
        clone.english_review_report.essay_rubrics[0].revision += 1
        for prompt in clone.english_review_report.essay_prompts:
            prompt.rubric_revision += 1
    queue = list_review_queue(
        repo,
        clone,
        kind=kind,
        source_status=None,
        review_state=None,
        search=item.stable_key,
        limit=10,
        offset=0,
    )
    row = next(row for row in queue["items"] if row["stable_key"] == item.stable_key)
    assert row["review_state"] == "unreviewed"
    assert row["lifecycle_request"] is None and not row["can_request_publication"]
    assert row["source_status"] == "draft"
    with pytest.raises(BetaOperationsError, match="changed"):
        request_lifecycle(
            repo,
            clone,
            admins["academic_admin"],
            kind,
            item.stable_key,
            publication,
            "fixture-stale",
        )
    with psycopg.connect(database) as connection:
        assert connection.execute("select count(*) from content_review_records").fetchone()[0] == 2
        assert (
            connection.execute("select count(*) from content_lifecycle_requests").fetchone()[0] == 1
        )
