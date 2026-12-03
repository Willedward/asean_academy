"""Authenticated, read-only lesson history and practice-day endpoints."""

from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request

from ..course_catalogue import CatalogueError
from ..dependencies import EnrolledLearnerDependency, progress_repository
from ..practice_contracts import LESSON_KEY_PATTERN
from ..progress_history_contracts import LessonHistoryResponse, PracticeDaysResponse
from ..progress_history_repository import (
    PostgresProgressHistoryRepository,
    SQLiteProgressHistoryRepository,
)
from ..progress_history_service import ProgressHistoryService
from ..progress_repository import ProgressError

router = APIRouter(prefix="/api/v1/progress", tags=["progress"])


def progress_history_repository(request: Request):
    repository = getattr(request.app.state, "progress_history_repository", None)
    if repository is None:
        settings = request.app.state.settings
        if settings.database_url:
            repository = PostgresProgressHistoryRepository(settings.database_url)
        else:
            database = settings.practice_database or (
                settings.repository_root / ".local" / "practice.sqlite3"
            )
            repository = SQLiteProgressHistoryRepository(database)
        request.app.state.progress_history_repository = repository
    return repository


def progress_history_service(
    request: Request,
    learner: EnrolledLearnerDependency,
) -> ProgressHistoryService:
    return ProgressHistoryService(
        request.app.state.course_catalogue,
        progress_repository(request),
        progress_history_repository(request),
        learner.learner_id,
    )


ProgressHistoryServiceDependency = Annotated[
    ProgressHistoryService, Depends(progress_history_service)
]


def _safe(call):
    try:
        return call()
    except (ProgressError, CatalogueError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


# Synchronous handlers run their database work in FastAPI's worker pool, leaving
# the event loop available for health checks and other requests.
@router.get(
    "/lessons/{lesson_key}/history",
    operation_id="getLessonHistory",
    response_model=LessonHistoryResponse,
    summary="Get the learner's completed practice sessions for one lesson",
)
def lesson_history(
    lesson_key: Annotated[str, Path(pattern=LESSON_KEY_PATTERN)],
    service: ProgressHistoryServiceDependency,
) -> LessonHistoryResponse:
    return _safe(lambda: service.lesson_history(lesson_key))


@router.get(
    "/practice-days",
    operation_id="getPracticeDays",
    response_model=PracticeDaysResponse,
    summary="Get the learner's practice days in their calendar, decided by the server",
)
def practice_days(
    service: ProgressHistoryServiceDependency,
    first: Annotated[
        date | None,
        Query(alias="from", description="First local day, inclusive. Defaults to 35 days ending at to."),
    ] = None,
    last: Annotated[
        date | None,
        Query(alias="to", description="Last local day, inclusive. Defaults to the learner's today."),
    ] = None,
) -> PracticeDaysResponse:
    return _safe(lambda: service.practice_days(first, last))
