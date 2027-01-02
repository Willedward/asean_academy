"""Authenticated answer-only practice with deterministic Mathematics marking."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException, Path, Request
from question_bank.models import QUESTION_KEY_PATTERN
from question_bank.practice import PracticeError

from ..course_catalogue import CatalogueError
from ..dependencies import (
    EnrolledLearnerDependency,
    PracticeAttemptRateLimitDependency,
    PracticeServiceDependency,
    PracticeSessionRateLimitDependency,
    PracticeSupportRateLimitDependency,
    SharedRequestConnection,
    require_lesson,
    require_plan,
    worked_solution_limit,
)
from ..practice_contracts import (
    AttemptResponse,
    CreatePracticeSessionRequest,
    GiveUpResponse,
    HintResponse,
    NextQuestionResponse,
    PracticeSessionResponse,
    PracticeSessionSummary,
    SubmitAttemptRequest,
)
from ..progress_repository import ProgressError

router = APIRouter(prefix="/api/v1", tags=["practice"])

IdempotencyHeader = Annotated[
    str,
    Header(alias="Idempotency-Key", min_length=1, max_length=200),
]


def _safe(call):
    try:
        return call()
    except (PracticeError, CatalogueError, ProgressError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.post(
    "/practice-sessions",
    operation_id="createPracticeSession",
    dependencies=[SharedRequestConnection],
    response_model=PracticeSessionResponse,
    status_code=201,
    summary="Start or replay an idempotent learner-owned practice session",
)
def create_session(
    body: CreatePracticeSessionRequest,
    idempotency_key: IdempotencyHeader,
    service: PracticeServiceDependency,
    _rate_limit: PracticeSessionRateLimitDependency,
    request: Request,
    learner: EnrolledLearnerDependency,
) -> PracticeSessionResponse:
    # The free plan: practice on the first lesson of each unit; no checkpoints.
    if body.mode == "checkpoint":
        require_plan(request, learner, "checkpoints")
    elif body.lesson_key is not None:
        require_lesson(request, learner, body.lesson_key)
    return _safe(
        lambda: service.create_session(
            lesson_key=body.lesson_key,
            unit_key=body.unit_key,
            mode=body.mode,
            question_count=body.question_count,
            idempotency_key=idempotency_key,
        )
    )


@router.get(
    "/practice-sessions/{session_id}",
    operation_id="getPracticeSession",
    dependencies=[SharedRequestConnection],
    response_model=PracticeSessionSummary,
    summary="Resume an owned practice session",
)
def get_session(
    session_id: UUID,
    service: PracticeServiceDependency,
) -> PracticeSessionSummary:
    return _safe(lambda: service.session(str(session_id)))


@router.get(
    "/practice-sessions/{session_id}/next",
    operation_id="getNextPracticeQuestion",
    dependencies=[SharedRequestConnection],
    response_model=NextQuestionResponse,
    summary="Get or assign the next question in an owned session",
)
def next_question(
    session_id: UUID,
    service: PracticeServiceDependency,
) -> NextQuestionResponse:
    return _safe(lambda: service.next_question(str(session_id)))


@router.post(
    "/attempts",
    operation_id="submitPracticeAttempt",
    dependencies=[SharedRequestConnection],
    response_model=AttemptResponse,
    summary="Submit typed final answers for deterministic marking",
)
def submit_attempt(
    body: SubmitAttemptRequest,
    idempotency_key: IdempotencyHeader,
    service: PracticeServiceDependency,
    _rate_limit: PracticeAttemptRateLimitDependency,
) -> AttemptResponse:
    return _safe(
        lambda: service.submit_attempt(
            session_id=body.session_id,
            question_key=body.question_key,
            question_revision=body.question_revision,
            answers=body.answers,
            idempotency_key=idempotency_key,
        )
    )


@router.post(
    "/practice-sessions/{session_id}/questions/{question_key}/hints/{stage}",
    operation_id="revealPracticeHint",
    dependencies=[SharedRequestConnection],
    response_model=HintResponse,
    summary="Reveal the next authored hint in an owned session",
)
def reveal_hint(
    session_id: UUID,
    question_key: Annotated[str, Path(pattern=QUESTION_KEY_PATTERN)],
    stage: Annotated[int, Path(ge=1, le=2)],
    service: PracticeServiceDependency,
    _rate_limit: PracticeSupportRateLimitDependency,
) -> HintResponse:
    return _safe(
        lambda: service.reveal_hint(
            session_id=str(session_id),
            question_key=question_key,
            stage=stage,
        )
    )


@router.post(
    "/practice-sessions/{session_id}/questions/{question_key}/give-up",
    operation_id="giveUpPracticeQuestion",
    dependencies=[SharedRequestConnection],
    response_model=GiveUpResponse,
    summary="Unlock the authored solution after two incorrect attempts",
)
def give_up(
    session_id: UUID,
    question_key: Annotated[str, Path(pattern=QUESTION_KEY_PATTERN)],
    service: PracticeServiceDependency,
    _rate_limit: PracticeSupportRateLimitDependency,
    request: Request,
    learner: EnrolledLearnerDependency,
) -> GiveUpResponse:
    # The free plan: 5 worked solutions a week, counted in the give-up's own transaction. At the limit the
    # question is still skipped, without its solution (solution is None, solution_withheld_until set).
    limit = worked_solution_limit(request, learner)
    return _safe(
        lambda: service.give_up(
            session_id=str(session_id),
            question_key=question_key,
            solution_limit=limit,
        )
    )
