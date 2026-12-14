"""Public, provider-neutral contracts for the grounded Mathematics tutor."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints, field_validator

from .contracts import ApiModel

TutorMode = Literal[
    "clarify_question",
    "diagnose_misconception",
    "socratic_prompt",
    "alternative_explanation",
    "analogous_example",
    "solution_explanation",
    "lesson_recommendation",
]

# What the learner's message is about, as the tutor labels it (or the server's pre-check does).
# "this_lesson" means the chat's own material: the lesson, or for a question chat the question and its lesson.
TutorScope = Literal[
    "this_lesson",
    "earlier_topic",
    "other_lesson",
    "other_maths",
    "not_maths",
    "unsafe",
]
TutorSafetyOutcome = Literal[
    "accepted",
    "answer_leakage_blocked",
    "provider_fallback",
    "off_topic_redirected",
    "precheck_redirected",
]
# "open", or why the learner cannot send another message today (off-topic strikes).
TutorOffTopicState = Literal["open", "chat_closed_off_topic", "paused_off_topic"]
TutorAnchor = Literal["question", "lesson"]

# The longest learner message the tutor reads: enough for any working, too short for a worksheet.
TUTOR_MESSAGE_MAX_CHARACTERS = 1500


class AnswerLockState(ApiModel):
    answer_locked: bool
    solution_locked: bool


class CreateTutorSessionRequest(ApiModel):
    practice_session_id: UUID
    question_key: str = Field(min_length=1, max_length=100)
    question_revision: int = Field(ge=1)


class CreateLessonTutorSessionRequest(ApiModel):
    lesson_key: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9-]+$")


class SendTutorMessageRequest(ApiModel):
    message: str = Field(min_length=1, max_length=TUTOR_MESSAGE_MAX_CHARACTERS)
    # Lesson chats only: the part of the lesson page the learner is reading.
    current_section_key: str | None = Field(
        default=None, min_length=1, max_length=100, pattern=r"^[a-z0-9-]+$"
    )
    # Lesson chats only: "Check yourself" parts whose answer the learner has already seen on the page.
    revealed_recall_section_keys: list[
        Annotated[str, StringConstraints(min_length=1, max_length=100, pattern=r"^[a-z0-9-]+$")]
    ] = Field(default_factory=list, max_length=50)

    @field_validator("message")
    @classmethod
    def meaningful_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("message must contain visible text")
        return cleaned


class TutorBlock(ApiModel):
    type: Literal["text", "inline_math", "display_math", "bullets", "diagram"]
    # For a diagram: "question/<question key>/<asset key>" or "lesson/<lesson key>/<asset key>", set by the server.
    content: str = Field(min_length=1, max_length=4000)
    # The diagram's description, for screen readers. Only on diagram blocks.
    alt: str | None = Field(default=None, max_length=2000)


class TutorMessageResponse(ApiModel):
    id: UUID
    role: Literal["student", "assistant"]
    mode: TutorMode | None = None
    blocks: list[TutorBlock]
    safety_outcome: TutorSafetyOutcome
    # Assistant messages only: what the learner's message was about. Null for older messages.
    scope: TutorScope | None = None
    created_at: datetime


class TutorSessionResponse(ApiModel):
    session_id: UUID
    # "question": pinned to one practice question; "lesson": pinned to one lesson.
    anchor: TutorAnchor = "question"
    # Question chats only.
    practice_session_id: UUID | None = None
    question_key: str | None = None
    question_revision: int | None = None
    # Lesson chats only.
    lesson_key: str | None = None
    lesson_title: str | None = None
    status: Literal["active", "closed"]
    # Whether the learner can send a message now; closed or paused for today after off-topic strikes.
    off_topic_state: TutorOffTopicState = "open"
    answer_lock_state: AnswerLockState
    model_policy_version: str
    messages: list[TutorMessageResponse]
    created_at: datetime
    closed_at: datetime | None = None


class TutorQuotaResponse(ApiModel):
    daily_messages_remaining: int = Field(ge=0)
    daily_tokens_remaining: int = Field(ge=0)
    monthly_cost_remaining_micros_sgd: int = Field(ge=0)
    resets_at: datetime


class TutorReplyResponse(ApiModel):
    session_id: UUID
    message: TutorMessageResponse
    response_type: Literal["tutor_reply"] = "tutor_reply"
    suggested_replies: list[str] = Field(max_length=4)
    recommended_next_action: str | None = None
    answer_lock_state: AnswerLockState
    quota: TutorQuotaResponse
    # Becomes closed or paused when this reply used the last off-topic strike.
    off_topic_state: TutorOffTopicState = "open"


class TutorUsageAdminResponse(ApiModel):
    usage_month: str = Field(pattern=r"^\d{4}-\d{2}$")
    learners: int = Field(ge=0)
    actual_requests: int = Field(ge=0)
    failed_requests: int = Field(ge=0)
    input_tokens: int = Field(ge=0)
    output_tokens: int = Field(ge=0)
    actual_cost_micros_sgd: int = Field(ge=0)
    reserved_cost_micros_sgd: int = Field(ge=0)
    active_reservations: int = Field(ge=0)
    route_decisions: int = Field(ge=0)
    shadow_route_decisions: int = Field(ge=0)
    shadow_premium_executions: int = Field(ge=0)
    recommended_premium_routes: int = Field(ge=0)
    executed_premium_routes: int = Field(ge=0)
    projected_recommended_cost_micros_sgd: int = Field(ge=0)


class TutorRoutingStatusAdminResponse(ApiModel):
    configured_mode: Literal["off", "shadow", "live"]
    resolved_mode: Literal["off", "shadow", "live"]
    cohort: Literal["off", "admins", "all"]
    policy_version: str
    schema_revision: str
    economy_provider: str
    economy_model: str
    premium_provider: str | None = None
    premium_model: str | None = None


class TutorRouteDecisionAdminResponse(ApiModel):
    decision_id: UUID
    created_at: datetime
    policy_version: str
    routing_mode: Literal["legacy", "off", "shadow", "live"]
    tutor_mode: TutorMode
    question_difficulty: int = Field(ge=1, le=5)
    route_score: int = Field(ge=0)
    reason_codes: list[str]
    recommended_tier: Literal["economy", "premium"]
    recommended_provider: str
    recommended_model: str
    executed_tier: Literal["economy", "premium"]
    executed_provider: str
    executed_model: str
    reservation_status: Literal["reserved", "reconciled", "released"]
    actual_input_tokens: int | None = Field(default=None, ge=0)
    actual_output_tokens: int | None = Field(default=None, ge=0)
    actual_cost_micros_sgd: int | None = Field(default=None, ge=0)
    projected_recommended_cost_micros_sgd: int | None = Field(
        default=None, ge=0
    )
    latency_ms: int | None = Field(default=None, ge=0)
    safety_outcome: TutorSafetyOutcome | None = None


class TutorRouteDecisionListAdminResponse(ApiModel):
    usage_month: str = Field(pattern=r"^\d{4}-\d{2}$")
    items: list[TutorRouteDecisionAdminResponse]
    next_cursor: str | None = Field(default=None, max_length=500)
