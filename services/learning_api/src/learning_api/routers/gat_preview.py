"""Authenticated, rate-limited synthetic GAT endpoints. Always unavailable outside test mode."""

from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Path, Request

from ..admin_repository import BetaOperationsError
from ..dependencies import (
    LearnerDependency,
    PracticeAttemptRateLimitDependency,
    PracticeSessionRateLimitDependency,
    PracticeSupportRateLimitDependency,
)
from ..gat_assessment import GatError
from ..gat_contracts import (
    GatForms,
    GatProgress,
    GatResult,
    GatSaveReceipt,
    GatSaveRequest,
    GatSession,
    GatStartRequest,
)
from ..gat_preview import GatPreviewRepository
from ..local_test_database import local_test_database


def preview_gate(request: Request):
    settings = request.app.state.settings
    if not (
        settings.environment == "test"
        and settings.gat_test_preview_enabled
        and settings.e2e_auth_secret
        and settings.development_learner_id is None
        and local_test_database(settings.database_url)
    ):
        raise HTTPException(
            404, detail={"code": "gat_preview_disabled", "message": "GAT test preview is disabled."}
        )


router = APIRouter(
    prefix="/api/v1/test/gat", tags=["gat-test-preview"], dependencies=[Depends(preview_gate)]
)


def repository(request: Request):
    return GatPreviewRepository(request.app.state.settings.database_url)


Repository = Annotated[GatPreviewRepository, Depends(repository)]
KeyHeader = Annotated[str, Header(alias="Idempotency-Key", min_length=1, max_length=200)]


def safe(call):
    try:
        return call()
    except (GatError, BetaOperationsError) as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "gat_preview_unavailable",
                "message": "GAT test storage is temporarily unavailable.",
            },
        ) from exc


@router.get("/forms", response_model=GatForms, operation_id="getGatTestForms")
def forms(learner: LearnerDependency, repo: Repository, _limit: PracticeSupportRateLimitDependency):
    return safe(repo.forms)


@router.get("/progress", response_model=GatProgress, operation_id="getGatTestProgress")
def progress(
    learner: LearnerDependency, repo: Repository, _limit: PracticeSupportRateLimitDependency
):
    return safe(lambda: repo.progress(learner.learner_id))


@router.post(
    "/sessions", response_model=GatSession, operation_id="startGatTestSession", status_code=201
)
def start(
    body: GatStartRequest,
    learner: LearnerDependency,
    repo: Repository,
    idempotency_key: KeyHeader,
    _limit: PracticeSessionRateLimitDependency,
):
    return safe(lambda: repo.create_session(learner.learner_id, body.form_key, idempotency_key))


@router.get("/sessions/{session_id}", response_model=GatSession, operation_id="getGatTestSession")
def session(
    session_id: UUID,
    learner: LearnerDependency,
    repo: Repository,
    _limit: PracticeSupportRateLimitDependency,
):
    return safe(lambda: repo.session(learner.learner_id, str(session_id)))


@router.put(
    "/sessions/{session_id}/responses/{position}",
    response_model=GatSaveReceipt,
    operation_id="saveGatTestResponse",
)
def save(
    session_id: UUID,
    position: Annotated[int, Path(ge=1)],
    body: GatSaveRequest,
    learner: LearnerDependency,
    repo: Repository,
    idempotency_key: KeyHeader,
    _limit: PracticeAttemptRateLimitDependency,
):
    return safe(
        lambda: repo.save(
            learner.learner_id,
            str(session_id),
            position=position,
            choice=body.choice,
            expected_revision=body.expected_revision,
            idempotency_key=idempotency_key,
        )
    )


@router.post(
    "/sessions/{session_id}/submit", response_model=GatResult, operation_id="submitGatTestSession"
)
def submit(
    session_id: UUID,
    learner: LearnerDependency,
    repo: Repository,
    _limit: PracticeAttemptRateLimitDependency,
):
    return safe(lambda: repo.submit(learner.learner_id, str(session_id)))
