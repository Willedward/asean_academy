"""GAT for enrolled learners. Closed unless the server setting is on and sets are published."""

from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Path, Request

from ..dependencies import (
    EnrolledLearnerDependency,
    GatReadRateLimitDependency,
    GatWriteRateLimitDependency,
    PracticeSessionRateLimitDependency,
    plan_feature,
)
from ..gat_assessment import GatError
from ..gat_learning import GatLearningRepository
from ..gat_learning_contracts import (
    GatAvailability,
    GatHistory,
    GatPracticeAnswerRequest,
    GatPracticeAnswerResponse,
    GatPracticeSession,
    GatPracticeStartRequest,
    GatTestResult,
    GatTestSaveReceipt,
    GatTestSaveRequest,
    GatTestSession,
)

router = APIRouter(prefix="/api/v1/gat", tags=["gat"])


def gat_open(request: Request) -> bool:
    settings = request.app.state.settings
    return bool(settings.gat_enabled and settings.database_url)


def repository(request: Request) -> GatLearningRepository:
    if not gat_open(request):
        raise HTTPException(
            404, detail={"code": "gat_not_available", "message": "GAT is not open yet."}
        )
    return GatLearningRepository(request.app.state.settings.database_url)


Repository = Annotated[GatLearningRepository, Depends(repository)]
KeyHeader = Annotated[str, Header(alias="Idempotency-Key", min_length=1, max_length=200)]
Position = Annotated[int, Path(ge=1, le=1000)]


def safe(call):
    try:
        return call()
    except GatError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "gat_unavailable",
                "message": "GAT is temporarily unavailable. Your saved answers are safe.",
            },
        ) from exc


@router.get("/availability", response_model=GatAvailability, operation_id="getGatAvailability")
def availability(
    request: Request, learner: EnrolledLearnerDependency, _limit: GatReadRateLimitDependency
):
    if not gat_open(request):
        return GatAvailability(available=False)
    return safe(lambda: repository(request).availability(learner.learner_id))


@router.get("/test-sessions", response_model=GatHistory, operation_id="listGatSetSessions")
def history(
    learner: EnrolledLearnerDependency, repo: Repository, _limit: GatReadRateLimitDependency
):
    return safe(lambda: repo.history(learner.learner_id))


@router.post(
    "/test-sessions",
    response_model=GatTestSession,
    operation_id="startGatSetSession",
    dependencies=[plan_feature("gat")],
    status_code=201,
)
def start_test(
    learner: EnrolledLearnerDependency,
    repo: Repository,
    idempotency_key: KeyHeader,
    _limit: PracticeSessionRateLimitDependency,
):
    return safe(lambda: repo.start_test(learner.learner_id, idempotency_key))


@router.get(
    "/test-sessions/{session_id}", response_model=GatTestSession, operation_id="getGatSetSession"
)
def test_session(
    session_id: UUID,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: GatReadRateLimitDependency,
):
    return safe(lambda: repo.test_session(learner.learner_id, str(session_id)))


@router.put(
    "/test-sessions/{session_id}/responses/{position}",
    response_model=GatTestSaveReceipt,
    operation_id="saveGatSetAnswer",
)
def save_answer(
    session_id: UUID,
    position: Position,
    body: GatTestSaveRequest,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    idempotency_key: KeyHeader,
    _limit: GatWriteRateLimitDependency,
):
    return safe(
        lambda: repo.save_answer(
            learner.learner_id,
            str(session_id),
            position=position,
            choice=body.choice,
            expected_revision=body.expected_revision,
            idempotency_key=idempotency_key,
        )
    )


@router.post(
    "/test-sessions/{session_id}/submit",
    response_model=GatTestResult,
    operation_id="submitGatSetSession",
)
def submit_test(
    session_id: UUID,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: GatWriteRateLimitDependency,
):
    return safe(lambda: repo.submit_test(learner.learner_id, str(session_id)))


@router.post(
    "/practice-sessions",
    response_model=GatPracticeSession,
    operation_id="startGatPracticeSession",
    dependencies=[plan_feature("gat")],
    status_code=201,
)
def start_practice(
    body: GatPracticeStartRequest,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    idempotency_key: KeyHeader,
    _limit: PracticeSessionRateLimitDependency,
):
    return safe(lambda: repo.start_practice(learner.learner_id, body.type_key, idempotency_key))


@router.get(
    "/practice-sessions/{session_id}",
    response_model=GatPracticeSession,
    operation_id="getGatPracticeSession",
)
def practice_session(
    session_id: UUID,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: GatReadRateLimitDependency,
):
    return safe(lambda: repo.practice_session(learner.learner_id, str(session_id)))


@router.put(
    "/practice-sessions/{session_id}/answers/{position}",
    response_model=GatPracticeAnswerResponse,
    operation_id="answerGatPracticeQuestion",
)
def answer_practice(
    session_id: UUID,
    position: Position,
    body: GatPracticeAnswerRequest,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: GatWriteRateLimitDependency,
):
    return safe(
        lambda: repo.answer_practice(
            learner.learner_id, str(session_id), position=position, choice=body.choice
        )
    )
