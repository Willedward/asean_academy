"""Admin-only beta invitation and operational reporting contracts."""

from __future__ import annotations

import re
from datetime import UTC, date, datetime, timedelta
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, field_validator, model_validator

from .contracts import ApiModel, ReleaseMetadata

InvitationStatus = Literal["active", "expired", "exhausted", "revoked"]
InvitationTrack = Literal["sec3-entry"]

TRACK_COURSES: dict[str, tuple[str, ...]] = {
    "sec3-entry": ("g3-sec1-math", "g3-sec2-math"),
}


MINIMUM_AGE_YEARS = 12
# The notice parents agree to. Change it whenever the privacy notice changes.
PRIVACY_NOTICE_VERSION = "draft-2026-12-04"


def normalize_invitation_email(value: str) -> str:
    """Invitations, and payments for a child, compare emails in this form."""
    normalized = value.strip().casefold()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", normalized):
        raise ValueError("Enter a valid email address.")
    return normalized


class ParentAgreement(ApiModel):
    """What the app needs to know. The parent's reply itself stays in the private folder."""

    birth_month: str = Field(pattern=r"^20[0-9]{2}-(0[1-9]|1[0-2])$")
    agreed_on: date

    @field_validator("birth_month")
    @classmethod
    def old_enough(cls, value: str) -> str:
        today = datetime.now(UTC).date()
        months = (today.year - int(value[:4])) * 12 + today.month - int(value[5:])
        # The day is not stored, so the birthday month must have passed.
        if months <= MINIMUM_AGE_YEARS * 12:
            raise ValueError(f"Students must be at least {MINIMUM_AGE_YEARS} years old.")
        return value

    @field_validator("agreed_on")
    @classmethod
    def already_agreed(cls, value: date) -> date:
        # The latest local date anywhere, so an agreement made today in Singapore is accepted.
        if value > (datetime.now(UTC) + timedelta(hours=14)).date():
            raise ValueError("The parent must have agreed already.")
        return value


class CreateInvitationRequest(ApiModel):
    participant: Literal["student", "adult"]
    parent_agreement: ParentAgreement | None = None
    email: str = Field(min_length=5, max_length=320)
    course_key: str = Field(default="g3-sec1-math", min_length=1, max_length=80)
    target_track: InvitationTrack | None = None
    expires_days: int = Field(default=14, ge=1, le=90)
    max_uses: int = Field(default=1, ge=1, le=100)
    # Free beta testers need no payment until the beta end date (Admin > Payments).
    free_beta: bool = True

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return normalize_invitation_email(value)

    @field_validator("course_key")
    @classmethod
    def normalize_course_key(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def choose_course_or_track(self) -> CreateInvitationRequest:
        if self.target_track and "course_key" in self.model_fields_set:
            raise ValueError("Choose either one course or a track, not both.")
        if (self.participant == "student") != (self.parent_agreement is not None):
            raise ValueError("A student needs a parent agreement. An adult must not have one.")
        if self.participant == "student" and self.max_uses != 1:
            raise ValueError("A student invitation can be used once.")
        return self

    @property
    def course_keys(self) -> tuple[str, ...]:
        return TRACK_COURSES[self.target_track] if self.target_track else (self.course_key,)


class InvitationCourse(ApiModel):
    course_key: str
    course_revision: int


class InvitationResponse(ApiModel):
    invitation_id: UUID
    email: str
    course_key: str
    course_revision: int
    target_track: str | None
    participant: Literal["student", "adult"]
    parent_agreed_on: date | None
    parent_notice_version: str | None
    courses: list[InvitationCourse]
    status: InvitationStatus
    max_uses: int
    use_count: int
    expires_at: datetime
    revoked_at: datetime | None
    created_by: UUID | None
    created_at: datetime


class CreatedInvitationResponse(InvitationResponse):
    invitation_code: str = Field(min_length=16)


class InvitationListResponse(ApiModel):
    invitations: list[InvitationResponse]
    total: int


class BetaOperationsSummaryResponse(ApiModel):
    total_students: int
    active_students: int
    invitations_active: int
    invitations_expired: int
    invitations_exhausted: int
    invitations_revoked: int
    enrolments_last_7_days: int


class OperationalResourceCounts(ApiModel):
    registered_users: int
    students: int
    active_enrolments: int
    current_course_versions: int
    current_questions: int


class OperationalDatabaseStatus(ApiModel):
    state: Literal["ready"] = "ready"
    latency_ms: float = Field(ge=0)
    server_time: datetime
    resources: OperationalResourceCounts


class DeploymentStatusResponse(ApiModel):
    status: Literal["operational"] = "operational"
    checked_at: datetime
    request_id: str
    environment: str
    uptime_seconds: float = Field(ge=0)
    release: ReleaseMetadata
    database: OperationalDatabaseStatus


class AuditEventResponse(ApiModel):
    event_id: UUID
    event_type: Literal[
        "invitation_created", "invitation_revoked", "invitation_accepted",
        "role_changed", "course_revision_changed",
        "content_review_recorded", "content_publication_requested",
        "content_retirement_requested",
        "question_report_created", "question_report_status_changed",
        "account_deletion_completed",
        "tutor_evaluation_run_created", "tutor_evaluation_review_recorded",
        "tutor_evaluation_conversation_created",
        "tutor_evaluation_conversation_turn_created",
        "english_essay_calibration_report_recorded",
        "english_essay_privacy_review_recorded",
        "english_essay_feedback_released", "english_essay_feedback_suspended",
        "english_essay_consent_recorded",
        "deletion_request_closed", "league_switch_changed", "guardian_unlinked",
        # From payment_admin_events, shown in the same history.
        "payment_approve", "payment_reject", "payment_mark_paid", "payment_manual_payment",
        "payment_refund", "payment_email_correct", "payment_plan_create", "payment_plan_update",
        "payment_settings_update", "payment_qris_upload",
    ]
    actor_user_id: UUID | None
    invitation_id: UUID | None
    target_user_id: UUID | None
    request_id: str
    metadata: dict[str, Any]
    created_at: datetime


class AuditEventListResponse(ApiModel):
    events: list[AuditEventResponse]


class AccountDeletionPreviewResponse(ApiModel):
    learner_id: UUID
    email: str
    display_name: str | None
    counts: dict[str, int]
    retained_records: list[str]
    preview_token: str
    expires_at: datetime
    confirmation_value: str


class ExecuteAccountDeletionRequest(ApiModel):
    preview_token: str = Field(min_length=40, max_length=4000)
    confirmation_email: str = Field(min_length=5, max_length=320)
    reason: str = Field(min_length=10, max_length=500)

    @field_validator("confirmation_email")
    @classmethod
    def normalize_confirmation_email(cls, value: str) -> str:
        return value.strip().casefold()

    @field_validator("reason")
    @classmethod
    def normalize_reason(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 10:
            raise ValueError("reason must contain at least 10 non-whitespace characters")
        return normalized


class AccountDeletionResponse(ApiModel):
    deleted: Literal[True] = True
    target_reference: str = Field(pattern=r"^[0-9a-f]{64}$")
    completed_at: datetime
    retained_records: list[str]
