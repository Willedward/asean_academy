"""Opt-in Stage 4 integration test; TEST_DATABASE_URL must be disposable."""

from __future__ import annotations

import asyncio
import json
import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from question_bank.english_validation import validate_english_foundation
from question_bank.practice import solution_for
from question_bank.validation import validate_bank

from learning_api.admin_contracts import CreateInvitationRequest
from learning_api.admin_repository import PostgresBetaOperationsRepository
from learning_api.config import Settings
from learning_api.english_contracts import EnglishEssaySelfReviewCriterionRequest
from learning_api.english_diagnostic_repository import PostgresEnglishDiagnosticRepository
from learning_api.english_essay_allowance import (
    EssayFeedbackLimits,
    EssayFeedbackQuote,
    PostgresEssayFeedbackAllowanceRepository,
)
from learning_api.english_essay_marking import process_essay_marking_job
from learning_api.english_essay_provider_feedback import (
    PROVIDER_FEEDBACK_DISCLAIMER,
    PROVIDER_FEEDBACK_SCHEMA_VERSION,
    ProviderFeedbackResult,
    process_provider_feedback_attempt,
)
from learning_api.english_essay_provider_repository import (
    PostgresEnglishEssayProviderFeedbackRepository,
)
from learning_api.english_essay_repository import (
    EnglishEssayError,
    PostgresEnglishEssayRepository,
)
from learning_api.english_essay_service import EnglishEssayService
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.identity_repository import invitation_digest
from learning_api.main import create_app
from learning_api.postgres_practice import PostgresPracticeEngine
from learning_api.progress_repository import PostgresProgressRepository

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
BANK_ROOT = REPOSITORY_ROOT / "backend_resources/question_bank/g3_math/secondary_1/n1/v1"


def _database_url() -> str:
    value = os.environ.get("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Set TEST_DATABASE_URL to a migrated, imported disposable database")
    return value


def _seed_learner(connection, learner_id: str, email: str, code: str) -> None:
    connection.execute(
        "insert into auth.users (id, email) values (%s, %s)",
        (learner_id, email),
    )
    version = connection.execute(
        """
        select versions.id
        from course_versions versions
        join courses on courses.id = versions.course_id
        where courses.course_key = 'g3-sec1-math' and versions.is_current
        """
    ).fetchone()
    assert version is not None, "Import the N1 course before running PostgreSQL tests"
    connection.execute(
        """
        insert into beta_invitations (
            token_sha256, email, course_version_id, expires_at, participant
        ) values (%s, %s, %s, %s, 'adult')
        """,
        (
            invitation_digest(code),
            email,
            version[0],
            datetime.now(UTC) + timedelta(hours=1),
        ),
    )


def _request(app, method: str, path: str, token: str, **kwargs):
    async def send():
        headers = dict(kwargs.pop("headers", {}))
        headers["Authorization"] = f"Bearer {token}"
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


def _english_answers(question_key: str) -> dict:
    source = json.loads(
        (
            REPOSITORY_ROOT / "backend_resources/english/v1/questions" / f"{question_key}.json"
        ).read_text()
    )
    answers = {}
    for part in source["parts"]:
        response = part["response"]
        if response["type"] == "single_choice":
            answer = response["correct_key"]
        elif response["type"] == "multiple_response":
            answer = response["correct_keys"]
        else:
            answer = response["canonical_answer"]
        answers[str(part["position"])] = answer
    return answers


@pytest.mark.postgres
def test_postgres_english_essay_contracts_pin_exact_immutable_revisions():
    with psycopg.connect(_database_url()) as connection:
        row = connection.execute(
            """
            select
                prompts.stable_key,
                prompt_versions.revision,
                prompt_versions.prompt_family,
                prompt_versions.time_limit_minutes,
                prompt_versions.time_limit_evidence,
                prompt_versions.word_count_guidance,
                prompt_versions.word_count_status,
                rubrics.stable_key,
                rubric_versions.revision,
                rubric_versions.official_score_claim,
                jsonb_array_length(rubric_versions.criteria)
            from english_essay_prompt_versions prompt_versions
            join english_essay_prompts prompts on prompts.id = prompt_versions.prompt_id
            join english_essay_rubric_versions rubric_versions
              on rubric_versions.id = prompt_versions.rubric_version_id
            join english_essay_rubrics rubrics on rubrics.id = rubric_versions.rubric_id
            where prompt_versions.is_current and rubric_versions.is_current
              and prompts.stable_key = 'english-essay-prompt-school-learning-transfer-v1'
            """
        ).fetchone()

        assert row == (
            "english-essay-prompt-school-learning-transfer-v1",
            2,
            "reflective_personal_expository",
            30,
            "candidate_reported",
            300,
            "guidance",
            "english-essay-rubric-instructional-v1",
            2,
            False,
            4,
        )

        with pytest.raises(
            psycopg.errors.RaiseException,
            match="create a new revision",
        ):
            with connection.transaction():
                connection.execute(
                    """
                    update english_essay_prompt_versions
                    set prompt_text = 'Mutated in place'
                    where is_current
                    """
                )


@pytest.mark.postgres
def test_postgres_english_essay_draft_is_owned_revision_pinned_and_conflict_safe():
    database_url = _database_url()
    learner_id = str(uuid4())
    other_learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s), (%s, %s)",
            (
                learner_id,
                f"{learner_id}@example.test",
                other_learner_id,
                f"{other_learner_id}@example.test",
            ),
        )
    prompt = {
        "stable_key": "english-essay-prompt-school-learning-transfer-v1",
        "revision": 2,
    }
    repository = PostgresEnglishEssayRepository(database_url)

    created = repository.create_or_resume(
        learner_id, prompt=prompt, idempotency_key="essay-draft-postgres"
    )
    repeated = repository.create_or_resume(
        learner_id, prompt=prompt, idempotency_key="essay-draft-postgres"
    )
    assert repeated["draft_id"] == created["draft_id"]
    assert created["edit_revision"] == 1

    saved = repository.update(
        learner_id,
        str(created["draft_id"]),
        body="A private learner draft.",
        word_count=4,
        expected_edit_revision=1,
    )
    assert saved["edit_revision"] == 2
    assert repository.get(learner_id, str(created["draft_id"]))["body"] == (
        "A private learner draft."
    )

    with pytest.raises(EnglishEssayError, match="another tab") as conflict:
        repository.update(
            learner_id,
            str(created["draft_id"]),
            body="Stale overwrite",
            word_count=2,
            expected_edit_revision=1,
        )
    assert conflict.value.status == 409

    with pytest.raises(EnglishEssayError, match="not found"):
        repository.get(other_learner_id, str(created["draft_id"]))

    with psycopg.connect(database_url) as connection:
        with pytest.raises(
            psycopg.errors.RaiseException,
            match="ownership and prompt revision are immutable",
        ):
            with connection.transaction():
                connection.execute(
                    "update english_essay_drafts set student_id = %s where id = %s",
                    (other_learner_id, created["draft_id"]),
                )


@pytest.mark.postgres
def test_postgres_english_essay_submissions_are_exact_owned_immutable_revisions():
    database_url = _database_url()
    learner_id = str(uuid4())
    other_learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s), (%s, %s)",
            (
                learner_id,
                f"{learner_id}@example.test",
                other_learner_id,
                f"{other_learner_id}@example.test",
            ),
        )
    repository = PostgresEnglishEssayRepository(database_url)
    service = EnglishEssayService(
        REPOSITORY_ROOT, repository, learner_id, allow_drafts=True
    )
    prompt = service.current_prompt()
    draft = service.create_or_resume(
        prompt_key=prompt.stable_key,
        prompt_revision=prompt.revision,
        idempotency_key="postgres-submission-draft",
    )
    first_body = "I learned to plan carefully.\n\nI apply that process beyond school."
    saved = service.update(
        draft.draft_id, body=first_body, expected_edit_revision=1
    )
    checks = service.pre_submit(
        draft.draft_id, expected_edit_revision=saved.edit_revision
    )
    assert checks.can_submit is True
    assert checks.rubric_key == "english-essay-rubric-instructional-v1"
    first = service.submit(
        draft.draft_id,
        expected_edit_revision=saved.edit_revision,
        idempotency_key="postgres-submission-one",
    )
    repeated = service.submit(
        draft.draft_id,
        expected_edit_revision=saved.edit_revision,
        idempotency_key="postgres-submission-one",
    )
    assert repeated.submission_id == first.submission_id
    assert first.submission_revision == 1
    assert first.body == first_body
    assert first.ai_feedback_available is False

    workspace = service.self_review_workspace(first.submission_id)
    reflections = [
        EnglishEssaySelfReviewCriterionRequest(
            criterion_key=criterion.criterion_key,
            selected_band_level=3,
            evidence_note=f"Evidence noted for {criterion.title}.",
            improvement_action=f"Strengthen {criterion.title.lower()}.",
        )
        for criterion in workspace.criteria
    ]
    self_review = service.create_self_review(
        first.submission_id,
        criterion_reflections=reflections,
        overall_reflection="I will develop a more specific example next time.",
        idempotency_key="postgres-self-review-one",
    )
    repeated_review = service.create_self_review(
        first.submission_id,
        criterion_reflections=reflections,
        overall_reflection="I will develop a more specific example next time.",
        idempotency_key="postgres-self-review-one",
    )
    assert repeated_review.self_review_id == self_review.self_review_id
    assert self_review.official_score_available is False
    assert self_review.ai_feedback_available is False
    assert len(self_review.criterion_reflections) == 4

    allowance_repository = PostgresEssayFeedbackAllowanceRepository(database_url)
    allowance_limits = EssayFeedbackLimits(
        enabled=True,
        monthly_feedback=2,
        monthly_cost_micros_sgd=2_000,
        academy_monthly_cost_micros_sgd=4_000,
        max_feedback_cost_micros_sgd=1_000,
    )
    allowance_before_fixture = allowance_repository.allowance(
        learner_id, allowance_limits
    )
    assert allowance_before_fixture.monthly_feedback_remaining == 2

    queued_marking = service.enqueue_marking_job(
        first.submission_id,
        idempotency_key="postgres-fixture-marking-one",
    )
    assert queued_marking.job.status == "queued"
    repeated_marking = service.enqueue_marking_job(
        first.submission_id,
        idempotency_key="postgres-fixture-marking-one",
    )
    assert repeated_marking.job.job_id == queued_marking.job.job_id
    assert process_essay_marking_job(
        repository,
        queued_marking.job.job_id,
        worker_id="postgres-test-worker",
    )
    marking = service.marking_workspace(first.submission_id)
    assert marking.job.status == "succeeded"
    assert marking.feedback.fixture_version == "english-essay-fixture-v1"
    assert marking.feedback.ai_feedback_available is False
    assert marking.feedback.official_score_available is False
    assert len(marking.feedback.criterion_feedback) == 4
    assert (
        allowance_repository.allowance(learner_id, allowance_limits)
        == allowance_before_fixture
    )

    reservation = allowance_repository.reserve(
        learner_id,
        first.submission_id,
        quote=EssayFeedbackQuote(max_cost_micros_sgd=1_000),
        limits=allowance_limits,
        idempotency_key="postgres-live-feedback-one",
        request_id="postgres-reserve-one",
        provider_name="future-provider",
        model_name="future-model",
        policy_version="english-essay-feedback-v1",
    )
    repeated_reservation = allowance_repository.reserve(
        learner_id,
        first.submission_id,
        quote=EssayFeedbackQuote(max_cost_micros_sgd=1_000),
        limits=allowance_limits,
        idempotency_key="postgres-live-feedback-one",
        request_id="postgres-reserve-one-repeat",
        provider_name="future-provider",
        model_name="future-model",
        policy_version="english-essay-feedback-v1",
    )
    assert repeated_reservation.reservation_id == reservation.reservation_id
    provider_repository = PostgresEnglishEssayProviderFeedbackRepository(database_url)
    provider_attempt = provider_repository.enqueue(
        learner_id,
        first.submission_id,
        reservation=reservation,
        rubric_key=workspace.rubric_key,
        rubric_revision=workspace.rubric_revision,
        rubric_criteria=[criterion.model_dump() for criterion in workspace.criteria],
        provider_name="future-provider",
        model_name="future-model",
        policy_version="english-essay-feedback-v1",
        schema_version=PROVIDER_FEEDBACK_SCHEMA_VERSION,
    )
    evidence = "I learned to plan carefully."

    class ValidProvider:
        def generate(self, claimed):
            criterion_feedback = [
                {
                    "criterion_key": criterion["criterion_key"],
                    "criterion_title": criterion["title"],
                    "preparation_level": 3,
                    "evidence_spans": [
                        {"quote": evidence, "start": 0, "end": len(evidence)}
                    ],
                    "what_works": "The response gives a relevant learning example.",
                    "next_step": "Develop the example with one precise consequence.",
                }
                for criterion in claimed["rubric_criteria"]
            ]
            return ProviderFeedbackResult(
                {
                    "schema_version": PROVIDER_FEEDBACK_SCHEMA_VERSION,
                    "rubric_key": claimed["rubric_key"],
                    "rubric_revision": claimed["rubric_revision"],
                    "preparation_estimate": "developing",
                    "criterion_feedback": criterion_feedback,
                    "overall_summary": "The response is relevant and ready for focused development.",
                    "strengths": ["A clear personal example anchors the response."],
                    "priorities": [
                        "Explain why the learning mattered.",
                        "Connect the example to a broader application.",
                    ],
                    "revision_task": "Add two sentences explaining the example's consequence.",
                    "transfer_goal": "Connect each future example to the central insight.",
                    "learner_disclaimer": PROVIDER_FEEDBACK_DISCLAIMER,
                },
                700,
            )

    assert process_provider_feedback_attempt(
        provider_repository,
        provider_attempt["attempt_id"],
        provider=ValidProvider(),
        worker_id="postgres-provider-test-worker",
        request_id="postgres-commit-one",
    )
    committed_allowance = allowance_repository.allowance(learner_id, allowance_limits)
    assert committed_allowance.monthly_feedback_remaining == 1

    report = service.feedback_report(first.submission_id)
    assert report.submission.body == first_body
    assert report.feedback.feedback_source == "validated_ai"
    assert report.feedback.preparation_estimate == "developing"
    assert report.feedback.criterion_feedback[0].evidence_spans[0].quote == evidence
    assert report.usefulness_response is None
    usefulness = service.create_feedback_usefulness(
        first.submission_id,
        feedback_id=report.feedback.feedback_id,
        feedback_source=report.feedback.feedback_source,
        rating="helpful",
        note="The priorities gave me a clear revision order.",
        idempotency_key="postgres-feedback-usefulness-one",
    )
    assert usefulness.rating == "helpful"
    repeated_usefulness = service.create_feedback_usefulness(
        first.submission_id,
        feedback_id=report.feedback.feedback_id,
        feedback_source=report.feedback.feedback_source,
        rating="helpful",
        note="The priorities gave me a clear revision order.",
        idempotency_key="postgres-feedback-usefulness-one",
    )
    assert repeated_usefulness.usefulness_id == usefulness.usefulness_id
    restored_report = service.feedback_report(first.submission_id)
    assert restored_report.usefulness_response.rating == "helpful"
    history = service.submission_history(draft.draft_id)
    assert history.submissions[0].feedback_id == report.feedback.feedback_id
    assert history.submissions[0].usefulness_rating == "helpful"

    with psycopg.connect(database_url) as connection:
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    """
                    update english_essay_feedback_usefulness_responses
                       set rating='not_helpful' where id=%s
                    """,
                    (usefulness.usefulness_id,),
                )

    released_reservation = allowance_repository.reserve(
        learner_id,
        first.submission_id,
        quote=EssayFeedbackQuote(max_cost_micros_sgd=1_000),
        limits=allowance_limits,
        idempotency_key="postgres-live-feedback-two",
        request_id="postgres-reserve-two",
        provider_name="future-provider",
        model_name="future-model",
        policy_version="english-essay-feedback-v1",
    )
    released_allowance = allowance_repository.release(
        released_reservation,
        allowance_limits,
        request_id="postgres-release-two",
        reason="provider_unavailable",
    )
    assert released_allowance.monthly_feedback_remaining == 1

    with psycopg.connect(database_url) as connection:
        events = connection.execute(
            """
            select event_type
              from english_essay_feedback_usage_events
             where student_id=%s
             order by created_at, id
            """,
            (learner_id,),
        ).fetchall()
        assert [row[0] for row in events] == [
            "reserved",
            "committed",
            "reserved",
            "released",
        ]

    with pytest.raises(EnglishEssayError, match="already has"):
        service.create_self_review(
            first.submission_id,
            criterion_reflections=reflections,
            overall_reflection="This must not replace the first review.",
            idempotency_key="postgres-self-review-duplicate",
        )
    with pytest.raises(EnglishEssayError, match="not found"):
        EnglishEssayService(
            REPOSITORY_ROOT, repository, other_learner_id, allow_drafts=True
        ).self_review_workspace(first.submission_id)

    with pytest.raises(EnglishEssayError, match="already submitted"):
        service.submit(
            draft.draft_id,
            expected_edit_revision=saved.edit_revision,
            idempotency_key="postgres-submission-duplicate",
        )
    with pytest.raises(EnglishEssayError, match="not found"):
        EnglishEssayService(
            REPOSITORY_ROOT, repository, other_learner_id, allow_drafts=True
        ).pre_submit(draft.draft_id, expected_edit_revision=saved.edit_revision)

    second_body = first_body + " I also test the result and adjust my plan."
    revised = service.update(
        draft.draft_id,
        body=second_body,
        expected_edit_revision=saved.edit_revision,
    )
    second = service.submit(
        draft.draft_id,
        expected_edit_revision=revised.edit_revision,
        idempotency_key="postgres-submission-two",
    )
    assert second.submission_revision == 2
    assert second.body == second_body

    with psycopg.connect(database_url) as connection:
        rows = connection.execute(
            """
            select submission_revision, body, prompt_version_id, rubric_version_id
              from english_essay_submissions
             where draft_id = %s order by submission_revision
            """,
            (draft.draft_id,),
        ).fetchall()
        assert [(row[0], row[1]) for row in rows] == [
            (1, first_body),
            (2, second_body),
        ]
        assert rows[0][2] == rows[1][2]
        assert rows[0][3] == rows[1][3]
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    "update english_essay_submissions set body = 'changed' where id = %s",
                    (first.submission_id,),
                )
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    "delete from english_essay_submissions where id = %s",
                    (first.submission_id,),
                )
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    """
                    update english_essay_self_reviews
                       set overall_reflection = 'changed'
                     where id = %s
                    """,
                    (self_review.self_review_id,),
                )
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    "delete from english_essay_self_reviews where id = %s",
                    (self_review.self_review_id,),
                )
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            with connection.transaction():
                connection.execute(
                    """
                    update english_essay_marking_feedback
                       set overall_summary = 'changed'
                     where id = %s
                    """,
                    (marking.feedback.feedback_id,),
                )


@pytest.mark.postgres
def test_postgres_english_baseline_is_protected_idempotent_and_immutable():
    database_url = _database_url()
    learner_id = str(uuid4())
    email = f"{learner_id}@example.test"
    invitation_code = secrets.token_urlsafe(32)
    with psycopg.connect(database_url) as connection:
        _seed_learner(connection, learner_id, email, invitation_code)

    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
            rate_limits_enabled=False,
        ),
        token_verifier=StaticTokenVerifier(
            {"english-diagnostic-learner": AuthenticatedLearner(learner_id, "authenticated", email)}
        ),
    )
    accepted = _request(
        app,
        "POST",
        "/api/v1/onboarding/accept-invitation",
        "english-diagnostic-learner",
        json={"invitation_code": invitation_code, "display_name": "English diagnostic learner"},
    )
    assert accepted.status_code == 200, accepted.text

    created = _request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        "english-diagnostic-learner",
        headers={"Idempotency-Key": "postgres-english-baseline"},
        json={"expected_purpose": "baseline"},
    )
    assert created.status_code == 201, created.text
    session_id = created.json()["session_id"]
    replay = _request(
        app,
        "POST",
        "/api/v1/english/diagnostic-sessions",
        "english-diagnostic-learner",
        headers={"Idempotency-Key": "postgres-english-baseline"},
        json={"expected_purpose": "baseline"},
    )
    assert replay.status_code == 201, replay.text
    assert replay.json()["session_id"] == session_id

    expected_questions = [
        "ev-l5-201",
        "eb-l5-201",
        "eo-l5-201",
        "er-l5-201",
        "er-l5-204",
    ]
    for position, expected_key in enumerate(expected_questions, 1):
        current = _request(
            app,
            "GET",
            f"/api/v1/english/diagnostic-sessions/{session_id}/next",
            "english-diagnostic-learner",
        )
        assert current.status_code == 200, current.text
        question = current.json()["question"]
        assert question["stable_key"] == expected_key
        assert "correct_key" not in json.dumps(question)
        answered = _request(
            app,
            "POST",
            "/api/v1/english/diagnostic-attempts",
            "english-diagnostic-learner",
            headers={"Idempotency-Key": f"postgres-english-baseline-{position}"},
            json={
                "session_id": session_id,
                "question_key": question["stable_key"],
                "question_revision": question["revision"],
                "answers": _english_answers(question["stable_key"]),
            },
        )
        assert answered.status_code == 200, answered.text
        if position < len(expected_questions):
            assert answered.json()["session"]["score"] is None
            assert answered.json()["session"]["correct_parts"] == 0

    assert answered.json()["diagnostic_completed"] is True
    assert answered.json()["session"]["score"] == 1
    assert answered.json()["session"]["total_parts"] == 43
    with psycopg.connect(database_url) as connection:
        row = connection.execute(
            """
            select status::text, score, expected_part_count
            from english_diagnostic_sessions where id=%s
            """,
            (session_id,),
        ).fetchone()
        assert row[0] == "completed"
        assert float(row[1]) == 1
        assert row[2] == 43
        with pytest.raises(psycopg.errors.RaiseException):
            connection.execute(
                "update english_diagnostic_attempts set correct_parts=0 where student_id=%s",
                (learner_id,),
            )
        connection.rollback()


@pytest.mark.postgres
def test_postgres_english_e1_checkpoint_persists_and_records_mastery_atomically():
    database_url = _database_url()
    learner_id = str(uuid4())
    email = f"{learner_id}@example.test"
    invitation_code = secrets.token_urlsafe(32)
    with psycopg.connect(database_url) as connection:
        _seed_learner(connection, learner_id, email, invitation_code)

    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
            rate_limits_enabled=False,
        ),
        token_verifier=StaticTokenVerifier(
            {"english-checkpoint-learner": AuthenticatedLearner(learner_id, "authenticated", email)}
        ),
    )
    accepted = _request(
        app,
        "POST",
        "/api/v1/onboarding/accept-invitation",
        "english-checkpoint-learner",
        json={"invitation_code": invitation_code, "display_name": "English learner"},
    )
    assert accepted.status_code == 200, accepted.text
    with psycopg.connect(database_url) as connection:
        connection.execute(
            """
            insert into english_lesson_progress (
                student_id, lesson_key, lesson_revision, state, question_count,
                resolved_count, correct_count, incorrect_count
            ) values
                (%s, 'e1-lesson-01', 1, 'proficient', 1, 1, 1, 0),
                (%s, 'e1-lesson-06', 1, 'proficient', 1, 1, 1, 0)
            """,
            (learner_id, learner_id),
        )

    created = _request(
        app,
        "POST",
        "/api/v1/english/checkpoint-sessions",
        "english-checkpoint-learner",
        headers={"Idempotency-Key": "postgres-english-e1-checkpoint"},
        json={"module_code": "E1"},
    )
    assert created.status_code == 201, created.text
    session_id = created.json()["session_id"]
    assert created.json()["form_key"] == "english-checkpoint-e1-vocabulary-a-v1"
    current = _request(
        app,
        "GET",
        f"/api/v1/english/checkpoint-sessions/{session_id}/next",
        "english-checkpoint-learner",
    )
    assert current.status_code == 200, current.text
    question = current.json()["question"]
    answered = _request(
        app,
        "POST",
        "/api/v1/english/checkpoint-attempts",
        "english-checkpoint-learner",
        headers={"Idempotency-Key": "postgres-english-e1-answer"},
        json={
            "session_id": session_id,
            "question_key": question["stable_key"],
            "question_revision": question["revision"],
            "answers": {"1": "A", "2": "C", "3": "B", "4": "A", "5": "B"},
        },
    )
    assert answered.status_code == 200, answered.text
    assert answered.json()["session"]["score"] == 0.8
    assert answered.json()["session"]["passed"] is True
    with psycopg.connect(database_url) as connection:
        checkpoint = connection.execute(
            """
            select status::text, score, passed, mastery_lesson_keys
            from english_checkpoint_sessions where id=%s
            """,
            (session_id,),
        ).fetchone()
        assert checkpoint[0] == "completed"
        assert float(checkpoint[1]) == 0.8
        assert checkpoint[2] is True
        assert checkpoint[3] == ["e1-lesson-01", "e1-lesson-06"]
        states = connection.execute(
            """
            select lesson_key, state::text from english_lesson_progress
            where student_id=%s and lesson_key=any(%s)
            order by lesson_key
            """,
            (learner_id, ["e1-lesson-01", "e1-lesson-06"]),
        ).fetchall()
        assert states == [
            ("e1-lesson-01", "mastered"),
            ("e1-lesson-06", "mastered"),
        ]
        with pytest.raises(psycopg.errors.RaiseException):
            connection.execute(
                "update english_checkpoint_attempts set correct_parts=0 where student_id=%s",
                (learner_id,),
            )
        connection.rollback()


@pytest.mark.postgres
def test_authenticated_postgres_practice_is_idempotent_immutable_and_isolated():
    database_url = _database_url()
    learner_a = str(uuid4())
    learner_b = str(uuid4())
    email_a = f"{learner_a}@example.test"
    email_b = f"{learner_b}@example.test"
    code_a = secrets.token_urlsafe(32)
    code_b = secrets.token_urlsafe(32)
    with psycopg.connect(database_url) as connection:
        _seed_learner(connection, learner_a, email_a, code_a)
        _seed_learner(connection, learner_b, email_b, code_b)

    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
        ),
        token_verifier=StaticTokenVerifier(
            {
                "learner-a": AuthenticatedLearner(learner_a, "authenticated", email_a),
                "learner-b": AuthenticatedLearner(learner_b, "authenticated", email_b),
            }
        ),
    )
    for token, code, name in (
        ("learner-a", code_a, "Learner A"),
        ("learner-b", code_b, "Learner B"),
    ):
        accepted = _request(
            app,
            "POST",
            "/api/v1/onboarding/accept-invitation",
            token,
            json={"invitation_code": code, "display_name": name},
        )
        assert accepted.status_code == 200, accepted.text

    payload = {"lesson_key": "n1-lesson-01", "mode": "guided_practice", "question_count": 1}
    first = _request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        "learner-a",
        headers={"Idempotency-Key": "same-key"},
        json=payload,
    )
    replay = _request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        "learner-a",
        headers={"Idempotency-Key": "same-key"},
        json=payload,
    )
    second_learner = _request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        "learner-b",
        headers={"Idempotency-Key": "same-key"},
        json=payload,
    )
    assert first.status_code == replay.status_code == second_learner.status_code == 201
    assert first.json()["session_id"] == replay.json()["session_id"]
    assert first.json()["session_id"] != second_learner.json()["session_id"]

    hidden = _request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{first.json()['session_id']}",
        "learner-b",
    )
    assert hidden.status_code == 404

    current = _request(
        app,
        "GET",
        f"/api/v1/practice-sessions/{first.json()['session_id']}/next",
        "learner-a",
    ).json()
    question_key = current["question"]["stable_key"]
    questions = {item.stable_key: item for item in validate_bank(BANK_ROOT).questions}
    answers = {
        str(part["position"]): part["canonical_answer"]
        for part in solution_for(questions[question_key])["parts"]
    }
    attempt_payload = {
        "session_id": first.json()["session_id"],
        "question_key": question_key,
        "question_revision": current["question"]["revision"],
        "answers": answers,
    }
    attempt = _request(
        app,
        "POST",
        "/api/v1/attempts",
        "learner-a",
        headers={"Idempotency-Key": "attempt-key"},
        json=attempt_payload,
    )
    attempt_replay = _request(
        app,
        "POST",
        "/api/v1/attempts",
        "learner-a",
        headers={"Idempotency-Key": "attempt-key"},
        json=attempt_payload,
    )
    assert attempt.status_code == 200
    assert attempt.json() == attempt_replay.json()

    # the result screen lists every resolved question, even after a reload (glitch maths #3)
    summary = _request(
        app, "GET", f"/api/v1/practice-sessions/{first.json()['session_id']}", "learner-a"
    ).json()
    assert [row["stable_key"] for row in summary["questions"]] == [question_key]
    row = summary["questions"][0]
    assert row["status"] == "correct"
    assert row["marks_awarded"] == row["marks_available"] > 0
    assert row["incorrect_attempts"] == 0 and row["highest_hint_stage"] == 0
    assert row["title"] and row["outcome_code"] and row["seconds"] >= 0

    with psycopg.connect(database_url) as connection:
        count = connection.execute(
            "select count(*) from attempts where student_id = %s", (learner_a,)
        ).fetchone()[0]
        assert count == 1
    with psycopg.connect(database_url) as connection:
        connection.execute("set local role authenticated")
        connection.execute("select set_config('request.jwt.claim.sub', %s, true)", (learner_b,))
        visible = connection.execute(
            "select count(*) from practice_sessions where id = %s",
            (first.json()["session_id"],),
        ).fetchone()[0]
        assert visible == 0
    with psycopg.connect(database_url) as connection:
        connection.execute("set local role authenticated")
        connection.execute("select set_config('request.jwt.claim.sub', %s, true)", (learner_a,))
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(
                "update learner_lesson_progress set state = 'mastered' where student_id = %s",
                (learner_a,),
            )
    with psycopg.connect(database_url) as connection:
        with pytest.raises(psycopg.errors.RaiseException, match="attempts are immutable"):
            connection.execute(
                "update attempts set marks_awarded = 0 where student_id = %s",
                (learner_a,),
            )


@pytest.mark.postgres
def test_concurrent_session_creation_replays_one_postgres_session():
    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
    questions = validate_bank(BANK_ROOT).questions

    def create(idempotency_key: str):
        engine = PostgresPracticeEngine(database_url, questions, learner_id, allow_drafts=True)
        return engine.create_session(
            question_count=1,
            ordered_question_keys=["n1-l1-01"],
            context={"lesson_key": "n1-lesson-01", "mode": "guided_practice"},
            idempotency_key=idempotency_key,
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        first, second = list(executor.map(create, ["concurrent-create-a", "concurrent-create-b"]))

    assert first["session_id"] == second["session_id"]
    with psycopg.connect(database_url) as connection:
        count = connection.execute(
            "select count(*) from practice_sessions where student_id = %s",
            (learner_id,),
        ).fetchone()[0]
    assert count == 1


@pytest.mark.postgres
def test_beta_operations_are_admin_authorized_audited_and_immutable():
    database_url = _database_url()
    administrator_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (administrator_id, f"{administrator_id}@example.test"),
        )
        connection.execute(
            "insert into profiles (id, email, role, display_name) values (%s, %s, 'content_admin', 'Admin')",
            (administrator_id, f"{administrator_id}@example.test"),
        )

    repository = PostgresBetaOperationsRepository(database_url)
    administrator = AuthenticatedLearner(
        administrator_id,
        "content_admin",
        f"{administrator_id}@example.test",
    )
    assert repository.role_for(administrator_id) == "content_admin"

    created = repository.create_invitation(
        administrator,
        CreateInvitationRequest(participant="adult", email=f"{uuid4()}@example.test"),
        "postgres-admin-create",
    )
    assert created["status"] == "active"
    assert len(created["invitation_code"]) >= 16

    listed = repository.list_invitations(status="active", limit=200, offset=0)
    assert any(item["invitation_id"] == created["invitation_id"] for item in listed["invitations"])
    events = repository.audit_events(limit=200)["events"]
    assert any(
        event["request_id"] == "postgres-admin-create"
        and event["event_type"] == "invitation_created"
        for event in events
    )

    revoked = repository.revoke_invitation(
        administrator,
        created["invitation_id"],
        "postgres-admin-revoke",
    )
    assert revoked["status"] == "revoked"
    revoked_again = repository.revoke_invitation(
        administrator,
        created["invitation_id"],
        "postgres-admin-revoke-again",
    )
    assert revoked_again["revoked_at"] == revoked["revoked_at"]
    assert repository.summary()["invitations_revoked"] >= 1

    with psycopg.connect(database_url) as connection:
        repeated_revoke_events = connection.execute(
            "select count(*) from beta_audit_events where request_id = %s",
            ("postgres-admin-revoke-again",),
        ).fetchone()[0]
        assert repeated_revoke_events == 0
        stored = connection.execute(
            "select token_sha256 from beta_invitations where id = %s",
            (created["invitation_id"],),
        ).fetchone()[0]
        assert stored == invitation_digest(created["invitation_code"])
        assert created["invitation_code"] != stored
        event_id = connection.execute(
            "select id from beta_audit_events where request_id = 'postgres-admin-create'"
        ).fetchone()[0]
        with pytest.raises(psycopg.errors.RaiseException, match="audit events are immutable"):
            connection.execute(
                "update beta_audit_events set metadata = '{}'::jsonb where id = %s",
                (event_id,),
            )


@pytest.mark.postgres
def test_postgres_checkpoint_records_mastery_and_replays_one_active_session(wrong_answers):
    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
        lesson_rows = connection.execute(
            """
            select lessons.id as lesson_id, versions.id as lesson_version_id,
                   lessons.lesson_key
            from course_lessons lessons
            join course_units units on units.id = lessons.unit_id
            join lesson_versions versions on versions.lesson_id = lessons.id
            where versions.is_current and units.unit_key = 'g3-sec1-n1'
            order by lessons.lesson_key
            """
        ).fetchall()
        assert len(lesson_rows) == 7, "Import the complete N1 course before this test"
        for lesson_id, lesson_version_id, _lesson_key in lesson_rows:
            connection.execute(
                """
                insert into learner_lesson_progress (
                    student_id, lesson_id, lesson_version_id, state,
                    question_count, resolved_count, correct_count,
                    eventual_correct_percentage, completed_at
                ) values (%s, %s, %s, 'proficient', 1, 1, 1, 100, now())
                """,
                (learner_id, lesson_id, lesson_version_id),
            )

    questions = validate_bank(BANK_ROOT).questions
    by_key = {question.stable_key: question for question in questions}
    checkpoint_keys = [
        "n1-l1-03",
        "n1-l2-04",
        "n1-l2-01",
        "n1-l3-04",
        "n1-l2-07",
        "n1-l3-06",
        "n1-l3-07",
        "n1-l3-01",
    ]
    context = {
        "unit_key": "g3-sec1-n1",
        "mode": "checkpoint",
        "stages": {key: "checkpoint" for key in checkpoint_keys},
        "selection_reason": "configured_checkpoint_pool",
    }
    engine = PostgresPracticeEngine(database_url, questions, learner_id, allow_drafts=True)
    created = engine.create_session(
        question_count=8,
        ordered_question_keys=checkpoint_keys,
        context=context,
        idempotency_key="postgres-checkpoint-a",
    )
    replay = engine.create_session(
        question_count=8,
        ordered_question_keys=checkpoint_keys,
        context=context,
        idempotency_key="postgres-checkpoint-b",
    )
    assert replay["session_id"] == created["session_id"]

    repository = PostgresProgressRepository(database_url)
    repository.attach_checkpoint_session(
        learner_id,
        "g3-sec1-n1",
        created["session_id"],
        8,
    )
    assert repository.active_session(learner_id) is None
    assert repository.checkpoint_session(learner_id, created["session_id"]) is not None
    for number in range(1, 9):
        current = engine.next_question(created["session_id"])
        question_key = current["question"]["stable_key"]
        if number == 1:
            garbled = {
                "session_id": created["session_id"],
                "stable_key": question_key,
                "revision": current["question"]["revision"],
                "answers": {"1": "not an answer"},
            }
            unreadable = engine.submit_attempt(idempotency_key="postgres-checkpoint-garbled", **garbled)
            assert unreadable["format_error"] is True
            assert unreadable["question_finished"] is False
            assert unreadable["solution_available"] is False
            assert (
                engine.submit_attempt(idempotency_key="postgres-checkpoint-garbled", **garbled)
                == unreadable
            )
            with psycopg.connect(database_url) as connection:
                recorded = connection.execute(
                    """
                    select count(*) from attempts
                    join session_questions assigned on assigned.id = attempts.session_question_id
                    where assigned.practice_session_id = %s
                    """,
                    (created["session_id"],),
                ).fetchone()[0]
            assert recorded == 0
            reopened = engine.next_question(created["session_id"])
            assert reopened["question"]["stable_key"] == question_key
        answers = (
            wrong_answers(question_key)
            if number == 1
            else {
                str(part["position"]): part["canonical_answer"]
                for part in solution_for(by_key[question_key])["parts"]
            }
        )
        result = engine.submit_attempt(
            session_id=created["session_id"],
            stable_key=question_key,
            revision=current["question"]["revision"],
            answers=answers,
            idempotency_key=f"postgres-checkpoint-answer-{number}",
        )
        assert result["question_finished"] is True
        assert result["solution_available"] is False

    completed = engine.next_question(created["session_id"])["session"]
    assert completed["status"] == "completed"
    assert completed["correct_count"] == 7
    assert completed["incorrect_count"] == 1
    recorded = repository.sync_checkpoint(
        learner_id,
        completed,
        lesson_keys=[row[2] for row in lesson_rows],
        passing_percentage=70,
        policy_key="n1-default-v1",
    )
    assert recorded.percentage == 87.5
    assert repository.latest_checkpoint_sessions(learner_id) == {
        "g3-sec1-n1": repository.latest_checkpoint_session(learner_id, "g3-sec1-n1")
    }
    assert all(
        progress.state == "mastered" and progress.checkpoint_passed
        for progress in repository.lesson_progress(learner_id)
    )

    with psycopg.connect(database_url) as connection:
        events = connection.execute(
            """
            select event_type::text from mastery_events
            where student_id = %s and source_practice_session_id = %s
            order by event_type::text
            """,
            (learner_id, created["session_id"]),
        ).fetchall()
        assert events == [("checkpoint_passed",), ("lesson_mastered",)]
        with pytest.raises(psycopg.errors.RaiseException, match="mastery events are immutable"):
            connection.execute(
                """
                update mastery_events set evidence = '{}'::jsonb
                where student_id = %s and source_practice_session_id = %s
                """,
                (learner_id, created["session_id"]),
            )


@pytest.mark.postgres
def test_postgres_progress_reads_all_units_with_constant_connections(monkeypatch):
    database_url = _database_url()
    learner_id = str(uuid4())
    email = f"{learner_id}@example.test"
    code = f"progress-connections-{learner_id}"
    with psycopg.connect(database_url) as connection:
        _seed_learner(connection, learner_id, email, code)
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=REPOSITORY_ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=database_url,
            rate_limits_enabled=False,
        ),
        token_verifier=StaticTokenVerifier(
            {"progress-learner": AuthenticatedLearner(learner_id, "authenticated", email)}
        ),
    )
    accepted = _request(
        app,
        "POST",
        "/api/v1/onboarding/accept-invitation",
        "progress-learner",
        json={"invitation_code": code, "display_name": "Connection learner"},
    )
    assert accepted.status_code == 200, accepted.text

    from learning_api import db

    real_connect = psycopg.connect
    real_pool = db._pool
    connections = []

    def counting_connect(*args, **kwargs):
        connections.append(args)
        return real_connect(*args, **kwargs)

    def counting_pool(*args, **kwargs):
        connections.append(args)  # one pool lookup per checkout
        return real_pool(*args, **kwargs)

    monkeypatch.setattr(psycopg, "connect", counting_connect)
    monkeypatch.setattr(db, "_pool", counting_pool)
    response = _request(app, "GET", "/api/v1/progress", "progress-learner")

    assert response.status_code == 200, response.text
    assert len(response.json()["checkpoints"]) > 1
    # The enrolment check and the five progress reads share the request's one connection,
    # whatever the number of units (db.RequestConnection).
    assert len(connections) == 1


@pytest.mark.postgres
def test_postgres_lesson_section_completion_is_revision_pinned_and_owner_isolated():
    database_url = _database_url()
    learner_id = str(uuid4())
    other_learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s), (%s, %s)",
            (
                learner_id,
                f"{learner_id}@example.test",
                other_learner_id,
                f"{other_learner_id}@example.test",
            ),
        )

    with psycopg.connect(database_url) as connection:
        connection.execute(
            """
            insert into course_enrolments(student_id, course_id, course_version_id)
            select %s, course_id, id from course_versions where is_current
        """,
            (learner_id,),
        )
    repository = PostgresProgressRepository(database_url)
    repository.start_lesson(learner_id, "n1-lesson-01", 3)
    repository.set_section_completion(
        learner_id,
        "n1-lesson-01",
        3,
        "n1-01-key-ideas",
        True,
    )

    assert repository.completed_section_keys(learner_id, "n1-lesson-01", 3) == ["n1-01-key-ideas"]
    assert repository.completed_section_keys(learner_id, "n1-lesson-01", 2) == []
    assert repository.completed_section_keys(other_learner_id, "n1-lesson-01", 3) == []

    with psycopg.connect(database_url) as connection:
        connection.execute("set local role authenticated")
        connection.execute(
            "select set_config('request.jwt.claim.sub', %s, true)",
            (other_learner_id,),
        )
        visible = connection.execute(
            "select count(*) from learner_lesson_section_progress where student_id = %s",
            (learner_id,),
        ).fetchone()[0]
        assert visible == 0

    repository.set_section_completion(
        learner_id,
        "n1-lesson-01",
        3,
        "n1-01-key-ideas",
        False,
    )
    assert repository.completed_section_keys(learner_id, "n1-lesson-01", 3) == []


@pytest.mark.postgres
def test_postgres_sync_session_returns_the_stored_lesson_progress():
    # sync_session builds its record from the UPDATE ... RETURNING row (no second read).
    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
        connection.execute(
            """
            insert into course_enrolments(student_id, course_id, course_version_id)
            select %s, course_id, id from course_versions where is_current
            """,
            (learner_id,),
        )
    questions = validate_bank(BANK_ROOT).questions
    engine = PostgresPracticeEngine(database_url, questions, learner_id, allow_drafts=True)
    created = engine.create_session(
        question_count=1,
        ordered_question_keys=["n1-l1-02"],
        context={"lesson_key": "n1-lesson-01", "mode": "guided_practice"},
        idempotency_key="postgres-sync-returning",
    )
    repository = PostgresProgressRepository(database_url)
    repository.attach_session(
        learner_id, "n1-lesson-01", 3, created["session_id"], created["question_count"]
    )
    summary = {
        "session_id": created["session_id"],
        "question_count": 1,
        "resolved_count": 1,
        "correct_count": 1,
        "gave_up_count": 0,
        "status": "completed",
    }
    returned = repository.sync_session(learner_id, summary, minimum_percentage=80)
    (stored,) = [
        record
        for record in repository.lesson_progress(learner_id)
        if record.lesson_key == "n1-lesson-01"
    ]
    assert returned == stored
    assert returned.state == "proficient"
    assert returned.last_session_id == created["session_id"]
    assert returned.eventual_correct_percentage == 100


@pytest.mark.postgres
def test_postgres_repeated_format_errors_end_a_checkpoint_question():
    from question_bank.practice import MAX_UNCOUNTED_FORMAT_ERRORS

    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
    questions = validate_bank(BANK_ROOT).questions
    key = "n1-l1-02"
    engine = PostgresPracticeEngine(database_url, questions, learner_id, allow_drafts=True)
    session_id = engine.create_session(
        question_count=1,
        ordered_question_keys=[key],
        context={"mode": "checkpoint", "unit_key": "n1"},
        idempotency_key="postgres-format-limit",
    )["session_id"]
    revision = engine.next_question(session_id)["question"]["revision"]
    request = {
        "session_id": session_id,
        "stable_key": key,
        "revision": revision,
        "answers": {"1": "not an answer"},
    }

    for number in range(MAX_UNCOUNTED_FORMAT_ERRORS):
        result = engine.submit_attempt(idempotency_key=f"postgres-limit-{number}", **request)
        assert result["format_error"] is True
    with psycopg.connect(database_url) as connection:
        assert connection.execute(
            """
            select status::text, uncounted_format_errors from session_questions
            where practice_session_id = %s
            """,
            (session_id,),
        ).fetchone() == ("pending", MAX_UNCOUNTED_FORMAT_ERRORS)

    counted = engine.submit_attempt(idempotency_key="postgres-limit-counted", **request)
    assert counted["format_error"] is False
    assert counted["attempt_number"] == 1
    assert counted["question_finished"] is True
    with psycopg.connect(database_url) as connection:
        assert connection.execute(
            """
            select status::text, uncounted_format_errors from session_questions
            where practice_session_id = %s
            """,
            (session_id,),
        ).fetchone() == ("incorrect", 0)


@pytest.mark.postgres
def test_postgres_format_errors_are_not_attempts(monkeypatch, wrong_answers):
    from question_bank.practice import PracticeError

    from learning_api import postgres_practice

    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
    questions = validate_bank(BANK_ROOT).questions
    by_key = {question.stable_key: question for question in questions}
    key = "n1-l1-02"
    engine = PostgresPracticeEngine(database_url, questions, learner_id, allow_drafts=True)
    session_id = engine.create_session(
        question_count=1,
        ordered_question_keys=[key],
        context={"lesson_key": "n1-lesson-01", "mode": "guided_practice"},
        idempotency_key="postgres-format-errors",
    )["session_id"]
    revision = engine.next_question(session_id)["question"]["revision"]

    def recorded():
        with psycopg.connect(database_url) as connection:
            attempts = connection.execute(
                "select count(*) from attempts where student_id = %s", (learner_id,)
            ).fetchone()[0]
            assignment = connection.execute(
                """
                select status::text, incorrect_attempts from session_questions
                where practice_session_id = %s
                """,
                (session_id,),
            ).fetchone()
            progress = connection.execute(
                """
                select attempts_total, incorrect_total from question_progress
                where student_id = %s
                """,
                (learner_id,),
            ).fetchone()
        return attempts, tuple(assignment), progress and tuple(progress)

    request = {"session_id": session_id, "stable_key": key, "revision": revision}
    garbled = engine.submit_attempt(
        answers={"1": "not an answer"}, idempotency_key="postgres-garbled", **request
    )
    assert garbled["format_error"] is True
    assert garbled["attempt_number"] == 0
    assert garbled["question_finished"] is False
    assert garbled["solution_available"] is False
    assert garbled["parts"][0]["error"]
    replay = engine.submit_attempt(
        answers={"1": "not an answer"}, idempotency_key="postgres-garbled", **request
    )
    assert replay == garbled
    engine.submit_attempt(answers={"1": ""}, idempotency_key="postgres-empty", **request)

    message = "This question's answer cannot be checked automatically. Please report it."
    monkeypatch.setattr(
        postgres_practice,
        "check_answer",
        lambda response, answer: {"correct": False, "error": message},
    )
    canonical = {
        str(part["position"]): part["canonical_answer"]
        for part in solution_for(by_key[key])["parts"]
    }
    unconfigured = engine.submit_attempt(
        answers=canonical, idempotency_key="postgres-unconfigured", **request
    )
    assert unconfigured["format_error"] is True
    assert unconfigured["parts"][0]["error"] == message
    monkeypatch.undo()

    assert recorded() == (0, ("pending", 0), None)
    with pytest.raises(PracticeError, match="two incorrect"):
        engine.give_up(session_id, key)

    for number in (1, 2):
        counted = engine.submit_attempt(
            answers=wrong_answers(key), idempotency_key=f"postgres-counted-{number}", **request
        )
        assert counted["format_error"] is False
        assert counted["attempt_number"] == number
    assert counted["solution_available"] is True
    assert recorded() == (2, ("pending", 2), (2, 2))


@pytest.mark.postgres
def test_postgres_english_full_mock_sessions_are_separate_per_form():
    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
    report = validate_english_foundation(
        Path(__file__).resolve().parents[3] / "backend_resources/english/v1"
    )
    repository = PostgresEnglishDiagnosticRepository(database_url)
    sessions = {}
    for purpose, form_key in (
        ("mock_a", "english-mock-sec3-a-v1"),
        ("mock_b", "english-mock-sec3-b-v1"),
    ):
        form = next(item for item in report.forms if item.form_key == form_key)
        questions = {item.stable_key: item for item in report.questions}
        sessions[purpose] = repository.create_session(
            learner_id,
            exam_profile_key=form.profile_key,
            purpose=purpose,
            form_key=form.form_key,
            form_revision=form.revision,
            title=form.title,
            questions=[
                (key, questions[key].revision, questions[key].question_type)
                for key in form.question_keys
            ],
            expected_part_count=form.expected_scored_part_count,
            idempotency_key=f"mock-{purpose}",
            development_drafts=True,
        )
    assert sessions["mock_a"]["session_id"] != sessions["mock_b"]["session_id"]
    assert repository.latest(learner_id, "mock_a")["form_key"] == "english-mock-sec3-a-v1"
    assert repository.latest(learner_id, "baseline") is None
    assert repository.next_assignment(learner_id, sessions["mock_b"]["session_id"])[
        "question_key"
    ] == "ev-l5-102"
    sid = sessions["mock_a"]["session_id"]
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "update english_diagnostic_sessions set started_at=now()-interval '101 minutes' where id=%s",
            (sid,),
        )
    assert repository.next_assignment(learner_id, sid) is None
    expired = repository.latest(learner_id, "mock_a")
    assert expired["status"] == "completed"
    assert expired["completed_at"] == expired["deadline_at"]
    assert expired["score"] == 0 and expired["total_parts"] == 60
    assert sum(row["total_parts"] for row in expired["task_scores"]) == 60
    assert repository.session(learner_id, sid)["status"] == "completed"
    assert repository.latest(learner_id, "mock_b")["status"] == "active"
    data = dict(topic="narrative", text="The day began", version=0, submit=False)
    repository.save_composition(learner_id, sid, data)
    assert repository.session(learner_id, sid)["composition_response"]["text"] == data["text"]
    result = repository.save_composition(learner_id, sid, dict(data, version=1, submit=True))
    assert result["composition_response"]["submitted_at"]


@pytest.mark.postgres
def test_postgres_english_mocks_c_and_d_keep_their_own_sessions_and_compositions():
    database_url = _database_url()
    learner_id = str(uuid4())
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "insert into auth.users (id, email) values (%s, %s)",
            (learner_id, f"{learner_id}@example.test"),
        )
    report = validate_english_foundation(
        Path(__file__).resolve().parents[3] / "backend_resources/english/v1"
    )
    # The C and D questions may not have landed yet; mock A's questions stand in so the
    # enum values and the widened composition check are exercised either way.
    form = next(item for item in report.forms if item.form_key == "english-mock-sec3-a-v1")
    questions = {item.stable_key: item for item in report.questions}
    repository = PostgresEnglishDiagnosticRepository(database_url)
    for purpose in ("mock_c", "mock_d"):
        session = repository.create_session(
            learner_id,
            exam_profile_key=form.profile_key,
            purpose=purpose,
            form_key=f"english-mock-sec3-{purpose[-1]}-v1",
            form_revision=1,
            title=f"English full mock {purpose[-1].upper()}",
            questions=[
                (key, questions[key].revision, questions[key].question_type)
                for key in form.question_keys
            ],
            expected_part_count=form.expected_scored_part_count,
            idempotency_key=f"mock-{purpose}",
            development_drafts=True,
        )
        sid = session["session_id"]
        with psycopg.connect(database_url) as connection:
            connection.execute(
                "update english_diagnostic_sessions set started_at=now()-interval '101 minutes' where id=%s",
                (sid,),
            )
        assert repository.next_assignment(learner_id, sid) is None
        assert repository.latest(learner_id, purpose)["status"] == "completed"
        data = dict(topic="discursive", text="I agree", version=0, submit=True)
        result = repository.save_composition(learner_id, sid, data)
        assert result["composition_response"]["submitted_at"]
