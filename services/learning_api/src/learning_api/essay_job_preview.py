"""Atomic, learner-owned simulated essay requests in a disposable test database."""

from uuid import uuid4

import psycopg
from psycopg.rows import dict_row

from .english_essay_allowance import (
    EssayFeedbackLimits,
    EssayFeedbackQuote,
    PostgresEssayFeedbackAllowanceRepository,
)
from .english_essay_fake_worker import FAKE_MODEL, FAKE_PROVIDER
from .english_essay_provider_feedback import PROVIDER_FEEDBACK_SCHEMA_VERSION
from .english_essay_provider_repository import PostgresEnglishEssayProviderFeedbackRepository
from .english_essay_repository import EnglishEssayError

POLICY = "synthetic-essay-job-v1"
LIMITS = EssayFeedbackLimits(
    enabled=True,
    monthly_feedback=10,
    monthly_cost_micros_sgd=10,
    academy_monthly_cost_micros_sgd=100000,
    max_feedback_cost_micros_sgd=1,
)


class EssayJobPreview:
    def __init__(self, url: str):
        self.url = url
        self.allowances = PostgresEssayFeedbackAllowanceRepository(url)
        self.attempts = PostgresEnglishEssayProviderFeedbackRepository(url)

    @staticmethod
    def _source(connection, learner, submission, *, lock=False):
        query = """
            select rubrics.stable_key as rubric_key, versions.revision,
                   exists(select 1 from english_essay_self_reviews r
                           where r.submission_id=s.id and r.student_id=s.student_id) as reviewed
              from english_essay_submissions s
              join english_essay_rubric_versions versions on versions.id=s.rubric_version_id
              join english_essay_rubrics rubrics on rubrics.id=versions.rubric_id
             where s.id=%s and s.student_id=%s
        """
        if lock:
            query += " for no key update of s"
        row = connection.execute(query, (submission, learner)).fetchone()
        if not row:
            raise EnglishEssayError(
                "essay_submission_not_found", "Essay submission not found.", 404
            )
        return row

    @staticmethod
    def _latest(connection, learner, submission):
        return connection.execute(
            """
            select id::text as job_id, status from english_essay_provider_feedback_attempts
             where student_id=%s and submission_id=%s and provider_name=%s and model_name=%s
               and policy_version=%s order by created_at desc,id desc limit 1
        """,
            (learner, submission, FAKE_PROVIDER, FAKE_MODEL, POLICY),
        ).fetchone()

    def status(self, learner, submission):
        with psycopg.connect(self.url, row_factory=dict_row) as connection:
            source = self._source(connection, learner, submission)
            return self._latest(connection, learner, submission) or {
                "job_id": None,
                "status": "ready" if source["reviewed"] else "self_review_required",
            }

    def request(self, learner, submission, retry_of):
        with psycopg.connect(self.url, row_factory=dict_row) as connection:
            # Serialise starts/retries for the immutable submission across tabs and processes.
            source = self._source(connection, learner, submission, lock=True)
            if not source["reviewed"]:
                raise EnglishEssayError(
                    "essay_self_review_required", "Complete the self-review first.", 409
                )
            latest = self._latest(connection, learner, submission)
            if retry_of is not None:
                failed = connection.execute(
                    """
                    select 1 from english_essay_provider_feedback_attempts
                     where id=%s and student_id=%s and submission_id=%s and policy_version=%s
                       and provider_name=%s and model_name=%s and status='permanent_failed'
                """,
                    (retry_of, learner, submission, POLICY, FAKE_PROVIDER, FAKE_MODEL),
                ).fetchone()
                if not failed:
                    raise EnglishEssayError(
                        "invalid_retry", "Choose a failed simulation for this essay.", 409
                    )
            if latest and latest["job_id"] != retry_of:
                return latest
            if connection.execute(
                """
                select 1 from english_essay_provider_feedback_attempts
                 where submission_id=%s and status in ('queued','processing','succeeded')
            """,
                (submission,),
            ).fetchone():
                raise EnglishEssayError(
                    "essay_feedback_exists",
                    "Feedback was already requested for this submission.",
                    409,
                )
            reservation = self.allowances.reserve(
                learner,
                submission,
                quote=EssayFeedbackQuote(1),
                limits=LIMITS,
                idempotency_key=f"essay-test:{submission}:{retry_of or 'initial'}",
                request_id=f"essay-test:{uuid4().hex}",
                provider_name=FAKE_PROVIDER,
                model_name=FAKE_MODEL,
                policy_version=POLICY,
                connection=connection,
            )
            attempt = self.attempts.enqueue(
                learner,
                submission,
                reservation=reservation,
                rubric_key=source["rubric_key"],
                rubric_revision=source["revision"],
                rubric_criteria=[],
                provider_name=FAKE_PROVIDER,
                model_name=FAKE_MODEL,
                policy_version=POLICY,
                schema_version=PROVIDER_FEEDBACK_SCHEMA_VERSION,
                connection=connection,
            )
            return {"job_id": attempt["attempt_id"], "status": attempt["status"]}
