"""Explicit public synthetic GAT contracts, with no answer keys or explanations."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field
from question_bank.gat_models import ChoiceKey, Key, Role

from .contracts import ApiModel


class GatStartRequest(ApiModel):
    form_key: Key


class GatSaveRequest(ApiModel):
    choice: ChoiceKey
    expected_revision: int = Field(ge=0, strict=True)


class GatFamilyScore(ApiModel):
    family: Key
    score: int = Field(ge=0)
    max_score: int = Field(ge=1)


class GatResult(ApiModel):
    session_id: UUID
    purpose: Role
    form_key: Key
    form_revision: int
    submitted_at: datetime
    timed_out: bool
    development_preview: Literal[True]
    score: int = Field(ge=0)
    max_score: int = Field(ge=1)
    percentage: float = Field(ge=0, le=100)
    answered: int = Field(ge=0)
    unanswered: int = Field(ge=0)
    families: list[GatFamilyScore]


class GatChoice(ApiModel):
    key: ChoiceKey
    text: str


class GatSessionItem(ApiModel):
    position: int
    question_key: Key
    question_revision: int
    family: Key
    prompt: str
    marks: int
    choices: list[GatChoice]
    saved_choice: ChoiceKey | None
    saved_at: datetime | None


class GatSession(ApiModel):
    session_id: UUID
    subject: Literal["GAT"]
    development_preview: Literal[True]
    form_key: Key
    form_revision: int
    purpose: Role
    title: str
    instructions: str
    status: Literal["in_progress", "submitted"]
    started_at: datetime
    deadline_at: datetime
    server_time: datetime
    expired: bool
    response_revision: int
    items: list[GatSessionItem]
    result: GatResult | None


class GatSaveReceipt(ApiModel):
    session_id: UUID
    position: int
    saved: Literal[True]
    saved_at: datetime
    response_revision: int


class GatProgressSession(ApiModel):
    session_id: UUID
    purpose: Role
    status: Literal["in_progress", "submitted"]
    started_at: datetime
    deadline_at: datetime
    result: GatResult | None


class GatProgress(ApiModel):
    subject: Literal["GAT"]
    development_preview: Literal[True]
    sessions: list[GatProgressSession]


class GatFormSummary(ApiModel):
    form_key: Key
    title: str
    purpose: Role
    duration_seconds: int
    question_count: int


class GatForms(ApiModel):
    development_preview: Literal[True]
    release_authorized: Literal[False]
    forms: list[GatFormSummary]
