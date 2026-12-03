"""Authenticated learner view of the Mathematics spaced-review queue."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from ..course_catalogue import CatalogueError
from ..dependencies import ReviewQueueServiceDependency
from ..review_queue import DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, ReviewQueueError
from ..review_queue_contracts import ReviewQueueResponse, ReviewQueueState

# A synchronous handler runs its database read in FastAPI's worker pool,
# leaving the event loop available for health checks and other requests.
router = APIRouter(prefix="/api/v1", tags=["review queue"])


@router.get(
    "/review-queue",
    operation_id="getReviewQueue",
    response_model=ReviewQueueResponse,
    summary="List the learner's due, scheduled or cleared Mathematics review questions",
)
def review_queue(
    service: ReviewQueueServiceDependency,
    course_key: Annotated[
        str | None, Query(pattern=r"^[a-z0-9-]+$", max_length=120)
    ] = None,
    state: Annotated[ReviewQueueState | None, Query()] = None,
    cursor: Annotated[str | None, Query(min_length=1, max_length=400)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
) -> ReviewQueueResponse:
    try:
        return service.queue(
            course_key=course_key, state=state, cursor=cursor, limit=limit
        )
    except (ReviewQueueError, CatalogueError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
