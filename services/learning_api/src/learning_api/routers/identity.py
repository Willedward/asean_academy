"""Invitation onboarding and current learner endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, Request

from ..conventions import current_request_id
from ..dependencies import (
    EnrolledLearnerDependency,
    IdentityRepositoryDependency,
    LearnerDependency,
    LearnerPreferencesRepositoryDependency,
    LearnerPreferencesWriteRateLimitDependency,
    OnboardingRateLimitDependency,
    SharedRequestConnection,
)
from ..identity_contracts import (
    AcceptInvitationRequest,
    CurrentLearnerResponse,
    InvitationAcceptanceResponse,
    LearnerPreferencesResponse,
    SafeNamesResponse,
    UpdateLearnerPreferencesRequest,
)
from ..identity_repository import IdentityError
from ..learner_preferences import PreferenceError, safe_names_payload
from ..paid_access import learner_access_with_solutions

LOGGER = logging.getLogger("learning_api.identity")
router = APIRouter(prefix="/api/v1", tags=["identity"])


def _safe(call):
    try:
        return call()
    except (IdentityError, PreferenceError) as exc:
        raise HTTPException(
            status_code=exc.status,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


@router.post(
    "/onboarding/accept-invitation",
    operation_id="acceptBetaInvitation",
    response_model=InvitationAcceptanceResponse,
    summary="Accept a beta invitation and pin the learner to its course revision",
)
def accept_invitation(
    body: AcceptInvitationRequest,
    request: Request,
    learner: LearnerDependency,
    repository: IdentityRepositoryDependency,
    _rate_limit: OnboardingRateLimitDependency,
) -> InvitationAcceptanceResponse:
    try:
        result = repository.accept_invitation(
            learner,
            body.invitation_code,
            body.display_name,
            current_request_id(request),
            request.app.state.settings.learner_timezone,
        )
    except IdentityError as exc:
        LOGGER.warning(
            "onboarding_rejected request_id=%s code=%s",
            current_request_id(request),
            exc.code,
        )
        raise HTTPException(
            status_code=exc.status,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
    LOGGER.info("onboarding_accepted request_id=%s", current_request_id(request))
    return result


@router.get(
    "/me",
    operation_id="getCurrentLearner",
    dependencies=[SharedRequestConnection],
    response_model=CurrentLearnerResponse,
    summary="Get the authenticated learner profile, enrolments, preferences and server clock",
)
def current_learner(
    request: Request,
    learner: LearnerDependency,
    repository: IdentityRepositoryDependency,
) -> CurrentLearnerResponse:
    # A synchronous handler: the database work runs in the worker pool, not on the event loop.
    settings = request.app.state.settings
    result = _safe(
        lambda: repository.current_learner_profile(learner, settings.learner_timezone)
    )
    if settings.paid_access_enabled and settings.database_url:
        # The free plan also reports this week's worked solutions left.
        result["access"] = learner_access_with_solutions(
            settings.database_url,
            learner.learner_id,
            result["profile"]["role"],
            settings.learner_timezone,
        )
    return result


@router.patch(
    "/me/preferences",
    operation_id="updateLearnerPreferences",
    response_model=LearnerPreferencesResponse,
    summary="Change the authenticated learner's own preferences",
)
def update_preferences(
    body: UpdateLearnerPreferencesRequest,
    learner: EnrolledLearnerDependency,
    repository: LearnerPreferencesRepositoryDependency,
    _rate_limit: LearnerPreferencesWriteRateLimitDependency,
) -> LearnerPreferencesResponse:
    # Only fields present in the request change. An explicit null clears a field.
    changes = {name: getattr(body, name) for name in body.model_fields_set}
    return _safe(lambda: repository.update(learner.learner_id, changes))


@router.get(
    "/me/safe-names",
    operation_id="getLearnerSafeNames",
    response_model=SafeNamesResponse,
    summary="List the league nicknames and avatars a learner may choose from",
)
def safe_names(_learner: LearnerDependency) -> SafeNamesResponse:
    return safe_names_payload()
