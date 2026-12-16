"""Live maths mocks; the feature flag and exact published paper are both required."""

from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import Field

from ..contracts import ApiModel
from ..dependencies import (
    EnrolledLearnerDependency,
    PracticeAttemptRateLimitDependency,
    PracticeSessionRateLimitDependency,
    plan_feature,
)
from ..maths_mock_contracts import MockAvailability, MockSession
from ..maths_mocks import MathsMockRepository, MockError

router = APIRouter(prefix="/api/v1/maths-mocks", tags=["maths-mocks"])


class StartMock(ApiModel):
    paper_key: str = Field(pattern=r"^[a-z0-9-]{1,80}$")


class SaveAnswer(ApiModel):
    answers: dict[str, Annotated[str, Field(max_length=500)]] = Field(max_length=20)
    flagged: bool = False
    expected_revision: int = Field(ge=0)


def repository(request: Request):
    settings = request.app.state.settings
    if not settings.maths_mocks_enabled or not settings.database_url:
        raise HTTPException(
            404, detail={"code": "maths_mock_closed", "message": "Maths mocks are not open yet."}
        )
    return MathsMockRepository(settings.database_url, request.app.state.course_catalogue)


Repository = Annotated[MathsMockRepository, Depends(repository)]
Key = Annotated[str, Header(alias="Idempotency-Key", min_length=1, max_length=200)]


def safe(call):
    try:
        return call()
    except MockError as exc:
        raise HTTPException(
            exc.status, detail={"code": "maths_mock_error", "message": str(exc)}
        ) from exc
    except (psycopg.Error, ValueError, OSError) as exc:
        raise HTTPException(
            503,
            detail={
                "code": "maths_mock_unavailable",
                "message": "Maths mocks are temporarily unavailable. Your saved answers are safe.",
            },
        ) from exc


@router.get(
    "/availability", response_model=MockAvailability, operation_id="getMathsMockAvailability"
)
def availability(request: Request, learner: EnrolledLearnerDependency):
    if (
        not request.app.state.settings.maths_mocks_enabled
        or not request.app.state.settings.database_url
    ):
        return {"available": False, "papers": []}
    return safe(lambda: repository(request).availability(learner.learner_id))


@router.post(
    "/sessions", response_model=MockSession, operation_id="startMathsMock", status_code=201,
    dependencies=[plan_feature("mocks")],
)
def start(
    body: StartMock,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    idempotency_key: Key,
    _limit: PracticeSessionRateLimitDependency,
):
    return safe(lambda: repo.start(learner.learner_id, idempotency_key, body.paper_key))


@router.get("/sessions/{session_id}", response_model=MockSession, operation_id="getMathsMock")
def session(session_id: UUID, learner: EnrolledLearnerDependency, repo: Repository):
    return safe(lambda: repo.session(learner.learner_id, session_id))


@router.put(
    "/sessions/{session_id}/responses/{position}",
    response_model=MockSession,
    operation_id="saveMathsMockAnswer",
)
def save(
    session_id: UUID,
    position: int,
    body: SaveAnswer,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: PracticeAttemptRateLimitDependency,
):
    return safe(
        lambda: repo.save(
            learner.learner_id,
            session_id,
            position,
            body.answers,
            body.flagged,
            body.expected_revision,
        )
    )


@router.post(
    "/sessions/{session_id}/submit", response_model=MockSession, operation_id="submitMathsMock"
)
def submit(
    session_id: UUID,
    learner: EnrolledLearnerDependency,
    repo: Repository,
    _limit: PracticeAttemptRateLimitDependency,
):
    return safe(lambda: repo.session(learner.learner_id, session_id, submit=True))
