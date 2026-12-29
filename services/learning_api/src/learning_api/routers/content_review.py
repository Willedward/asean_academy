"""Protected content review, preview, and release-request endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Query, Request, status

from ..content_review import (
    bulk_reviewer_preview,
    list_review_queue,
    record_bulk_reviews,
    record_review,
    request_bulk_publication,
    request_lifecycle,
    reviewer_preview,
    route_release_manifest,
    student_preview,
)
from ..content_review_contracts import (
    BatchProgress,
    BulkContentReviewerPreviewResponse,
    BulkContentReviewPreviewRequest,
    BulkContentReviewRequest,
    BulkContentReviewResponse,
    BulkPublicationRequest,
    BulkPublicationResponse,
    ContentKind,
    ContentLifecycleRequestResponse,
    ContentReviewerPreviewResponse,
    ContentReviewQueueResponse,
    ContentReviewRecordResponse,
    ContentStudentPreviewResponse,
    CreateLifecycleRequest,
    RecordContentReviewRequest,
    ReviewState,
    RouteReleaseManifestResponse,
)
from ..conventions import current_request_id
from ..dependencies import (
    AcademicAdminLearnerDependency,
    AdminAnalyticsRepositoryDependency,
    AdminLearnerDependency,
    AdminWriteRateLimitDependency,
    ContentReviewWriteRateLimitDependency,
)
from .admin import _safe

LOGGER = logging.getLogger("learning_api.admin.content")
# Synchronous handlers run validation and psycopg work in FastAPI's worker pool,
# leaving the event loop available for health checks and other requests.
router = APIRouter(prefix="/api/v1/admin/content", tags=["admin", "content-review"])


@router.get(
    "",
    operation_id="listContentReviewQueue",
    response_model=ContentReviewQueueResponse,
    summary="List deployed content and its latest review decisions",
)
def review_queue(
    request: Request,
    administrator: AdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    kind: ContentKind | None = None,
    source_status: str | None = Query(default=None, pattern="^(planned|draft|reviewed|published|retired)$"),
    review_state: ReviewState | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=100),
    batch_id: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    unit_key: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    route_key: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    batch_progress: BatchProgress | None = None,
    limit: int = Query(default=25, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
) -> ContentReviewQueueResponse:
    del administrator
    return _safe(
        lambda: list_review_queue(
            repository,
            request.app.state.course_catalogue,
            kind=kind,
            source_status=source_status,
            review_state=review_state,
            search=search,
            limit=limit,
            offset=offset,
            batch_id=batch_id,
            unit_key=unit_key,
            route_key=route_key,
            batch_progress=batch_progress,
        )
    )


@router.get(
    "/corrections",
    operation_id="exportContentReviewCorrections",
    response_model=ContentReviewQueueResponse,
    summary="Export the current requested corrections for repository authoring",
)
def correction_queue(
    request: Request,
    administrator: AdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    kind: ContentKind | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=100),
    batch_id: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    unit_key: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    route_key: str | None = Query(default=None, pattern=r"^[a-z0-9-]+$"),
    limit: int = Query(default=250, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
) -> ContentReviewQueueResponse:
    """Return only deployed fingerprints whose latest review requests changes."""
    del administrator
    return _safe(
        lambda: list_review_queue(
            repository=repository,
            catalogue=request.app.state.course_catalogue,
            kind=kind,
            source_status=None,
            review_state="changes_requested",
            search=search,
            limit=limit,
            offset=offset,
            batch_id=batch_id,
            unit_key=unit_key,
            route_key=route_key,
        )
    )


@router.get(
    "/release-manifest",
    operation_id="getContentRouteReleaseManifest",
    response_model=RouteReleaseManifestResponse,
    summary="Build fail-closed release evidence for a fixed content route",
)
def release_manifest(
    request: Request,
    administrator: AdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    route_key: str = Query(pattern=r"^[a-z0-9-]+$"),
) -> RouteReleaseManifestResponse:
    del administrator
    return _safe(
        lambda: route_release_manifest(
            repository,
            request.app.state.course_catalogue,
            route_key=route_key,
        )
    )


@router.post(
    "/bulk-review-preview",
    operation_id="previewBulkContentForReview",
    response_model=BulkContentReviewerPreviewResponse,
    summary="Preview an exact batch, unit or route selection in one review session",
)
def preview_bulk_content_for_review(
    body: BulkContentReviewPreviewRequest,
    request: Request,
    administrator: AdminLearnerDependency,
) -> BulkContentReviewerPreviewResponse:
    del administrator
    return _safe(
        lambda: bulk_reviewer_preview(request.app.state.course_catalogue, body)
    )


@router.post(
    "/bulk-reviews",
    operation_id="recordBulkContentReview",
    response_model=BulkContentReviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Append one review decision for every selected content fingerprint",
)
def review_bulk_content(
    body: BulkContentReviewRequest,
    request: Request,
    administrator: AdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    _rate_limit: ContentReviewWriteRateLimitDependency,
) -> BulkContentReviewResponse:
    result = _safe(
        lambda: record_bulk_reviews(
            repository,
            request.app.state.course_catalogue,
            administrator,
            body,
            current_request_id(request),
        )
    )
    LOGGER.info(
        "bulk_content_review_recorded",
        extra={
            "request_id": current_request_id(request),
            "scope": body.scope,
            "scope_key": body.scope_key,
            "recorded_count": result["recorded_count"],
            "dimension": body.dimension,
            "decision": body.decision,
        },
    )
    return result


@router.post(
    "/bulk-publication-requests",
    operation_id="requestBulkContentPublication",
    response_model=BulkPublicationResponse,
    summary="Count, then request publication of, everything both reviewers approved",
)
def bulk_publication_request(
    body: BulkPublicationRequest,
    request: Request,
    administrator: AcademicAdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    _rate_limit: AdminWriteRateLimitDependency,
) -> BulkPublicationResponse:
    result = _safe(
        lambda: request_bulk_publication(
            repository,
            request.app.state.course_catalogue,
            administrator,
            body,
            current_request_id(request),
        )
    )
    LOGGER.info(
        "bulk_content_publication_requested",
        extra={
            "request_id": current_request_id(request),
            "recorded": result["recorded"],
            "total": result["total"],
        },
    )
    return result


@router.get(
    "/{kind}/{stable_key}/preview",
    operation_id="previewContentAsStudent",
    response_model=ContentStudentPreviewResponse,
    summary="Preview public content without private answers or locked feedback",
)
def preview_content(
    kind: ContentKind,
    stable_key: str,
    request: Request,
    administrator: AdminLearnerDependency,
) -> ContentStudentPreviewResponse:
    del administrator
    return _safe(
        lambda: student_preview(request.app.state.course_catalogue, kind, stable_key)
    )


@router.get(
    "/{kind}/{stable_key}/review-preview",
    operation_id="previewContentForReview",
    response_model=ContentReviewerPreviewResponse,
    summary="Preview protected authoring content with answers and feedback",
)
def preview_content_for_review(
    kind: ContentKind,
    stable_key: str,
    request: Request,
    administrator: AdminLearnerDependency,
) -> ContentReviewerPreviewResponse:
    del administrator
    return _safe(
        lambda: reviewer_preview(request.app.state.course_catalogue, kind, stable_key)
    )


@router.post(
    "/{kind}/{stable_key}/reviews",
    operation_id="recordContentReview",
    response_model=ContentReviewRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Append a Mathematics or editorial review decision",
)
def review_content(
    kind: ContentKind,
    stable_key: str,
    body: RecordContentReviewRequest,
    request: Request,
    administrator: AdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    _rate_limit: ContentReviewWriteRateLimitDependency,
) -> ContentReviewRecordResponse:
    result = _safe(
        lambda: record_review(
            repository,
            request.app.state.course_catalogue,
            administrator,
            kind,
            stable_key,
            body,
            current_request_id(request),
        )
    )
    LOGGER.info(
        "content_review_recorded",
        extra={
            "request_id": current_request_id(request),
            "content_kind": kind,
            "stable_key": stable_key,
            "dimension": body.dimension,
            "decision": body.decision,
        },
    )
    return result


@router.post(
    "/{kind}/{stable_key}/lifecycle-requests",
    operation_id="requestContentLifecycleChange",
    response_model=ContentLifecycleRequestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Request a Git-authored publication or retirement release",
)
def lifecycle_request(
    kind: ContentKind,
    stable_key: str,
    body: CreateLifecycleRequest,
    request: Request,
    administrator: AcademicAdminLearnerDependency,
    repository: AdminAnalyticsRepositoryDependency,
    _rate_limit: AdminWriteRateLimitDependency,
) -> ContentLifecycleRequestResponse:
    result = _safe(
        lambda: request_lifecycle(
            repository,
            request.app.state.course_catalogue,
            administrator,
            kind,
            stable_key,
            body,
            current_request_id(request),
        )
    )
    LOGGER.info(
        "content_lifecycle_requested",
        extra={
            "request_id": current_request_id(request),
            "content_kind": kind,
            "stable_key": stable_key,
            "action": body.action,
        },
    )
    return result
