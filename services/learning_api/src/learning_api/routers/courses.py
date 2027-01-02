"""Authenticated course map and lesson read endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, Request, Response

from ..course_catalogue import CatalogueError, CourseCatalogue
from ..course_contracts import CourseMapResponse, CourseRegistryResponse, LessonResponse
from ..dependencies import (
    EnrolledLearnerDependency,
    LearnerDependency,
    ProgressServiceDependency,
    SharedRequestConnection,
    require_lesson,
)
from ..http_cache import content_response
from ..progress_repository import ProgressError

router = APIRouter(prefix="/api/v1", tags=["courses"])


def _catalogue(request: Request) -> CourseCatalogue:
    return request.app.state.course_catalogue


def _safe(call):
    try:
        return call()
    except (CatalogueError, ProgressError) as exc:
        raise HTTPException(
            status_code=exc.status if isinstance(exc, ProgressError) else exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.get(
    "/courses",
    operation_id="listCourses",
    response_model=CourseRegistryResponse,
    summary="List the complete Secondary 1–2 Mathematics course registry",
)
def courses(
    request: Request,
    _learner: LearnerDependency,
) -> Response:
    # The same for every learner: revalidated with an ETag (http_cache.py).
    return content_response(request, _safe(lambda: _catalogue(request).course_registry()))


@router.get(
    "/courses/{course_key}/map",
    operation_id="getCourseMap",
    dependencies=[SharedRequestConnection],
    response_model=CourseMapResponse,
    summary="Get the authenticated learner's safe course map",
)
def course_map(
    request: Request,
    course_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    progress: ProgressServiceDependency,
) -> CourseMapResponse:
    _safe(lambda: progress.assert_course_access(course_key))
    course = _safe(lambda: _catalogue(request).course_map(course_key))
    return progress.apply_to_course_map(course)


@router.get(
    "/lessons/{lesson_key}",
    operation_id="getLesson",
    dependencies=[SharedRequestConnection],
    response_model=LessonResponse,
    summary="Get an authenticated learner-safe lesson revision",
)
def lesson(
    request: Request,
    lesson_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    progress: ProgressServiceDependency,
    learner: EnrolledLearnerDependency,
) -> Response:
    # The free plan: only the first lesson of each unit.
    require_lesson(request, learner, lesson_key)
    result = _safe(lambda: _catalogue(request).lesson(lesson_key))
    _safe(lambda: progress.assert_course_access(result.course_key))
    # Access is checked above on every request; the body itself holds no learner data.
    return content_response(request, result)
