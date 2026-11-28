"""Signed test learner interface to simulated essay jobs."""

from typing import Annotated, Literal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request

from ..contracts import ApiModel
from ..dependencies import (
    LearnerDependency,
    LearnerProgressWriteRateLimitDependency,
    PracticeSupportRateLimitDependency,
)
from ..english_essay_repository import EnglishEssayError
from ..essay_job_preview import EssayJobPreview
from ..local_test_database import local_test_database


class EssaySimulationStatus(ApiModel):
    job_id: UUID | None
    status: Literal[
        "self_review_required", "ready", "queued", "processing", "succeeded", "permanent_failed"
    ]


class EssaySimulationRequest(ApiModel):
    retry_of: UUID | None = None


def gate(request: Request):
    settings = request.app.state.settings
    if not (
        settings.environment == "test"
        and settings.essay_job_test_preview_enabled
        and settings.e2e_auth_secret
        and settings.development_learner_id is None
        and local_test_database(settings.database_url)
    ):
        raise HTTPException(
            404,
            detail={"code": "essay_preview_disabled", "message": "Essay simulation is disabled."},
        )


def repository(request: Request, learner: LearnerDependency):
    if learner.source != "e2e_signed":
        raise HTTPException(
            403,
            detail={
                "code": "test_identity_required",
                "message": "Sign in with a test learner account.",
            },
        )
    return EssayJobPreview(request.app.state.settings.database_url)


Repo = Annotated[EssayJobPreview, Depends(repository)]
router = APIRouter(
    prefix="/api/v1/test/essay-jobs", tags=["essay-test-preview"], dependencies=[Depends(gate)]
)


def safe(call):
    try:
        return call()
    except EnglishEssayError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc
    except psycopg.Error as exc:
        raise HTTPException(
            503,
            detail={
                "code": "essay_preview_unavailable",
                "message": "Essay simulation is temporarily unavailable.",
            },
        ) from exc


@router.get(
    "/{submission_id}", response_model=EssaySimulationStatus, operation_id="getTestEssayJob"
)
def status(
    submission_id: UUID,
    learner: LearnerDependency,
    repo: Repo,
    _limit: PracticeSupportRateLimitDependency,
):
    return safe(lambda: repo.status(learner.learner_id, str(submission_id)))


@router.post(
    "/{submission_id}", response_model=EssaySimulationStatus, operation_id="requestTestEssayJob"
)
def start(
    submission_id: UUID,
    body: EssaySimulationRequest,
    learner: LearnerDependency,
    repo: Repo,
    _limit: LearnerProgressWriteRateLimitDependency,
):
    return safe(
        lambda: repo.request(
            learner.learner_id, str(submission_id), str(body.retry_of) if body.retry_of else None
        )
    )
