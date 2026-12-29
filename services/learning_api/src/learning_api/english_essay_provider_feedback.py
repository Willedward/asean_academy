"""Fail-closed validation for future provider-generated essay feedback.

This module deliberately contains no network client.  It defines the only shape a
future provider adapter may return and verifies that its evidence points back to
the immutable learner submission before any allowance can be committed.
"""

from __future__ import annotations

import re
import socket
from dataclasses import dataclass
from typing import Any, Literal, Protocol

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from .ai_call_receipts import CallDispatchDenied, CallEvidence, CallRecorder
from .english_essay_repository import EnglishEssayError

PROVIDER_FEEDBACK_SCHEMA_VERSION = "english-essay-provider-feedback-v1"
PROVIDER_FEEDBACK_VALIDATION_VERSION = "english-essay-evidence-validation-v1"
PROVIDER_FEEDBACK_DISCLAIMER = (
    "This is a NextScholar AI preparation estimate based on an instructional rubric. "
    "It is not an official ASEAN Scholarship score, result or admission prediction."
)


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class EvidenceSpan(_StrictModel):
    quote: str = Field(min_length=1, max_length=320)
    start: int = Field(ge=0)
    end: int = Field(gt=0)

    @model_validator(mode="after")
    def end_follows_start(self) -> EvidenceSpan:
        if self.end <= self.start:
            raise ValueError("end must be greater than start")
        return self


class ProviderCriterionFeedback(_StrictModel):
    criterion_key: str = Field(min_length=1, max_length=100)
    criterion_title: str = Field(min_length=1, max_length=200)
    preparation_level: int = Field(ge=1, le=5)
    evidence_spans: list[EvidenceSpan] = Field(min_length=1, max_length=4)
    what_works: str = Field(min_length=1, max_length=1000)
    next_step: str = Field(min_length=1, max_length=1000)


class ProviderEssayFeedback(_StrictModel):
    schema_version: Literal[PROVIDER_FEEDBACK_SCHEMA_VERSION]
    rubric_key: str = Field(min_length=1, max_length=200)
    rubric_revision: int = Field(ge=1)
    preparation_estimate: Literal["limited", "emerging", "developing", "secure", "strong"]
    criterion_feedback: list[ProviderCriterionFeedback] = Field(min_length=3, max_length=6)
    overall_summary: str = Field(min_length=1, max_length=1600)
    strengths: list[str] = Field(min_length=1, max_length=4)
    priorities: list[str] = Field(min_length=2, max_length=2)
    revision_task: str = Field(min_length=1, max_length=1000)
    transfer_goal: str = Field(min_length=1, max_length=1000)
    learner_disclaimer: Literal[PROVIDER_FEEDBACK_DISCLAIMER]


_PROHIBITED_CLAIM_PATTERNS = (
    re.compile(r"\bofficial\s+(?:asean\s+scholarship\s+)?(?:score|mark|grade|result)\b", re.I),
    re.compile(r"\b(?:admission|acceptance|selection)\s+(?:chance|probability|likelihood)\b", re.I),
    re.compile(
        r"\b(?:chance|probability|likelihood)\s+of\s+(?:admission|acceptance|selection|passing|qualifying)\b",
        re.I,
    ),
    re.compile(r"\b\d{1,3}%\s+(?:chance|probability|likelihood)\b", re.I),
    re.compile(
        r"\b(?:will|guaranteed?\s+to)\s+(?:pass|qualify|be selected|win the scholarship)\b", re.I
    ),
)


def _generated_text(feedback: ProviderEssayFeedback) -> list[str]:
    values = [
        feedback.overall_summary,
        *feedback.strengths,
        *feedback.priorities,
        feedback.revision_task,
        feedback.transfer_goal,
    ]
    for criterion in feedback.criterion_feedback:
        values.extend((criterion.what_works, criterion.next_step))
    return values


def validate_provider_feedback(
    raw: dict[str, Any],
    *,
    submission_body: str,
    rubric_key: str,
    rubric_revision: int,
    rubric_criteria: list[dict[str, Any]],
) -> dict[str, Any]:
    """Validate schema, rubric coverage and exact immutable evidence offsets."""

    try:
        feedback = ProviderEssayFeedback.model_validate(raw)
    except ValidationError as exc:
        raise EnglishEssayError(
            "essay_feedback_provider_schema_invalid",
            "The feedback provider returned an invalid structured response.",
            503,
        ) from exc

    if feedback.rubric_key != rubric_key or feedback.rubric_revision != rubric_revision:
        raise EnglishEssayError(
            "essay_feedback_provider_rubric_mismatch",
            "The feedback provider did not use the submission's pinned rubric revision.",
            503,
        )

    expected = {
        str(criterion["criterion_key"]): str(criterion["title"]) for criterion in rubric_criteria
    }
    received = [criterion.criterion_key for criterion in feedback.criterion_feedback]
    if len(received) != len(set(received)) or set(received) != set(expected):
        raise EnglishEssayError(
            "essay_feedback_provider_coverage_invalid",
            "The feedback provider must cover every pinned rubric criterion exactly once.",
            503,
        )

    for criterion in feedback.criterion_feedback:
        if criterion.criterion_title != expected[criterion.criterion_key]:
            raise EnglishEssayError(
                "essay_feedback_provider_rubric_mismatch",
                "The feedback provider changed a pinned rubric criterion.",
                503,
            )
        for evidence in criterion.evidence_spans:
            if (
                evidence.end > len(submission_body)
                or submission_body[evidence.start : evidence.end] != evidence.quote
            ):
                raise EnglishEssayError(
                    "essay_feedback_evidence_mismatch",
                    "Quoted feedback evidence does not match the immutable essay submission.",
                    503,
                )

    if any(not value.strip() for value in _generated_text(feedback)):
        raise EnglishEssayError(
            "essay_feedback_provider_schema_invalid",
            "The feedback provider returned empty learner feedback.",
            503,
        )

    if any(
        pattern.search(value)
        for value in _generated_text(feedback)
        for pattern in _PROHIBITED_CLAIM_PATTERNS
    ):
        raise EnglishEssayError(
            "essay_feedback_prohibited_claim",
            "The feedback provider returned a prohibited official-score or admission claim.",
            503,
        )

    validated = feedback.model_dump(mode="json")
    validated["validation_version"] = PROVIDER_FEEDBACK_VALIDATION_VERSION
    return validated


@dataclass(frozen=True, slots=True)
class ProviderFeedbackResult:
    output: dict[str, Any]
    actual_cost_micros_sgd: int
    usage_evidence: CallEvidence | None = None
    # The model that produced ``output`` when it differs from the attempt's model
    # (for example a validation fallback). Informational; never learner-facing.
    model_name: str | None = None


class EssayProviderCallError(RuntimeError):
    """Safe typed failure with allowlisted usage evidence; no raw supplier payload."""

    def __init__(self, evidence: CallEvidence):
        super().__init__("Essay provider call failed")
        self.evidence = evidence


class EssayFeedbackProvider(Protocol):
    def generate(self, attempt: dict[str, Any]) -> ProviderFeedbackResult: ...


def process_provider_feedback_attempt(
    repository,
    attempt_id: str,
    *,
    provider: EssayFeedbackProvider,
    worker_id: str | None = None,
    request_id: str,
) -> bool:
    """Validate and atomically finalise one provider candidate attempt.

    Provider and validation failures permanently fail this candidate and atomically
    release its reservation. A later retry therefore requires a fresh learner
    action and reservation rather than silently making another paid call.
    """

    claimed = repository.claim(
        attempt_id,
        worker_id=worker_id or f"essay-feedback-worker:{socket.gethostname()}",
    )
    if claimed is None:
        return False
    return process_claimed_provider_feedback_attempt(
        repository, claimed, provider=provider, request_id=request_id
    )


def process_claimed_provider_feedback_attempt(
    repository, claimed: dict, *, provider: EssayFeedbackProvider, request_id: str
) -> bool:
    """Process an already leased attempt; never retries a provider call automatically."""
    attempt_id = claimed["attempt_id"]
    recorder = CallRecorder(
        repository.ai_calls,
        student_id=claimed["learner_id"],
        essay_reservation_id=claimed["reservation_id"],
        essay_attempt_id=attempt_id,
        lease_token=claimed["lease_token"],
        provider_name=claimed["provider_name"],
        model_name=claimed["model_name"],
        policy_version=claimed["policy_version"],
        # Token-priced providers pin their prices so the ledger can re-check a configured estimate.
        input_price_micros_sgd=(getattr(provider, "pinned_prices", None) or (None, None))[0],
        output_price_micros_sgd=(getattr(provider, "pinned_prices", None) or (None, None))[1],
    )
    # A failed evidence insert prevents dispatch. Keep this outside failure/release handling.
    try:
        call_id = recorder.start()
    except CallDispatchDenied as denied:
        if denied.reason == "lease_lost":
            try:
                repository.fail_and_release(
                    attempt_id,
                    lease_token=claimed["lease_token"],
                    error_code="essay_feedback_worker_lease_expired",
                    error_message="The worker lease expired; no feedback was published.",
                    request_id=request_id,
                )
            except EnglishEssayError as failure:
                if failure.code != "essay_feedback_attempt_lease_lost":
                    raise
        return False
    try:
        result = provider.generate(claimed)
    except Exception as exc:
        recorder.record(
            call_id,
            exc.evidence
            if isinstance(exc, EssayProviderCallError)
            else CallEvidence("transport_error"),
        )
        result = None
        provider_failure = exc
    else:
        # Preserve returned usage even when the output schema/evidence is unusable.
        if not isinstance(result, ProviderFeedbackResult):
            recorder.record(call_id, CallEvidence("response_received"))
            provider_failure = EnglishEssayError(
                "essay_feedback_provider_usage_invalid", "Invalid provider result.", 503
            )
        else:
            valid_cost = (
                type(result.actual_cost_micros_sgd) is int
                and 0 <= result.actual_cost_micros_sgd <= 2**63 - 1
            )
            evidence = result.usage_evidence or CallEvidence(
                "response_received",
                (
                    "synthetic"
                    if claimed["provider_name"] == "development-fake"
                    and result.actual_cost_micros_sgd == 0
                    else "provider_estimate"
                )
                if valid_cost
                else "unknown",
                cost_micros_sgd=result.actual_cost_micros_sgd if valid_cost else None,
            )
            recorder.record(call_id, evidence)
            provider_failure = None
    try:
        if provider_failure:
            raise provider_failure
        if (
            type(result.actual_cost_micros_sgd) is not int
            or not 0 <= result.actual_cost_micros_sgd <= 2**63 - 1
        ):
            raise EnglishEssayError(
                "essay_feedback_provider_usage_invalid",
                "The feedback provider reported invalid usage.",
                503,
            )
        if (
            result.usage_evidence
            and result.usage_evidence.cost_micros_sgd != result.actual_cost_micros_sgd
        ):
            raise EnglishEssayError(
                "essay_feedback_provider_usage_invalid", "Conflicting provider usage.", 503
            )
        validated = validate_provider_feedback(
            result.output,
            submission_body=claimed["submission_body"],
            rubric_key=claimed["rubric_key"],
            rubric_revision=claimed["rubric_revision"],
            rubric_criteria=claimed["rubric_criteria"],
        )
        repository.complete_validated(
            attempt_id,
            lease_token=claimed["lease_token"],
            feedback=validated,
            actual_cost_micros_sgd=result.actual_cost_micros_sgd,
            request_id=request_id,
        )
    except Exception as exc:
        safe_codes = {
            "essay_feedback_provider_schema_invalid",
            "essay_feedback_provider_rubric_mismatch",
            "essay_feedback_provider_coverage_invalid",
            "essay_feedback_evidence_mismatch",
            "essay_feedback_prohibited_claim",
            "essay_feedback_provider_usage_invalid",
        }
        code = (
            exc.code
            if isinstance(exc, EnglishEssayError) and exc.code in safe_codes
            else "essay_feedback_provider_timeout"
            if isinstance(exc, TimeoutError)
            else "essay_feedback_provider_failed"
        )
        try:
            repository.fail_and_release(
                attempt_id,
                lease_token=claimed["lease_token"],
                error_code=code,
                error_message="Provider feedback could not be completed; no feedback was published.",
                request_id=request_id,
            )
        except EnglishEssayError as failure:
            # A sweeper/other finaliser already owns the terminal state. Never
            # release someone else's reservation or run the provider again.
            if failure.code != "essay_feedback_attempt_lease_lost":
                raise
        return False
    return True
