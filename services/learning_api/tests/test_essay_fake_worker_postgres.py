"""Fake-provider worker integration with the real queue, leases and allowance ledger."""

from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.english_repository import EnglishObjectiveImporter
from question_bank.english_validation import validate_english_foundation

from learning_api.english_contracts import EnglishEssaySelfReviewCriterionRequest
from learning_api.english_essay_allowance import (
    EssayFeedbackLimits,
    EssayFeedbackQuote,
    PostgresEssayFeedbackAllowanceRepository,
)
from learning_api.english_essay_fake_worker import (
    FAKE_MODEL,
    FAKE_PROVIDER,
    FakeEssayFeedbackProvider,
    run_fake_batch,
)
from learning_api.english_essay_provider_feedback import (
    PROVIDER_FEEDBACK_SCHEMA_VERSION,
    process_claimed_provider_feedback_attempt,
)
from learning_api.english_essay_provider_repository import (
    PostgresEnglishEssayProviderFeedbackRepository,
)
from learning_api.english_essay_repository import PostgresEnglishEssayRepository
from learning_api.english_essay_service import EnglishEssayService

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


@pytest.fixture(scope="module")
def template_db():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "essay_worker_template_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        with psycopg.connect(target, autocommit=True) as connection:
            connection.execute(helper)
            for path in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                connection.execute(path.read_text())
            EnglishObjectiveImporter(connection).import_all(
                validate_english_foundation(ROOT / "backend_resources/english/v1")
            )
        yield parent, name
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


@pytest.fixture
def setup(template_db):
    parent, template = template_db
    name = "essay_worker_test_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(
            sql.SQL("create database {} template {}").format(
                sql.Identifier(name), sql.Identifier(template)
            )
        )
    try:
        yield target
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def reviewed_submission(url, learner=None, *, reviewed=True):
    if learner is None:
        learner = str(uuid4())
        with psycopg.connect(url) as connection:
            connection.execute(
                "insert into auth.users(id,email) values(%s,%s)",
                (learner, "synthetic@example.invalid"),
            )
    essays = PostgresEnglishEssayRepository(url)
    service = EnglishEssayService(ROOT, essays, learner, allow_drafts=True)
    prompt = service.current_prompt()
    draft = service.create_or_resume(
        prompt_key=prompt.stable_key, prompt_revision=prompt.revision, idempotency_key="draft"
    )
    saved = service.update(
        draft.draft_id,
        body="Synthetic essay — with a 🐦 and two sentences. This text is private test data.",
        expected_edit_revision=1,
    )
    submission = service.submit(
        draft.draft_id, expected_edit_revision=saved.edit_revision, idempotency_key="submission"
    )
    workspace = service.self_review_workspace(submission.submission_id)
    if not reviewed:
        return service, submission, workspace
    service.create_self_review(
        submission.submission_id,
        criterion_reflections=[
            EnglishEssaySelfReviewCriterionRequest(
                criterion_key=c.criterion_key,
                selected_band_level=3,
                evidence_note="Synthetic reflection.",
                improvement_action="Synthetic revision.",
            )
            for c in workspace.criteria
        ],
        overall_reflection="Synthetic self-review.",
        idempotency_key="self-review",
    )
    return service, submission, workspace


def enqueue(url, *, provider=FAKE_PROVIDER, model=FAKE_MODEL, learner=None):
    service, submission, workspace = reviewed_submission(url, learner)
    learner = service.learner_id
    allowances = PostgresEssayFeedbackAllowanceRepository(url)
    limits = EssayFeedbackLimits(
        enabled=True,
        monthly_feedback=10,
        monthly_cost_micros_sgd=10000,
        academy_monthly_cost_micros_sgd=100000,
        max_feedback_cost_micros_sgd=1000,
    )
    reservation = allowances.reserve(
        learner,
        submission.submission_id,
        quote=EssayFeedbackQuote(max_cost_micros_sgd=1000),
        limits=limits,
        idempotency_key="reservation",
        request_id="synthetic-reserve",
        provider_name=provider,
        model_name=model,
        policy_version="synthetic-policy-v1",
    )
    repository = PostgresEnglishEssayProviderFeedbackRepository(url)
    attempt = repository.enqueue(
        learner,
        submission.submission_id,
        reservation=reservation,
        rubric_key=workspace.rubric_key,
        rubric_revision=workspace.rubric_revision,
        rubric_criteria=[c.model_dump() for c in workspace.criteria],
        provider_name=provider,
        model_name=model,
        policy_version="synthetic-policy-v1",
        schema_version=PROVIDER_FEEDBACK_SCHEMA_VERSION,
    )
    return repository, attempt, service, allowances, limits


def test_worker_commits_once_keeps_fake_out_of_live_report_and_replays_safely(setup):
    repository, attempt, service, allowances, limits = enqueue(setup)
    result = run_fake_batch(repository)
    assert result["claimed"] == result["succeeded"] == 1
    assert run_fake_batch(repository)["claimed"] == 0
    assert service.feedback_report(attempt["submission_id"]).feedback is None
    usage = allowances.allowance(service.learner_id, limits)
    assert usage.monthly_feedback_remaining == 9
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute("select count(*) from english_essay_provider_feedback").fetchone()[0]
            == 1
        )
        assert (
            connection.execute(
                "select actual_cost_micros_sgd from english_essay_feedback_reservations"
            ).fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from english_essay_feedback_usage_events where event_type='committed'"
            ).fetchone()[0]
            == 1
        )


@pytest.mark.parametrize("scenario", ["timeout", "malformed", "evidence_mismatch"])
def test_invalid_or_timed_out_output_releases_reservation_without_feedback(setup, scenario):
    repository, attempt, service, allowances, limits = enqueue(setup)
    result = run_fake_batch(repository, scenario=scenario)
    assert result["failed"] == 1
    assert run_fake_batch(repository)["claimed"] == 0
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 10
    with psycopg.connect(setup) as connection:
        row = connection.execute(
            "select status,last_error_message from english_essay_provider_feedback_attempts"
        ).fetchone()
        assert row[0] == "permanent_failed" and "private test data" not in row[1]
        assert (
            connection.execute("select count(*) from english_essay_provider_feedback").fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from english_essay_feedback_usage_events where event_type='released'"
            ).fetchone()[0]
            == 1
        )


def test_scope_and_bounded_batches_do_not_process_other_providers_or_models(setup):
    repository, _, _, _, _ = enqueue(setup, provider="other-provider")
    enqueue(setup, model="different-model")
    enqueue(setup)
    enqueue(setup)
    first = run_fake_batch(repository, max_jobs=1)
    assert first["claimed"] == 1
    assert run_fake_batch(repository)["claimed"] == 1
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute(
                "select count(*) from english_essay_provider_feedback_attempts where status='queued'"
            ).fetchone()[0]
            == 2
        )


def test_concurrent_workers_do_not_call_or_commit_one_attempt_twice(setup):
    repository, _, _, _, _ = enqueue(setup)
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(lambda _: run_fake_batch(repository), range(2)))
    assert sum(r["claimed"] for r in results) == 1
    assert sum(r["succeeded"] for r in results) == 1


@pytest.mark.parametrize("legacy", [False, True])
def test_crashed_lease_is_failed_released_and_never_automatically_recalled(setup, legacy):
    repository, attempt, service, allowances, limits = enqueue(setup)
    claimed = repository.claim_next(
        provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL, worker_id="crashed-worker"
    )
    with psycopg.connect(setup) as connection:
        if legacy:
            connection.execute("""update english_essay_provider_feedback_attempts
                set lease_expires_at=null,updated_at=clock_timestamp()-interval '6 minutes'""")
        else:
            connection.execute(
                "update english_essay_provider_feedback_attempts set lease_expires_at=clock_timestamp()-interval '1 second'"
            )
    recovered = run_fake_batch(repository)
    assert recovered["recovered"] == 1 and recovered["claimed"] == 0
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 10
    # A late completion cannot change the sweeper's terminal state or consume usage.
    assert not process_claimed_provider_feedback_attempt(
        repository, claimed, provider=FakeEssayFeedbackProvider(), request_id="late-worker"
    )
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute("select count(*) from english_essay_provider_feedback").fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from english_essay_feedback_usage_events where event_type='released'"
            ).fetchone()[0]
            == 1
        )


@pytest.mark.parametrize("legacy", [False, True])
def test_expired_worker_cannot_publish_even_before_recovery(setup, legacy):
    repository, _, service, allowances, limits = enqueue(setup)
    claimed = repository.claim_next(
        provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL, worker_id="expired"
    )
    with psycopg.connect(setup) as connection:
        if legacy:
            connection.execute("""update english_essay_provider_feedback_attempts
                set lease_expires_at=null,updated_at=clock_timestamp()-interval '6 minutes'""")
        else:
            connection.execute("""update english_essay_provider_feedback_attempts
                set lease_expires_at=clock_timestamp()-interval '1 second'""")
    assert not process_claimed_provider_feedback_attempt(
        repository, claimed, provider=FakeEssayFeedbackProvider(), request_id="late"
    )
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 10
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute("select count(*) from english_essay_provider_feedback").fetchone()[0]
            == 0
        )


def test_live_lease_is_not_recovered_or_processed_twice(setup):
    repository, _, service, allowances, limits = enqueue(setup)
    repository.claim_next(
        provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL, worker_id="active-worker"
    )
    result = run_fake_batch(repository)
    assert result["recovered"] == result["claimed"] == 0
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 9
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute("select status from english_essay_feedback_reservations").fetchone()[
                0
            ]
            == "reserved"
        )


def test_retry_requires_fresh_reservation_and_replays_that_exact_new_attempt(setup):
    repository, first, service, allowances, limits = enqueue(setup)
    run_fake_batch(repository, scenario="timeout")
    workspace = service.self_review_workspace(first["submission_id"])
    reservation = allowances.reserve(
        service.learner_id,
        first["submission_id"],
        quote=EssayFeedbackQuote(max_cost_micros_sgd=1000),
        limits=limits,
        idempotency_key="explicit-retry",
        request_id="explicit-retry",
        provider_name=FAKE_PROVIDER,
        model_name=FAKE_MODEL,
        policy_version="synthetic-policy-v1",
    )
    arguments = dict(
        reservation=reservation,
        rubric_key=workspace.rubric_key,
        rubric_revision=workspace.rubric_revision,
        rubric_criteria=[c.model_dump() for c in workspace.criteria],
        provider_name=FAKE_PROVIDER,
        model_name=FAKE_MODEL,
        policy_version="synthetic-policy-v1",
        schema_version=PROVIDER_FEEDBACK_SCHEMA_VERSION,
    )
    second = repository.enqueue(service.learner_id, first["submission_id"], **arguments)
    replay = repository.enqueue(service.learner_id, first["submission_id"], **arguments)
    assert second["attempt_id"] == replay["attempt_id"] != first["attempt_id"]
    assert run_fake_batch(repository)["succeeded"] == 1
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 9


def test_failed_completion_transaction_rolls_back_feedback_and_commit_before_release(setup):
    repository, _, service, allowances, limits = enqueue(setup)
    original = repository._commit_reservation

    def fail_after_accounting(connection, reservation, cost, request_id):
        original(connection, reservation, cost, request_id)
        raise RuntimeError("Synthetic failure after accounting update")

    repository._commit_reservation = fail_after_accounting
    result = run_fake_batch(repository)
    assert result["failed"] == 1
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 10
    with psycopg.connect(setup) as connection:
        assert (
            connection.execute("select count(*) from english_essay_provider_feedback").fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from english_essay_feedback_usage_events where event_type='committed'"
            ).fetchone()[0]
            == 0
        )
        assert (
            connection.execute(
                "select count(*) from english_essay_feedback_usage_events where event_type='released'"
            ).fetchone()[0]
            == 1
        )


def test_preview_request_recovery_retry_and_replay_through_learner_api(setup):
    from test_admin_analytics import request
    from test_essay_job_preview import preview_app

    service, submission, _ = reviewed_submission(setup)
    app = preview_app(setup, service.learner_id)
    path = f"/api/v1/test/essay-jobs/{submission.submission_id}"

    def send(body):
        result = request(app, "POST", path, "learner", json=body)
        assert result.status_code == 200, result.text
        return result.json()

    def read():
        result = request(app, "GET", path, "learner")
        assert result.status_code == 200, result.text
        assert result.headers["cache-control"] == "private, no-store"
        return result.json()

    assert read() == {"job_id": None, "status": "ready"}
    for method in ("GET", "POST"):
        assert request(app, method, path, "outsider", json={}).status_code == 404
    with ThreadPoolExecutor(max_workers=2) as pool:
        initial, repeated = list(pool.map(send, [{}, {}]))
    assert read() == initial == repeated
    assert initial["status"] == "queued"
    assert (
        request(app, "POST", path, "learner", json={"retry_of": initial["job_id"]}).status_code
        == 409
    )
    worker = PostgresEnglishEssayProviderFeedbackRepository(setup)
    claimed = worker.claim_next(
        provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL, worker_id="interrupted"
    )
    assert read() == {"job_id": initial["job_id"], "status": "processing"}
    with psycopg.connect(setup) as connection:
        connection.execute(
            "update english_essay_provider_feedback_attempts set lease_expires_at=clock_timestamp()-interval '1 second' where id=%s",
            (claimed["attempt_id"],),
        )
    swept = run_fake_batch(worker)
    assert (swept["recovered"], swept["claimed"]) == (1, 0)
    assert read() == send({}) == {"job_id": initial["job_id"], "status": "permanent_failed"}
    with ThreadPoolExecutor(max_workers=2) as pool:
        retry, replay = list(pool.map(send, [{"retry_of": initial["job_id"]}] * 2))
    assert retry == replay and retry["job_id"] != initial["job_id"]
    assert run_fake_batch(worker)["succeeded"] == 1
    assert (
        read()
        == send({"retry_of": initial["job_id"]})
        == send({})
        == {"job_id": retry["job_id"], "status": "succeeded"}
    )
    assert service.feedback_report(submission.submission_id).feedback is None
    with psycopg.connect(setup) as connection:
        assert dict(
            connection.execute(
                "select event_type, count(*) from english_essay_feedback_usage_events group by event_type"
            ).fetchall()
        ) == {"reserved": 2, "released": 1, "committed": 1}


def test_preview_rolls_back_interrupted_enqueue_and_checks_self_review(setup, monkeypatch):
    from learning_api.english_essay_repository import EnglishEssayError
    from learning_api.essay_job_preview import EssayJobPreview

    preview = EssayJobPreview(setup)
    service, submission, _ = reviewed_submission(setup, reviewed=False)
    args = (service.learner_id, submission.submission_id)
    assert preview.status(*args)["status"] == "self_review_required"
    with pytest.raises(EnglishEssayError, match="self-review"):
        preview.request(*args, None)
    service, submission, _ = reviewed_submission(setup)
    args = (service.learner_id, submission.submission_id)

    def fail_enqueue(*args, **kwargs):
        raise RuntimeError("simulated process interruption")

    with monkeypatch.context() as patch:
        patch.setattr(preview.attempts, "enqueue", fail_enqueue)
        with pytest.raises(RuntimeError, match="interruption"):
            preview.request(*args, None)
    with psycopg.connect(setup) as connection:
        for table in (
            "english_essay_feedback_reservations",
            "english_essay_feedback_usage_events",
            "english_essay_feedback_reservation_idempotency_keys",
            "english_essay_provider_feedback_attempts",
        ):
            assert connection.execute(
                sql.SQL("select count(*) from {}").format(sql.Identifier(table))
            ).fetchone() == (0,)
    assert preview.request(*args, None)["status"] == "queued"
