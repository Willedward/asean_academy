"""Authenticated request-scoped service composition shared across API routers."""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, datetime
from typing import Annotated

import psycopg
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .abuse import (
    POLICIES,
    InMemoryRateLimiter,
    PostgresRateLimiter,
    RateLimiter,
    client_ip,
    decision_headers,
    opaque_subject,
)
from .account_deletion_repository import PostgresAccountDeletionRepository
from .admin_analytics_repository import PostgresAdminAnalyticsRepository
from .admin_repository import PostgresBetaOperationsRepository
from .ai_spend_alerts import AiSpendAlerts
from .conventions import current_request_id
from .db import share_request_connection
from .diagnostic_repository import PostgresDiagnosticRepository
from .english_diagnostic_repository import (
    InMemoryEnglishDiagnosticRepository,
    PostgresEnglishDiagnosticRepository,
)
from .english_diagnostic_service import EnglishDiagnosticService
from .english_essay_allowance import (
    EssayFeedbackLimits,
    InMemoryEssayFeedbackAllowanceRepository,
    PostgresEssayFeedbackAllowanceRepository,
)
from .english_essay_allowance_service import EnglishEssayFeedbackAllowanceService
from .english_essay_release_repository import (
    InMemoryEnglishEssayReleaseRepository,
    PostgresEnglishEssayReleaseRepository,
)
from .english_essay_repository import (
    InMemoryEnglishEssayRepository,
    PostgresEnglishEssayRepository,
)
from .english_essay_service import EnglishEssayService
from .english_learning_repository import (
    InMemoryEnglishLearningRepository,
    PostgresEnglishLearningRepository,
)
from .english_learning_service import EnglishLearningService
from .english_words_repository import InMemoryWordProgressRepository, PostgresWordProgressRepository
from .english_words_service import EnglishWordsService
from .essay_calibration_marking import PostgresEssayCalibrationMarkingRepository
from .essay_feedback_judging import PostgresEssayFeedbackJudgingRepository
from .guardian_consent import parent_turned_off
from .identity import AuthenticatedLearner, AuthenticationError
from .identity_repository import IdentityError, PostgresIdentityRepository
from .learner_clock import PostgresLearnerClock, SystemLearnerClock
from .learner_preferences_repository import PostgresLearnerPreferencesRepository
from .paid_access import (
    FREE_WORKED_SOLUTIONS_PER_WEEK,
    AccessView,
    WorkedSolutionLimit,
    learner_access,
    plan_includes,
    week_window,
)
from .practice_service import PracticeService
from .progress_repository import PostgresProgressRepository, SQLiteProgressRepository
from .progress_service import ProgressService
from .question_bank_browse import (
    LocalQuestionBankRepository,
    PostgresQuestionBankRepository,
    QuestionBankService,
)
from .question_report_repository import PostgresQuestionReportRepository
from .review_queue import ReviewQueueService
from .review_queue_repository import PostgresReviewQueueRepository
from .tutor_moderation import moderator_for
from .tutor_provider import provider_for
from .tutor_repository import PostgresTutorRepository, TutorLimits, TutorRepository
from .tutor_routing import (
    TutorModelRouter,
    TutorModelTarget,
    TutorRoutingPolicy,
    configured_routing_mode,
    resolve_routing_mode,
)
from .tutor_service import TutorService

bearer = HTTPBearer(auto_error=False)

# A route dependency for hot learner routes: their repository blocks share one connection and
# one transaction (db.RequestConnection). Listed in the route's ``dependencies=``, so it runs
# before the route's other dependencies.
SharedRequestConnection = Depends(share_request_connection)
LOGGER = logging.getLogger("learning_api.abuse")


def current_learner(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthenticatedLearner:
    settings = request.app.state.settings
    if credentials is not None:
        verifier = request.app.state.token_verifier
        if verifier is None:
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "authentication_not_configured",
                    "message": "Supabase authentication is not configured on this API.",
                },
            )
        try:
            return verifier.verify(credentials.credentials)
        except AuthenticationError as exc:
            raise HTTPException(
                status_code=exc.status,
                detail={"code": exc.code, "message": str(exc)},
            ) from exc
    if settings.development_learner_id is not None:
        return AuthenticatedLearner(
            learner_id=settings.development_learner_id,
            role="student",
            source="development",
        )
    raise HTTPException(
        status_code=401,
        detail={
            "code": "authentication_required",
            "message": "Supply a valid Supabase access token.",
        },
        headers={"WWW-Authenticate": "Bearer"},
    )


LearnerDependency = Annotated[AuthenticatedLearner, Depends(current_learner)]


def identity_repository(request: Request) -> PostgresIdentityRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "onboarding_not_configured",
                "message": "Invitation onboarding requires the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "identity_repository", None)
    if repository is None:
        repository = PostgresIdentityRepository(settings.database_url)
        request.app.state.identity_repository = repository
    return repository


IdentityRepositoryDependency = Annotated[PostgresIdentityRepository, Depends(identity_repository)]


def learner_preferences_repository(request: Request) -> PostgresLearnerPreferencesRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "learner_preferences_not_configured",
                "message": "Learner preferences require the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "learner_preferences_repository", None)
    if repository is None:
        repository = PostgresLearnerPreferencesRepository(
            settings.database_url, settings.learner_timezone
        )
        request.app.state.learner_preferences_repository = repository
    return repository


LearnerPreferencesRepositoryDependency = Annotated[
    PostgresLearnerPreferencesRepository, Depends(learner_preferences_repository)
]


def learner_clock(request: Request):
    """The server clock for learner pages: PostgreSQL's when configured, else the process's."""

    provider = getattr(request.app.state, "learner_clock", None)
    if provider is None:
        settings = request.app.state.settings
        provider = (
            PostgresLearnerClock(settings.database_url, settings.learner_timezone)
            if settings.database_url
            else SystemLearnerClock(settings.learner_timezone)
        )
        request.app.state.learner_clock = provider
    return provider


LearnerClockDependency = Annotated[
    PostgresLearnerClock | SystemLearnerClock, Depends(learner_clock)
]


def beta_operations_repository(request: Request) -> PostgresBetaOperationsRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "beta_operations_not_configured",
                "message": "Beta operations require the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "beta_operations_repository", None)
    if repository is None:
        repository = PostgresBetaOperationsRepository(settings.database_url)
        request.app.state.beta_operations_repository = repository
    return repository


BetaOperationsRepositoryDependency = Annotated[
    PostgresBetaOperationsRepository, Depends(beta_operations_repository)
]


def account_deletion_repository(request: Request) -> PostgresAccountDeletionRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "account_deletion_not_configured",
                "message": "Account deletion requires the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "account_deletion_repository", None)
    if repository is None:
        repository = PostgresAccountDeletionRepository(
            settings.database_url,
            settings.abuse_hash_secret,
        )
        request.app.state.account_deletion_repository = repository
    return repository


AccountDeletionRepositoryDependency = Annotated[
    PostgresAccountDeletionRepository, Depends(account_deletion_repository)
]


def admin_analytics_repository(request: Request) -> PostgresAdminAnalyticsRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "admin_analytics_not_configured",
                "message": "Administrator analytics require the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "admin_analytics_repository", None)
    if repository is None:
        repository = PostgresAdminAnalyticsRepository(settings.database_url)
        request.app.state.admin_analytics_repository = repository
    return repository


AdminAnalyticsRepositoryDependency = Annotated[
    PostgresAdminAnalyticsRepository, Depends(admin_analytics_repository)
]


def diagnostic_repository(request: Request) -> PostgresDiagnosticRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "diagnostics_not_configured",
                "message": "Diagnostics require the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "diagnostic_repository", None)
    if repository is None:
        repository = PostgresDiagnosticRepository(settings.database_url)
        request.app.state.diagnostic_repository = repository
    return repository


DiagnosticRepositoryDependency = Annotated[
    PostgresDiagnosticRepository, Depends(diagnostic_repository)
]


def question_report_repository(request: Request) -> PostgresQuestionReportRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "question_reports_not_configured",
                "message": "Question reports require the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "question_report_repository", None)
    if repository is None:
        repository = PostgresQuestionReportRepository(settings.database_url)
        request.app.state.question_report_repository = repository
    return repository


def essay_calibration_marking_repository(
    request: Request,
) -> PostgresEssayCalibrationMarkingRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "essay_marking_not_configured",
                "message": "Essay marking requires the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "essay_calibration_marking_repository", None)
    if repository is None:
        repository = PostgresEssayCalibrationMarkingRepository(settings.database_url)
        request.app.state.essay_calibration_marking_repository = repository
    return repository


EssayCalibrationMarkingRepositoryDependency = Annotated[
    PostgresEssayCalibrationMarkingRepository, Depends(essay_calibration_marking_repository)
]


def essay_feedback_judging_repository(
    request: Request,
) -> PostgresEssayFeedbackJudgingRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "feedback_judging_not_configured",
                "message": "Feedback judging requires the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "essay_feedback_judging_repository", None)
    if repository is None:
        repository = PostgresEssayFeedbackJudgingRepository(settings.database_url)
        request.app.state.essay_feedback_judging_repository = repository
    return repository


EssayFeedbackJudgingRepositoryDependency = Annotated[
    PostgresEssayFeedbackJudgingRepository, Depends(essay_feedback_judging_repository)
]


QuestionReportRepositoryDependency = Annotated[
    PostgresQuestionReportRepository, Depends(question_report_repository)
]


def admin_learner(
    learner: LearnerDependency,
    repository: BetaOperationsRepositoryDependency,
) -> AuthenticatedLearner:
    role = repository.role_for(learner.learner_id)
    if role not in {"content_admin", "academic_admin"}:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "administrator_required",
                "message": "An authorized academy administrator is required.",
            },
        )
    return replace(learner, role=role)


AdminLearnerDependency = Annotated[AuthenticatedLearner, Depends(admin_learner)]


def academic_admin_learner(
    administrator: AdminLearnerDependency,
) -> AuthenticatedLearner:
    if administrator.role != "academic_admin":
        raise HTTPException(
            status_code=403,
            detail={
                "code": "academic_administrator_required",
                "message": "An academic administrator is required.",
            },
        )
    return administrator


AcademicAdminLearnerDependency = Annotated[AuthenticatedLearner, Depends(academic_admin_learner)]


def enrolled_learner(
    request: Request,
    learner: LearnerDependency,
) -> AuthenticatedLearner:
    if learner.source == "development" or not request.app.state.settings.database_url:
        return learner
    try:
        current = identity_repository(request).current_learner(learner)
    except IdentityError as exc:
        raise HTTPException(
            status_code=exc.status,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
    # The database role, kept for this request so the services below need no second lookup.
    request.state.database_role = current["profile"]["role"]
    if not any(item["status"] == "active" for item in current["enrolments"]):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "active_enrolment_required",
                "message": "An active course enrolment is required.",
            },
        )
    settings = request.app.state.settings
    # The paywall. Off by default, and then nothing here changes.
    if not settings.paid_access_enabled:
        return learner
    access = learner_access(
        settings.database_url, learner.learner_id, current["profile"]["role"], settings.learner_timezone
    )
    # Kept for this request, so plan_allows below needs no second lookup.
    request.state.learner_access = access
    # A student with no grant is on the free plan: let in, limited by plan_allows (free_plan_rules below).
    if not access.allowed:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "subscription_required",
                "message": "Ask your parent to subscribe to keep learning.",
            },
        )
    return learner


EnrolledLearnerDependency = Annotated[AuthenticatedLearner, Depends(enrolled_learner)]


def current_plan(request: Request, learner: AuthenticatedLearner) -> AccessView | None:
    """The learner's access with the paywall on, or None when plans do not apply (paywall off, development
    learners, no database). Call it after enrolled_learner has run for this request."""
    settings = request.app.state.settings
    if not settings.paid_access_enabled or learner.source == "development" or not settings.database_url:
        return None
    access = getattr(request.state, "learner_access", None)
    if access is None:
        # enrolled_learner did not run: look it up without the staff exception, which needs the role.
        access = learner_access(settings.database_url, learner.learner_id, None, settings.learner_timezone)
    return access


def plan_allows(request: Request, learner: AuthenticatedLearner, feature: str) -> bool:
    """Whether the learner's plan includes a feature: an AI feature (tutor, lesson_chat, essay_feedback) or a part
    of the course beyond the free plan (paid_access.COURSE_FEATURES).

    Always true while the paywall is off. Call it after enrolled_learner has run for this request.
    """
    access = current_plan(request, learner)
    return access is None or plan_includes(access.plan, feature)


def plan_upgrade_required(feature: str) -> HTTPException:
    return HTTPException(
        status_code=403,
        detail={
            "code": "plan_upgrade_required",
            "message": "This is part of the full course. Ask your parent to choose a plan.",
            "details": {"feature": feature},
        },
    )


def require_plan(request: Request, learner: AuthenticatedLearner, feature: str) -> None:
    if not plan_allows(request, learner, feature):
        raise plan_upgrade_required(feature)


def plan_feature(feature: str):
    """A route dependency: 403 plan_upgrade_required unless the learner's plan includes `feature`."""

    def check(request: Request, learner: EnrolledLearnerDependency) -> None:
        require_plan(request, learner, feature)

    return Depends(check)


def lesson_allowed(request: Request, learner: AuthenticatedLearner, lesson_key: str) -> bool:
    """Free plan: only the first lesson of each unit (and its practice). Unknown keys pass, so the catalogue
    gives its own 404."""
    if plan_allows(request, learner, "all_lessons"):
        return True
    return request.app.state.course_catalogue.lesson_is_free(lesson_key)


def require_lesson(request: Request, learner: AuthenticatedLearner, lesson_key: str) -> None:
    if not lesson_allowed(request, learner, lesson_key):
        raise plan_upgrade_required("all_lessons")


def plan_lesson(request: Request, lesson_key: str, learner: EnrolledLearnerDependency) -> None:
    """A route dependency for /lessons/{lesson_key}/...: the free plan's first-lesson-of-each-unit rule."""
    require_lesson(request, learner, lesson_key)


PlanLesson = Depends(plan_lesson)


def worked_solution_limit(request: Request, learner: AuthenticatedLearner) -> WorkedSolutionLimit | None:
    """The free plan's weekly worked-solution limit for this learner, or None when unlimited."""
    if plan_allows(request, learner, "unlimited_worked_solutions"):
        return None
    start, end = week_window(datetime.now(UTC), request.app.state.settings.learner_timezone)
    return WorkedSolutionLimit(FREE_WORKED_SOLUTIONS_PER_WEEK, start, end)


def progress_repository(request: Request):
    repository = getattr(request.app.state, "progress_repository", None)
    if repository is None:
        settings = request.app.state.settings
        if settings.database_url:
            repository = PostgresProgressRepository(settings.database_url)
        else:
            database = settings.practice_database or (
                settings.repository_root / ".local" / "practice.sqlite3"
            )
            repository = SQLiteProgressRepository(database)
        request.app.state.progress_repository = repository
    return repository


STAFF_ROLES = frozenset({"content_admin", "academic_admin"})


def staff_unlock_all(request: Request, learner: EnrolledLearnerDependency) -> bool:
    """Staff see every island, lesson, checkpoint and mock open, to check the course.

    Only the database role enrolled_learner read (it runs first, as a dependency here)
    counts; nothing the browser sends does.
    Without that lookup (development learner, no database) everything stays locked.
    """
    return getattr(request.state, "database_role", None) in STAFF_ROLES


StaffUnlockAllDependency = Annotated[bool, Depends(staff_unlock_all)]


def progress_service(
    request: Request,
    learner: EnrolledLearnerDependency,
    unlock_all: StaffUnlockAllDependency,
) -> ProgressService:
    return ProgressService(
        request.app.state.course_catalogue,
        progress_repository(request),
        learner.learner_id,
        unlock_all=unlock_all,
    )


ProgressServiceDependency = Annotated[ProgressService, Depends(progress_service)]


def review_queue_repository(request: Request) -> PostgresReviewQueueRepository:
    settings = request.app.state.settings
    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "review_queue_not_configured",
                "message": "The review queue requires the PostgreSQL database.",
            },
        )
    repository = getattr(request.app.state, "review_queue_repository", None)
    if repository is None:
        repository = PostgresReviewQueueRepository(settings.database_url)
        request.app.state.review_queue_repository = repository
    return repository


ReviewQueueRepositoryDependency = Annotated[
    PostgresReviewQueueRepository, Depends(review_queue_repository)
]


def review_queue_service(
    request: Request,
    learner: EnrolledLearnerDependency,
    repository: ReviewQueueRepositoryDependency,
) -> ReviewQueueService:
    return ReviewQueueService(
        request.app.state.course_catalogue,
        repository,
        learner.learner_id,
        timezone=request.app.state.settings.learner_timezone,
    )


ReviewQueueServiceDependency = Annotated[ReviewQueueService, Depends(review_queue_service)]


def practice_service(
    request: Request,
    progress: ProgressServiceDependency,
) -> PracticeService:
    settings = request.app.state.settings
    database = settings.practice_database or (
        settings.repository_root / ".local" / "practice.sqlite3"
    )
    return PracticeService(
        settings.repository_root,
        database,
        request.app.state.course_catalogue,
        progress,
        allow_drafts=settings.allow_draft_content,
        database_url=settings.database_url,
    )


PracticeServiceDependency = Annotated[PracticeService, Depends(practice_service)]


def question_bank_repository(request: Request):
    repository = getattr(request.app.state, "question_bank_repository", None)
    if repository is None:
        settings = request.app.state.settings
        if settings.database_url:
            repository = PostgresQuestionBankRepository(settings.database_url)
        else:
            repository = LocalQuestionBankRepository(
                settings.practice_database
                or settings.repository_root / ".local" / "practice.sqlite3"
            )
        request.app.state.question_bank_repository = repository
    return repository


def question_bank_service(
    request: Request,
    learner: EnrolledLearnerDependency,
    practice: PracticeServiceDependency,
) -> QuestionBankService:
    return QuestionBankService(
        request.app.state.course_catalogue,
        question_bank_repository(request),
        learner.learner_id,
        servable_keys=set(practice.engine.questions),
        active_course_keys=practice.progress.repository.active_course_keys(learner.learner_id),
        all_lessons=plan_allows(request, learner, "all_lessons"),
    )


QuestionBankServiceDependency = Annotated[QuestionBankService, Depends(question_bank_service)]



def english_learning_repository(request: Request):
    repository = getattr(request.app.state, "english_learning_repository", None)
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresEnglishLearningRepository(settings.database_url)
            if settings.database_url
            else InMemoryEnglishLearningRepository()
        )
        request.app.state.english_learning_repository = repository
    return repository


def english_learning_service(
    request: Request,
    learner: EnrolledLearnerDependency,
    unlock_all: StaffUnlockAllDependency,
) -> EnglishLearningService:
    return EnglishLearningService(
        request.app.state.course_catalogue,
        english_learning_repository(request),
        learner.learner_id,
        allow_drafts=request.app.state.settings.allow_draft_content,
        unlock_all=unlock_all,
    )


EnglishLearningServiceDependency = Annotated[
    EnglishLearningService, Depends(english_learning_service)
]


def english_words_repository(request: Request):
    repository = getattr(request.app.state, "english_words_repository", None)
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresWordProgressRepository(settings.database_url, settings.learner_timezone)
            if settings.database_url
            else InMemoryWordProgressRepository(timezone=settings.learner_timezone)
        )
        request.app.state.english_words_repository = repository
    return repository


def english_words_service(
    request: Request,
    learner: EnrolledLearnerDependency,
) -> EnglishWordsService:
    return EnglishWordsService(
        request.app.state.course_catalogue,
        english_words_repository(request),
        learner.learner_id,
        allow_drafts=request.app.state.settings.allow_draft_content,
    )


EnglishWordsServiceDependency = Annotated[EnglishWordsService, Depends(english_words_service)]


def english_essay_repository(request: Request):
    repository = getattr(request.app.state, "english_essay_repository", None)
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresEnglishEssayRepository(settings.database_url)
            if settings.database_url
            else InMemoryEnglishEssayRepository()
        )
        request.app.state.english_essay_repository = repository
    return repository


def english_essay_service(
    request: Request,
    learner: EnrolledLearnerDependency,
) -> EnglishEssayService:
    return EnglishEssayService(
        request.app.state.settings.repository_root,
        english_essay_repository(request),
        learner.learner_id,
        allow_drafts=request.app.state.settings.allow_draft_content,
    )


EnglishEssayServiceDependency = Annotated[
    EnglishEssayService, Depends(english_essay_service)
]


def english_essay_release_repository(request: Request):
    repository = getattr(request.app.state, "english_essay_release_repository", None)
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresEnglishEssayReleaseRepository(settings.database_url)
            if settings.database_url
            else InMemoryEnglishEssayReleaseRepository()
        )
        request.app.state.english_essay_release_repository = repository
    return repository


EnglishEssayReleaseRepositoryDependency = Annotated[
    object, Depends(english_essay_release_repository)
]


def english_essay_feedback_allowance_repository(request: Request):
    repository = getattr(
        request.app.state, "english_essay_feedback_allowance_repository", None
    )
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresEssayFeedbackAllowanceRepository(
                settings.database_url, spend_alerts=AiSpendAlerts.from_settings(settings)
            )
            if settings.database_url
            else InMemoryEssayFeedbackAllowanceRepository(
                english_essay_repository(request)
            )
        )
        request.app.state.english_essay_feedback_allowance_repository = repository
    return repository


def english_essay_feedback_allowance_service(
    request: Request,
    learner: EnrolledLearnerDependency,
) -> EnglishEssayFeedbackAllowanceService:
    settings = request.app.state.settings
    release_repository = english_essay_release_repository(request)
    release = release_repository.evidence(
        settings.english_essay_provider_name,
        settings.english_essay_model_name,
        settings.english_essay_provider_policy_version,
        environment_enabled=settings.english_essay_feedback_enabled,
    )
    has_consent = release_repository.has_active_consent(
        learner.learner_id,
        settings.english_essay_consent_policy_version,
    )
    return EnglishEssayFeedbackAllowanceService(
        english_essay_feedback_allowance_repository(request),
        learner.learner_id,
        EssayFeedbackLimits(
            # Essay feedback comes only with the Practice + AI Tutor plan (always, while the paywall is off).
            enabled=release["live_provider_available"] and has_consent
            and plan_allows(request, learner, "essay_feedback"),
            monthly_feedback=settings.english_essay_monthly_feedback_limit,
            monthly_cost_micros_sgd=(
                settings.english_essay_monthly_cost_limit_micros_sgd
            ),
            academy_monthly_cost_micros_sgd=(
                settings.english_essay_academy_monthly_cost_limit_micros_sgd
            ),
            max_feedback_cost_micros_sgd=(
                settings.english_essay_max_feedback_cost_micros_sgd
            ),
        ),
    )


EnglishEssayFeedbackAllowanceServiceDependency = Annotated[
    EnglishEssayFeedbackAllowanceService,
    Depends(english_essay_feedback_allowance_service),
]


def english_diagnostic_repository(request: Request):
    repository = getattr(request.app.state, "english_diagnostic_repository", None)
    if repository is None:
        settings = request.app.state.settings
        repository = (
            PostgresEnglishDiagnosticRepository(settings.database_url)
            if settings.database_url
            else InMemoryEnglishDiagnosticRepository()
        )
        request.app.state.english_diagnostic_repository = repository
    return repository


def english_diagnostic_service(
    request: Request,
    learning: EnglishLearningServiceDependency,
) -> EnglishDiagnosticService:
    return EnglishDiagnosticService(learning, english_diagnostic_repository(request))


EnglishDiagnosticServiceDependency = Annotated[
    EnglishDiagnosticService, Depends(english_diagnostic_service)
]


def tutor_repository(request: Request):
    settings = request.app.state.settings
    repository = getattr(request.app.state, "tutor_repository", None)
    if repository is None:
        if not settings.database_url:
            raise HTTPException(
                status_code=503,
                detail={
                    "code": "tutor_not_configured",
                    "message": "Tutor persistence requires the PostgreSQL database.",
                },
            )
        repository = PostgresTutorRepository(
            settings.database_url,
            # Disposable browser tests exercise the real tutor path against the
            # reviewed draft fixtures without weakening hosted grounding rules.
            allow_draft_grounding=(settings.environment == "test" and settings.allow_draft_content),
            spend_alerts=AiSpendAlerts.from_settings(settings),
        )
        request.app.state.tutor_repository = repository
    return repository


TutorRepositoryDependency = Annotated[TutorRepository, Depends(tutor_repository)]


def tutor_service(
    request: Request,
    learner: EnrolledLearnerDependency,
) -> TutorService:
    settings = request.app.state.settings
    database_role = None
    if settings.tutor_enabled and (
        settings.tutor_audience == "staff" or settings.tutor_routing_cohort == "admins"
    ):
        role_repository = getattr(
            request.app.state, "beta_operations_repository", None
        ) or beta_operations_repository(request)
        database_role = role_repository.role_for(learner.learner_id)
    if not settings.tutor_enabled or (
        settings.tutor_audience == "staff"
        and database_role not in {"content_admin", "academic_admin"}
    ):
        raise HTTPException(
            status_code=503,
            detail={
                "code": "tutor_disabled",
                "message": "The AI tutor is not enabled. Authored hints and solutions remain available.",
            },
        )
    if not plan_allows(request, learner, "tutor"):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "tutor_plan_required",
                "message": "The AI tutor comes with the Practice + AI Tutor plan. Hints and solutions still work.",
            },
        )
    if settings.database_url and parent_turned_off(settings.database_url, learner.learner_id, "aiTutor"):
        raise HTTPException(
            status_code=503,
            detail={
                "code": "tutor_disabled",
                "message": "Your parent has turned the AI tutor off. Hints and solutions still work.",
            },
        )
    repository = tutor_repository(request)
    provider = getattr(request.app.state, "tutor_provider", None)
    if provider is None:
        economy_input_price, economy_output_price = _tutor_prices(settings, settings.tutor_provider)
        provider = provider_for(
            settings.tutor_provider,
            environment=settings.environment,
            gemini_api_key=settings.tutor_gemini_api_key,
            gemini_model=settings.tutor_gemini_model,
            openai_api_key=settings.tutor_openai_api_key,
            openai_model=settings.tutor_openai_model,
            timeout_seconds=settings.tutor_provider_timeout_seconds,
            max_attempts=settings.tutor_provider_max_attempts,
            input_cost_per_million_micros_sgd=economy_input_price,
            output_cost_per_million_micros_sgd=economy_output_price,
        )
        request.app.state.tutor_provider = provider
    economy_input_price, economy_output_price = _tutor_prices(settings, settings.tutor_provider)
    economy_target = TutorModelTarget(
        tier="economy",
        provider_name=settings.tutor_provider,
        model_name=_tutor_model_name(settings, settings.tutor_provider),
        max_output_tokens=settings.tutor_economy_max_output_tokens,
        input_cost_per_million_micros_sgd=economy_input_price,
        output_cost_per_million_micros_sgd=economy_output_price,
    )
    premium_provider = None
    premium_target = None
    routing_policy_enabled = (
        settings.tutor_hybrid_routing_enabled or settings.tutor_hybrid_routing_shadow_enabled
    )
    if routing_policy_enabled:
        premium_input_price, premium_output_price = _premium_prices(settings)
        premium_model = _premium_model_name(settings)
        if settings.tutor_hybrid_routing_enabled:
            premium_provider = getattr(request.app.state, "tutor_premium_provider", None)
        if settings.tutor_hybrid_routing_enabled and premium_provider is None:
            premium_provider = provider_for(
                settings.tutor_premium_provider,
                environment=settings.environment,
                gemini_api_key=settings.tutor_gemini_api_key,
                gemini_model=premium_model,
                openai_api_key=settings.tutor_openai_api_key,
                openai_model=premium_model,
                timeout_seconds=settings.tutor_provider_timeout_seconds,
                max_attempts=settings.tutor_provider_max_attempts,
                input_cost_per_million_micros_sgd=premium_input_price,
                output_cost_per_million_micros_sgd=premium_output_price,
            )
            request.app.state.tutor_premium_provider = premium_provider
        premium_target = TutorModelTarget(
            tier="premium",
            provider_name=settings.tutor_premium_provider,
            model_name=premium_model,
            max_output_tokens=settings.tutor_premium_max_output_tokens,
            input_cost_per_million_micros_sgd=premium_input_price,
            output_cost_per_million_micros_sgd=premium_output_price,
        )
    configured_mode = configured_routing_mode(
        live_enabled=settings.tutor_hybrid_routing_enabled,
        shadow_enabled=settings.tutor_hybrid_routing_shadow_enabled,
    )
    repository = _tutor_repository_for_request(repository, settings, database_role)
    routing_mode = resolve_routing_mode(
        configured_mode,
        settings.tutor_routing_cohort,
        database_role,
    )
    router = TutorModelRouter(
        TutorRoutingPolicy(
            version=settings.tutor_routing_policy_version,
            economy=economy_target,
            premium=premium_target,
            premium_threshold=settings.tutor_premium_threshold,
            max_premium_turns_per_session=(settings.tutor_max_premium_turns_per_session),
        )
    )
    return TutorService(
        repository,
        provider,
        router,
        learner.learner_id,
        premium_provider=premium_provider,
        routing_mode=routing_mode,
        limits=TutorLimits(
            daily_messages=settings.tutor_daily_message_limit,
            daily_tokens=settings.tutor_daily_token_limit,
            monthly_cost_micros_sgd=settings.tutor_monthly_cost_limit_micros_sgd,
            academy_monthly_cost_micros_sgd=(settings.tutor_academy_monthly_cost_limit_micros_sgd),
            max_input_tokens=settings.tutor_max_input_tokens,
            max_output_tokens=settings.tutor_max_output_tokens,
            max_turn_cost_micros_sgd=settings.tutor_max_turn_cost_micros_sgd,
        ),
        model_policy_version=settings.tutor_model_policy_version,
        prompt_version=settings.tutor_prompt_version,
        moderator=getattr(request.app.state, "tutor_moderator", None) or moderator_for(settings),
        moderation_when_down=settings.tutor_moderation_when_down,
        lesson_max_input_tokens=settings.tutor_lesson_max_input_tokens,
        min_seconds_between_messages=settings.tutor_min_seconds_between_messages,
    )


def _tutor_repository_for_request(repository, settings, database_role):
    """Permit reviewed staging admins to exercise routing against preview content."""
    if (
        settings.environment == "preview"
        and settings.allow_draft_content
        and database_role == "academic_admin"
        and isinstance(repository, PostgresTutorRepository)
        and settings.database_url
    ):
        return PostgresTutorRepository(
            settings.database_url,
            allow_draft_grounding=True,
            spend_alerts=AiSpendAlerts.from_settings(settings),
        )
    return repository


def _tutor_model_name(settings, provider_name: str) -> str:
    if provider_name == "gemini":
        return settings.tutor_gemini_model
    if provider_name == "openai":
        return settings.tutor_openai_model
    if provider_name == "synthetic":
        return "synthetic-tutor-v1"
    raise RuntimeError(f"Unsupported tutor provider: {provider_name}")


def _premium_model_name(settings) -> str:
    """The stronger model: its own setting, or the premium provider's usual model."""
    return settings.tutor_premium_model or _tutor_model_name(
        settings, settings.tutor_premium_provider
    )


def _premium_prices(settings) -> tuple[int, int]:
    if settings.tutor_premium_model is not None:
        return (
            settings.tutor_premium_input_cost_per_million_micros_sgd,
            settings.tutor_premium_output_cost_per_million_micros_sgd,
        )
    return _tutor_prices(settings, settings.tutor_premium_provider)


def _tutor_prices(settings, provider_name: str) -> tuple[int, int]:
    if provider_name == "gemini":
        return (
            settings.tutor_gemini_input_cost_per_million_micros_sgd,
            settings.tutor_gemini_output_cost_per_million_micros_sgd,
        )
    if provider_name == "openai":
        return (
            settings.tutor_openai_input_cost_per_million_micros_sgd,
            settings.tutor_openai_output_cost_per_million_micros_sgd,
        )
    if provider_name == "synthetic":
        return (0, 0)
    raise RuntimeError(f"Unsupported tutor provider: {provider_name}")


TutorServiceDependency = Annotated[TutorService, Depends(tutor_service)]


def lesson_chat_allowed(request: Request, learner: EnrolledLearnerDependency) -> None:
    """"Ask about this lesson" is an AI feature: the free plan and the Practice plan do not include it."""
    if not plan_allows(request, learner, "lesson_chat"):
        raise HTTPException(
            status_code=403,
            detail={
                "code": "tutor_plan_required",
                "message": "Ask about this lesson comes with the Practice + AI Tutor plan. The lesson itself still works.",
            },
        )


LessonChatAllowedDependency = Annotated[None, Depends(lesson_chat_allowed)]


def rate_limiter(request: Request) -> RateLimiter:
    limiter = getattr(request.app.state, "rate_limiter", None)
    if limiter is None:
        settings = request.app.state.settings
        limiter = (
            PostgresRateLimiter(settings.database_url)
            if settings.database_url
            else InMemoryRateLimiter()
        )
        request.app.state.rate_limiter = limiter
    return limiter


def _rate_limit_dependency(*policy_keys: str) -> Callable:
    def enforce(
        request: Request,
        response: Response,
        learner: LearnerDependency,
    ) -> None:
        settings = request.app.state.settings
        if not settings.rate_limits_enabled:
            return
        limiter = rate_limiter(request)
        visible_headers: dict[str, str] | None = None
        for policy_key in policy_keys:
            policy = POLICIES[policy_key]
            raw_subject = (
                client_ip(
                    request,
                    trust_proxy_headers=settings.trust_proxy_headers,
                    proxy_secret=settings.proxy_signature_secret,
                    trusted_proxy_hops=settings.trusted_proxy_hops,
                )
                if policy.subject_kind == "ip"
                else learner.learner_id
            )
            digest = opaque_subject(
                settings.abuse_hash_secret,
                policy.subject_kind,
                raw_subject,
            )
            try:
                decision = limiter.consume(
                    policy,
                    digest,
                    request_id=current_request_id(request),
                    path=request.url.path,
                )
            except psycopg.Error as exc:
                raise HTTPException(
                    status_code=503,
                    detail={
                        "code": "abuse_protection_unavailable",
                        "message": "Request protection is temporarily unavailable.",
                    },
                ) from exc
            headers = decision_headers(decision)
            if policy.subject_kind == "learner":
                visible_headers = headers
            if not decision.allowed:
                headers["Retry-After"] = str(decision.retry_after_seconds)
                LOGGER.warning(
                    "rate_limit_exceeded",
                    extra={
                        "request_id": current_request_id(request),
                        "http_method": request.method,
                        "http_path": request.url.path,
                        "rate_limit_policy": policy.key,
                        "rate_limit_subject": policy.subject_kind,
                    },
                )
                raise HTTPException(
                    status_code=429,
                    detail={
                        "code": "rate_limit_exceeded",
                        "message": "Too many requests. Wait before trying again.",
                        "details": {
                            "limit": decision.limit,
                            "window_seconds": policy.window_seconds,
                            "retry_after_seconds": decision.retry_after_seconds,
                        },
                    },
                    headers=headers,
                )
        if visible_headers:
            response.headers.update(visible_headers)

    return enforce


OnboardingRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("onboarding_learner", "onboarding_ip")),
]
PracticeSessionRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("practice_session_write")),
]
PracticeAttemptRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("practice_attempt")),
]
PracticeSupportRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("practice_support")),
]
LearnerPageReadRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("learner_page_read")),
]
LearnerProgressWriteRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("learner_progress_write")),
]
LearnerPreferencesWriteRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("learner_preferences_write")),
]
GatReadRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("gat_read")),
]
GatWriteRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("gat_write")),
]
AdminWriteRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("admin_write")),
]
ContentReviewWriteRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("content_review_write")),
]
TutorMessageRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("tutor_message")),
]
ParentLinkRateLimitDependency = Annotated[
    None,
    Depends(_rate_limit_dependency("parent_link_guardian", "parent_link_ip")),
]
