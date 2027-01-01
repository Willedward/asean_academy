"""Invitation onboarding and current-user API contracts."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import Field, field_validator

from .contracts import ApiModel
from .paid_access import AccessView


class AcceptInvitationRequest(ApiModel):
    invitation_code: str = Field(min_length=16, max_length=300)
    display_name: str = Field(min_length=1, max_length=80)

    @field_validator("display_name", mode="before")
    @classmethod
    def name_not_blank(cls, value: object) -> object:
        # A name of only spaces would be stored as "" and break the profile check.
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("Type your name.")
        return value


class ProfileResponse(ApiModel):
    learner_id: str
    email: str
    display_name: str | None
    role: Literal["student", "content_admin", "academic_admin", "guardian", "mentor"]
    target_track: str | None


class EnrolmentResponse(ApiModel):
    course_key: str
    course_revision: int
    status: Literal["active", "completed", "withdrawn"]
    enrolled_at: datetime


class LearnerClockResponse(ApiModel):
    """The server's day for the learner. The browser never decides "today"."""

    server_time: datetime
    timezone: str
    local_date: date
    week_start: date
    # The engagement policy the timezone is pinned to, or null for the pilot default.
    policy_key: str | None


class LearnerPreferencesResponse(ApiModel):
    # Null means the learner has not chosen yet and the client shows its default.
    hornbill_name: str | None
    look: Literal["explorer", "focus"] | None
    focus_outfits: bool | None
    # "YYYY-MM" or "unsure".
    test_month: str | None
    league_nickname_key: str | None
    league_nickname: str | None
    avatar_key: str | None
    # Monday first; null until the learner makes a study plan.
    study_days: list[bool] | None = None
    study_mix: Literal["balanced", "maths", "english"] | None = None
    updated_at: datetime | None


class UpdateLearnerPreferencesRequest(ApiModel):
    """A partial update: send only the fields to change. Null clears a field."""

    hornbill_name: str | None = Field(default=None, max_length=80)
    look: str | None = Field(default=None, max_length=20)
    focus_outfits: bool | None = Field(default=None, strict=True)
    test_month: str | None = Field(default=None, max_length=20)
    league_nickname_key: str | None = Field(default=None, max_length=80)
    avatar_key: str | None = Field(default=None, max_length=40)
    study_days: list[bool] | None = Field(default=None, min_length=7, max_length=7)
    study_mix: str | None = Field(default=None, max_length=20)


class SafeNameOption(ApiModel):
    key: str
    label: str


class SafeAvatarOption(SafeNameOption):
    colour_name: str


class SafeNicknameParts(ApiModel):
    key_format: Literal["{adjective}-{animal}-{number}"]
    adjectives: list[SafeNameOption]
    animals: list[SafeNameOption]
    number_min: int
    number_max: int


class SafeNamesResponse(ApiModel):
    # The lists are a proposal until William approves them (decision P4, checklist step 6).
    approval_status: Literal["pending_review", "approved"]
    nickname: SafeNicknameParts
    avatars: list[SafeAvatarOption]


class CurrentLearnerResponse(ApiModel):
    profile: ProfileResponse
    enrolments: list[EnrolmentResponse]
    preferences: LearnerPreferencesResponse
    clock: LearnerClockResponse
    # Only while the paywall is on; absent otherwise.
    access: AccessView | None = None


class InvitationAcceptanceResponse(CurrentLearnerResponse):
    accepted: Literal[True] = True
