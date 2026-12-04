"""Learner GAT contracts. A test question never carries its type, its key or its answer."""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field
from question_bank.gat_bank import BankChoiceKey
from question_bank.gat_models import Key

from .contracts import ApiModel


class GatLearnerPicture(ApiModel):
    url: str
    alt_text: str


class GatLearnerChoice(ApiModel):
    key: BankChoiceKey
    # The words on the choice, or the accessible name of its picture.
    text: str
    picture_url: str | None


class GatLearnerQuestion(ApiModel):
    position: int = Field(ge=1)
    prompt: str
    marks: int = Field(ge=1)
    picture: GatLearnerPicture | None
    choices: list[GatLearnerChoice]


class GatNextSet(ApiModel):
    title: str
    question_count: int = Field(ge=1)
    duration_seconds: int = Field(ge=1)
    is_retake: bool


class GatPracticeType(ApiModel):
    type_key: Key
    name: str
    question_count: int = Field(ge=1)


class GatAvailability(ApiModel):
    available: bool
    open_session_id: UUID | None = None
    sets_total: int = Field(default=0, ge=0)
    sets_taken: int = Field(default=0, ge=0)
    next_set: GatNextSet | None = None
    practice_types: list[GatPracticeType] = Field(default_factory=list)


class GatTypeScore(ApiModel):
    type_key: Key
    name: str
    score: int = Field(ge=0)
    max_score: int = Field(ge=1)


class GatTestResult(ApiModel):
    session_id: UUID
    title: str
    is_retake: bool
    submitted_at: datetime
    timed_out: bool
    score: int = Field(ge=0)
    max_score: int = Field(ge=1)
    percentage: float = Field(ge=0, le=100)
    answered: int = Field(ge=0)
    unanswered: int = Field(ge=0)
    types: list[GatTypeScore]


class GatTestItem(GatLearnerQuestion):
    saved_choice: BankChoiceKey | None


class GatTestSession(ApiModel):
    session_id: UUID
    title: str
    instructions: str
    is_retake: bool
    status: Literal["in_progress", "submitted"]
    started_at: datetime
    deadline_at: datetime
    server_time: datetime
    expired: bool
    response_revision: int = Field(ge=0)
    items: list[GatTestItem]
    result: GatTestResult | None


class GatTestSaveRequest(ApiModel):
    choice: BankChoiceKey
    expected_revision: int = Field(ge=0, strict=True)


class GatTestSaveReceipt(ApiModel):
    session_id: UUID
    position: int
    saved: Literal[True]
    saved_at: datetime
    response_revision: int


class GatHistorySession(ApiModel):
    session_id: UUID
    title: str
    is_retake: bool
    status: Literal["in_progress", "submitted"]
    started_at: datetime
    deadline_at: datetime
    result: GatTestResult | None


class GatHistory(ApiModel):
    sessions: list[GatHistorySession]


class GatPracticeStartRequest(ApiModel):
    type_key: Key


class GatPracticeFeedback(ApiModel):
    choice: BankChoiceKey
    correct: bool
    correct_choice: BankChoiceKey
    explanation: str


class GatPracticeItem(GatLearnerQuestion):
    feedback: GatPracticeFeedback | None


class GatPracticeSession(ApiModel):
    session_id: UUID
    type_key: Key
    type_name: str
    status: Literal["in_progress", "completed"]
    started_at: datetime
    completed_at: datetime | None
    correct_count: int = Field(ge=0)
    items: list[GatPracticeItem]


class GatPracticeAnswerRequest(ApiModel):
    choice: BankChoiceKey


class GatPracticeAnswerResponse(ApiModel):
    session_id: UUID
    position: int
    status: Literal["in_progress", "completed"]
    feedback: GatPracticeFeedback
