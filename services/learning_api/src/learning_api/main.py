"""FastAPI application factory for the core learning API."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from time import monotonic, perf_counter

import anyio
import psycopg
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

from . import __version__
from .ai_usage import router as ai_usage_router
from .config import REQUIRED_SCHEMA_REVISION, Settings
from .content_sync import ContentSyncError, verify_database_content
from .contracts import (
    ErrorDetail,
    ErrorEnvelope,
    HealthDependencies,
    HealthResponse,
    ReadinessDependencies,
    ReadinessResponse,
    ReleaseMetadata,
)
from .conventions import (
    RELEASE_SHA_HEADER,
    REQUEST_ID_HEADER,
    current_request_id,
    request_id_from,
)
from .course_catalogue import CourseCatalogue
from .db import close_pools, connect, open_pool, request_connection_scope
from .english_essay_live_worker import start_background_worker
from .error_reports import init_error_reports
from .identity import E2ETokenVerifier, SupabaseTokenVerifier, TokenVerifier
from .league import admin_router as league_admin_router
from .league import router as league_router
from .manual_payments import UPLOAD_BODY_LIMIT_BYTES, UPLOAD_PATHS
from .manual_payments import router as payments_router
from .mentoring import admin_router as mentoring_admin_router
from .mentoring import router as mentoring_router
from .observability import configure_logging
from .parent_accounts import router as parent_router
from .renewal_reminders import router as renewal_reminders_router
from .routers.admin import router as admin_router
from .routers.admin_analytics import router as admin_analytics_router
from .routers.content_assets import router as content_assets_router
from .routers.content_review import router as content_review_router
from .routers.courses import router as courses_router
from .routers.diagnostics import router as diagnostics_router
from .routers.engagement_preview import router as engagement_preview_router
from .routers.english import router as english_router
from .routers.english_words import router as english_words_router
from .routers.essay_job_preview import router as essay_job_preview_router
from .routers.gat import router as gat_router
from .routers.gat_preview import router as gat_preview_router
from .routers.identity import router as identity_router
from .routers.maths_mocks import router as maths_mocks_router
from .routers.practice import router as practice_router
from .routers.progress import router as progress_router
from .routers.progress_history import router as progress_history_router
from .routers.question_bank_browse import router as question_bank_browse_router
from .routers.question_reports import router as question_reports_router
from .routers.review_queue import router as review_queue_router
from .routers.tutor import admin_router as tutor_admin_router
from .routers.tutor import router as tutor_router
from .routers.tutor_evaluation import router as tutor_evaluation_router
from .study_reminders import router as study_reminders_router
from .try_lesson import router as try_lesson_router
from .waitlist import router as waitlist_router

LOGGER = logging.getLogger("learning_api")


def _protect_review_cache(request: Request, response) -> None:
    path = request.url.path
    if (
        path == "/api/v1/admin/content"
        or path.startswith("/api/v1/admin/content/")
        or path.startswith("/api/v1/admin/gat/")
        or path.startswith("/api/v1/gat/")
        or path.startswith("/api/v1/maths-mocks/")
        or path.startswith("/api/v1/test/gat")
        or path.startswith("/api/v1/try-lesson")
        or path.startswith("/api/v1/me/push-subscriptions")
        or path.startswith("/api/v1/test/engagement/")
        or path.startswith("/api/v1/test/essay-jobs/")
        or (
            path.startswith("/api/v1/admin/students/")
            and (path.endswith("/gat-progress") or "/deletion/" in path)
        )
    ):
        response.headers["Cache-Control"] = "private, no-store"


VALIDATION_FALLBACK_MESSAGE = "The request did not match the API contract."


def validation_message(errors) -> str:
    """A reason a person can act on. Clients show this; the full list stays in details."""
    for error in errors:
        # Our own validators raise ValueError with a sentence written for people.
        if error.get("type") == "value_error":
            return str(error.get("msg", "")).removeprefix("Value error, ") or VALIDATION_FALLBACK_MESSAGE
    for error in errors:
        location = [part for part in error.get("loc", ()) if isinstance(part, str) and part != "body"]
        if not location:
            continue
        label = location[-1].replace("_", " ")
        kind = error.get("type", "")
        limit = error.get("ctx") or {}
        if kind == "missing" or (kind == "string_too_short" and limit.get("min_length") == 1):
            return f"Fill in the {label}."
        if kind == "string_too_short":
            return f"The {label} is too short."
        if kind == "string_too_long":
            return f"The {label} is too long."
        if kind == "string_pattern_mismatch":
            return f"Check the {label}: it is not in the right format."
    return VALIDATION_FALLBACK_MESSAGE


def _error_response(
    request: Request,
    *,
    status_code: int,
    code: str,
    message: str,
    details: dict | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body = ErrorEnvelope(
        error=ErrorDetail(
            code=code,
            message=message,
            request_id=current_request_id(request),
            details=details,
        )
    )
    response = JSONResponse(
        status_code=status_code,
        content=body.model_dump(mode="json"),
        headers=headers,
    )
    _protect_review_cache(request, response)
    return response


class RequestConnectionMiddleware:
    """Commit the request's shared connection (db.RequestConnection) before the response goes out.

    Committing at ``http.response.start`` means a learner who gets an answer can rely on it
    being saved: the next request always sees it. If that commit fails the learner gets a 500
    instead of the response, as when a block's own COMMIT failed before. Background tasks run
    after the response and never see the shared connection.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        with request_connection_scope() as lender:
            replaced = False

            async def send_after_commit(message):
                nonlocal replaced
                if replaced:
                    return
                if message["type"] == "http.response.start" and not lender.closed:
                    try:
                        await self._finish(lender)
                    except Exception:
                        LOGGER.exception("request_connection_commit_failed")
                        replaced = True
                        response = _error_response(
                            Request(scope),
                            status_code=500,
                            code="internal_error",
                            message="The request could not be saved. Try again.",
                        )
                        await response(scope, receive, send)
                        return
                await send(message)

            try:
                await self.app(scope, receive, send_after_commit)
            finally:
                if not lender.closed:
                    try:
                        await self._finish(lender)
                    except Exception:
                        LOGGER.exception("request_connection_commit_failed")

    @staticmethod
    async def _finish(lender) -> None:
        if lender.holds_connection:
            await anyio.to_thread.run_sync(lender.finish)
        else:
            lender.closed = True


def create_app(
    settings: Settings | None = None,
    *,
    token_verifier: TokenVerifier | None = None,
) -> FastAPI:
    settings = settings or Settings.from_environment()
    configure_logging(level=settings.log_level, log_format=settings.log_format)
    # Off unless SENTRY_DSN is set. Reports are scrubbed of personal data (error_reports.py).
    if settings.environment != "test":
        init_error_reports(settings.environment, settings.release_sha)

    @asynccontextmanager
    async def lifespan(app):
        if settings.database_url:
            open_pool(settings.database_url)
        if settings.database_url and settings.environment != "test":
            verify_database_content(settings.database_url, app.state.course_catalogue)
        # Off by default. Refuses to start unless the flag, provider, key and database are set.
        essay_worker = start_background_worker(settings)
        app.state.essay_worker = essay_worker
        try:
            yield
        finally:
            if essay_worker is not None:
                essay_worker.stop()
            close_pools()

    application = FastAPI(
        lifespan=lifespan,
        title="ASEAN Academy Learning API",
        version=__version__,
        description=(
            "Versioned course and practice API. Lesson bodies remain draft placeholders "
            "until reviewed content and video assets are supplied."
        ),
        # The route map, admin routes included, is only public when docs are turned on.
        docs_url="/docs" if settings.api_docs_enabled else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.api_docs_enabled else None,
        responses={
            400: {"model": ErrorEnvelope},
            401: {"model": ErrorEnvelope},
            403: {"model": ErrorEnvelope},
            404: {"model": ErrorEnvelope},
            409: {"model": ErrorEnvelope},
            413: {"model": ErrorEnvelope},
            422: {"model": ErrorEnvelope},
            429: {"model": ErrorEnvelope},
            500: {"model": ErrorEnvelope},
        },
    )
    application.state.settings = settings
    application.state.started_at = datetime.now(UTC)
    application.state.token_verifier = token_verifier or (
        E2ETokenVerifier(settings.e2e_auth_secret)
        if settings.environment == "test" and settings.e2e_auth_secret
        else SupabaseTokenVerifier(
            settings.supabase_url,
            audience=settings.supabase_jwt_audience,
            anon_key=settings.supabase_anon_key,
        )
        if settings.supabase_url
        else None
    )
    application.state.course_catalogue = CourseCatalogue(
        settings.repository_root,
        allow_drafts=settings.allow_draft_content,
        mixed_islands_enabled=settings.mixed_islands_enabled,
    )
    # Innermost, so the shared connection commits before any outer middleware sends the response.
    application.add_middleware(RequestConnectionMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization", "Content-Type", "Idempotency-Key", "X-Request-ID", "X-Try-Lesson-Token"
        ],
        expose_headers=[
            REQUEST_ID_HEADER,
            RELEASE_SHA_HEADER,
            "RateLimit-Limit",
            "RateLimit-Remaining",
            "RateLimit-Reset",
            "Retry-After",
        ],
    )

    def _body_limit(path: str) -> int:
        # Payment screenshots and the QRIS image are the only large bodies.
        if path in UPLOAD_PATHS:
            return max(settings.max_request_body_bytes, UPLOAD_BODY_LIMIT_BYTES)
        return settings.max_request_body_bytes

    async def _read_body_within(request: Request, limit: int) -> bool:
        chunks: list[bytes] = []
        received = 0
        async for chunk in request.stream():
            received += len(chunk)
            if received > limit:
                return False
            chunks.append(chunk)
        # Starlette passes a body read here on to the route.
        request._body = b"".join(chunks)
        return True

    @application.middleware("http")
    async def request_context(request: Request, call_next):
        request.state.request_id = request_id_from(request.headers.get(REQUEST_ID_HEADER))
        started_at = perf_counter()
        limit = _body_limit(request.url.path)
        content_length = request.headers.get("content-length")
        too_large = bool(
            content_length and content_length.isdecimal() and int(content_length) > limit
        )
        if not too_large:
            # Content-Length can be absent (chunked) or wrong, so count what actually arrives and stop
            # reading past the limit. The bytes read are handed on to the route unchanged.
            too_large = not await _read_body_within(request, limit)
        if too_large:
            response = _error_response(
                request,
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                code="request_too_large",
                message="The request body is too large.",
                details={"max_bytes": limit},
            )
        else:
            response = await call_next(request)
        response.headers[REQUEST_ID_HEADER] = request.state.request_id
        response.headers[RELEASE_SHA_HEADER] = settings.release_sha
        _protect_review_cache(request, response)
        duration_ms = round((perf_counter() - started_at) * 1000, 2)
        log = LOGGER.warning if duration_ms >= settings.slow_request_ms else LOGGER.info
        log(
            "slow_request" if duration_ms >= settings.slow_request_ms else "request_complete",
            extra={
                "request_id": request.state.request_id,
                "http_method": request.method,
                "http_path": request.url.path,
                "http_status": response.status_code,
                "duration_ms": duration_ms,
                "release_sha": settings.release_sha,
                "deployment_id": settings.deployment_id,
            },
        )
        return response

    @application.exception_handler(ContentSyncError)
    async def content_error(request: Request, exc: ContentSyncError):
        return _error_response(
            request,
            status_code=503,
            code="content_out_of_sync",
            message="Learning content is awaiting a database import.",
        )

    @application.exception_handler(HTTPException)
    async def http_exception(request: Request, exc: HTTPException):
        if isinstance(exc.detail, dict):
            code = str(exc.detail.get("code", "http_error"))
            message = str(exc.detail.get("message", "The request could not be completed."))
            details = exc.detail.get("details")
        else:
            code = "http_error"
            message = str(exc.detail)
            details = None
        return _error_response(
            request,
            status_code=exc.status_code,
            code=code,
            message=message,
            details=details,
            headers=exc.headers,
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception(request: Request, exc: RequestValidationError):
        return _error_response(
            request,
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="validation_error",
            message=validation_message(exc.errors()),
            details={
                "fields": [
                    {key: value for key, value in error.items() if key not in {"ctx", "url"}}
                    for error in exc.errors()
                ]
            },
        )

    @application.exception_handler(Exception)
    async def unexpected_exception(request: Request, exc: Exception):
        LOGGER.exception(
            "unhandled_exception",
            extra={
                "request_id": current_request_id(request),
                "http_method": request.method,
                "http_path": request.url.path,
                "release_sha": settings.release_sha,
                "deployment_id": settings.deployment_id,
                "error_type": type(exc).__name__,
            },
            exc_info=exc,
        )
        return _error_response(
            request,
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="internal_error",
            message="The server could not complete the request.",
        )

    @application.get(
        "/api/v1/health",
        operation_id="getHealth",
        tags=["system"],
        response_model=HealthResponse,
        summary="Check learning API availability",
    )
    async def health(request: Request) -> HealthResponse:
        return HealthResponse(
            version=__version__,
            environment=settings.environment,
            request_id=current_request_id(request),
            release=ReleaseMetadata(
                sha=settings.release_sha,
                deployment_id=settings.deployment_id,
                required_schema_revision=REQUIRED_SCHEMA_REVISION,
            ),
            dependencies=HealthDependencies(
                tutor="enabled" if settings.tutor_enabled else "disabled"
            ),
        )

    # Render probes /ready every few seconds. The content check sends every content
    # digest (~0.3 MB) to the database, so a pass is reused for a few minutes; content
    # only changes when a deploy imports it. Schema and access checks still run every time,
    # and a failure is never reused.
    content_check = {"passed_until": 0.0}

    @application.get(
        "/api/v1/ready",
        operation_id="getReadiness",
        tags=["system"],
        response_model=ReadinessResponse,
        summary="Check database and schema readiness before receiving traffic",
    )
    def readiness(request: Request) -> ReadinessResponse:
        if not settings.database_url:
            dependencies = ReadinessDependencies(database="local", schema_status="local")
        else:
            try:
                with connect(
                    settings.database_url,
                    connect_timeout=5,
                    prepare_threshold=None,
                    row_factory=dict_row,
                ) as connection:
                    row = connection.execute(
                        """
                        select
                            exists (
                                select 1 from information_schema.columns
                                where table_schema = 'public'
                                  and table_name = 'profiles'
                                  and column_name = 'email'
                            )
                            and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'learner_lesson_section_progress'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'content_review_records'
                            ) and exists (
                                select 1
                                from pg_constraint constraints
                                join pg_class tables on tables.oid = constraints.conrelid
                                join pg_namespace schemas on schemas.oid = tables.relnamespace
                                where schemas.nspname = 'public'
                                  and tables.relname = 'content_review_records'
                                  and constraints.conname =
                                      'content_review_records_item_kind_check'
                                  and pg_get_constraintdef(constraints.oid)
                                      like '%english_checkpoint_form%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_assessment_form%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_essay_prompt%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_essay_rubric%'
                            ) and exists (
                                select 1
                                from pg_constraint constraints
                                join pg_class tables on tables.oid = constraints.conrelid
                                join pg_namespace schemas on schemas.oid = tables.relnamespace
                                where schemas.nspname = 'public'
                                  and tables.relname = 'content_lifecycle_requests'
                                  and constraints.conname =
                                      'content_lifecycle_requests_item_kind_check'
                                  and pg_get_constraintdef(constraints.oid)
                                      like '%english_checkpoint_form%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_assessment_form%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_essay_prompt%'
                                  and pg_get_constraintdef(constraints.oid) like '%english_essay_rubric%'
                            ) and exists (
                                select 1 from pg_enum e join pg_type t on t.oid=e.enumtypid
                                where t.typname='beta_audit_event_type'
                                and e.enumlabel='content_retirement_requested'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'api_rate_limit_counters'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'api_security_events'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'diagnostic_results'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'question_reports'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'account_deletion_records'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'tutor_usage_events'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'english_essay_calibration_gate_reports'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'english_essay_feedback_privacy_reviews'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'english_essay_feedback_release_events'
                            ) and exists (
                                select 1 from information_schema.tables
                                where table_schema = 'public'
                                  and table_name = 'english_essay_processing_consent_events'
                            ) and (
                                select count(*) = 7 and bool_and(
                                    not has_any_column_privilege('anon', tables.oid, 'SELECT')
                                    and not has_any_column_privilege('authenticated', tables.oid, 'SELECT')
                                ) from pg_class tables
                                join pg_namespace schemas on schemas.oid=tables.relnamespace
                                where schemas.nspname='public' and tables.relname in (
                                    'attempts', 'english_checkpoint_session_questions',
                                    'english_checkpoint_attempts', 'english_diagnostic_session_questions',
                                    'english_diagnostic_attempts', 'english_essay_provider_feedback',
                                    'english_essay_provider_feedback_attempts'
                                )
                            ) as schema_ready
                        """
                    ).fetchone()
            except psycopg.Error as exc:
                LOGGER.warning(
                    "readiness_database_failed",
                    extra={
                        "request_id": current_request_id(request),
                        "release_sha": settings.release_sha,
                        "deployment_id": settings.deployment_id,
                        "error_type": type(exc).__name__,
                    },
                )
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "database_unavailable",
                        "message": "The learning database is unavailable.",
                    },
                ) from exc
            if row is None or not row["schema_ready"]:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "database_schema_outdated",
                        "message": "The learning database schema is not ready.",
                    },
                )
            try:
                if monotonic() >= content_check["passed_until"]:
                    content_check["passed_until"] = 0.0
                    verify_database_content(
                        settings.database_url, application.state.course_catalogue
                    )
                    content_check["passed_until"] = (
                        monotonic() + settings.readiness_content_cache_seconds
                    )
            except ContentSyncError as exc:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "content_out_of_sync",
                        "message": "Learning content is awaiting a database import.",
                    },
                ) from exc
            except psycopg.Error as exc:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "database_unavailable",
                        "message": "The learning database is unavailable.",
                    },
                ) from exc
            dependencies = ReadinessDependencies(
                database="ready", schema_status="current", content_status="current"
            )
        return ReadinessResponse(
            version=__version__,
            environment=settings.environment,
            request_id=current_request_id(request),
            release=ReleaseMetadata(
                sha=settings.release_sha,
                deployment_id=settings.deployment_id,
                required_schema_revision=REQUIRED_SCHEMA_REVISION,
            ),
            dependencies=dependencies,
        )

    @application.get("/api/v1/_error-contract", include_in_schema=False)
    async def error_contract() -> None:
        raise HTTPException(
            status_code=status.HTTP_418_IM_A_TEAPOT,
            detail={"code": "contract_test", "message": "Error contract test."},
        )

    @application.get("/api/v1/_unexpected-error-contract", include_in_schema=False)
    async def unexpected_error_contract() -> None:
        raise RuntimeError("private failure detail")

    application.include_router(maths_mocks_router)
    application.include_router(gat_router)
    application.include_router(gat_preview_router)
    application.include_router(engagement_preview_router)
    application.include_router(essay_job_preview_router)
    application.include_router(identity_router)
    application.include_router(admin_router)
    application.include_router(admin_analytics_router)
    application.include_router(content_review_router)
    application.include_router(content_assets_router)
    application.include_router(courses_router)
    application.include_router(english_router)
    application.include_router(english_words_router)
    application.include_router(diagnostics_router)
    application.include_router(practice_router)
    application.include_router(progress_router)
    application.include_router(progress_history_router)
    application.include_router(question_bank_browse_router)
    application.include_router(question_reports_router)
    application.include_router(review_queue_router)
    application.include_router(tutor_router)
    application.include_router(tutor_admin_router)
    application.include_router(tutor_evaluation_router)
    application.include_router(waitlist_router)
    application.include_router(try_lesson_router)
    application.include_router(study_reminders_router)
    application.include_router(parent_router)
    application.include_router(mentoring_router)
    application.include_router(mentoring_admin_router)
    application.include_router(payments_router)
    application.include_router(renewal_reminders_router)
    application.include_router(league_router)
    application.include_router(league_admin_router)
    application.include_router(ai_usage_router)

    return application


app = create_app()
