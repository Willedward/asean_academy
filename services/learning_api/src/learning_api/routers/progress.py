"""Authenticated learner progress and learning-home endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path

from ..course_catalogue import CatalogueError
from ..dependencies import (
    LearnerClockDependency,
    LearnerProgressWriteRateLimitDependency,
    PlanLesson,
    ProgressServiceDependency,
    SharedRequestConnection,
)
from ..practice_contracts import LESSON_KEY_PATTERN
from ..progress_contracts import (
    ActiveRecallAttemptRequest,
    ActiveRecallAttemptResponse,
    LearningHomeResponse,
    LessonProgressResponse,
    LessonSectionProgressResponse,
    ProgressResponse,
    SetLessonSectionCompletionRequest,
)
from ..progress_repository import ProgressError

router = APIRouter(prefix="/api/v1", tags=["progress"])


def _safe(call):
    try:
        return call()
    except (ProgressError, CatalogueError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.post(
    "/lessons/{lesson_key}/start",
    operation_id="startLesson",
    dependencies=[PlanLesson],
    response_model=LessonProgressResponse,
    summary="Idempotently start a lesson for the authenticated learner",
)
def start_lesson(
    lesson_key: Annotated[str, Path(pattern=LESSON_KEY_PATTERN)],
    service: ProgressServiceDependency,
    _rate_limit: LearnerProgressWriteRateLimitDependency,
) -> LessonProgressResponse:
    return _safe(lambda: service.start_lesson(lesson_key))


@router.get(
    "/lessons/{lesson_key}/section-progress",
    operation_id="getLessonSectionProgress",
    dependencies=[PlanLesson],
    response_model=LessonSectionProgressResponse,
    summary="Get explicit section completion for the current lesson revision",
)
def lesson_section_progress(
    lesson_key: Annotated[str, Path(pattern=LESSON_KEY_PATTERN)],
    service: ProgressServiceDependency,
) -> LessonSectionProgressResponse:
    return _safe(lambda: service.section_progress(lesson_key))


@router.put(
    "/lessons/{lesson_key}/sections/{section_key}/completion",
    operation_id="setLessonSectionCompletion",
    dependencies=[PlanLesson],
    response_model=LessonSectionProgressResponse,
    summary="Explicitly mark a lesson note section complete or incomplete",
)
def set_lesson_section_completion(
    body: SetLessonSectionCompletionRequest,
    lesson_key: Annotated[str, Path(pattern=LESSON_KEY_PATTERN)],
    section_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    service: ProgressServiceDependency,
    _rate_limit: LearnerProgressWriteRateLimitDependency,
) -> LessonSectionProgressResponse:
    return _safe(
        lambda: service.set_section_completion(
            lesson_key,
            section_key,
            completed=body.completed,
        )
    )


@router.post(
    "/lessons/{lesson_key}/sections/{section_key}/active-recall",
    operation_id="checkLessonActiveRecall",
    dependencies=[PlanLesson],
    response_model=ActiveRecallAttemptResponse,
    summary="Check an authored lesson recall answer without exposing its answer key",
)
def check_lesson_active_recall(
    body: ActiveRecallAttemptRequest,
    lesson_key: Annotated[str, Path(pattern=LESSON_KEY_PATTERN)],
    section_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    service: ProgressServiceDependency,
    _rate_limit: LearnerProgressWriteRateLimitDependency,
) -> ActiveRecallAttemptResponse:
    return _safe(
        lambda: service.check_active_recall(
            lesson_key,
            section_key,
            answer=body.answer,
        )
    )


@router.get(
    "/progress",
    operation_id="getProgress",
    dependencies=[SharedRequestConnection],
    response_model=ProgressResponse,
    summary="Get authenticated learner progress across the learner's enrolled courses",
)
def progress(service: ProgressServiceDependency) -> ProgressResponse:
    return _safe(service.progress)


@router.get(
    "/learning-home",
    operation_id="getLearningHome",
    dependencies=[SharedRequestConnection],
    response_model=LearningHomeResponse,
    summary="Get authenticated learner progress and the recommended next action",
)
def learning_home(
    service: ProgressServiceDependency, clock: LearnerClockDependency
) -> LearningHomeResponse:
    # A synchronous handler: the database work runs in the worker pool, not on the event loop.
    home = _safe(service.learning_home)
    return {**home, "clock": clock.clock(service.learner_id)}
