"""Explicit allow-listed learner contracts: no answer or solution specifications."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from .contracts import ApiModel
from .practice_contracts import QuestionPartResponse


class MockAsset(ApiModel):
    asset_key: str
    alt_text: str
    width: int | None
    height: int | None


class MockQuestion(ApiModel):
    stem: list[dict[str, Any]]
    parts: list[QuestionPartResponse]
    total_marks: int
    assets: list[MockAsset]


class MockSavedAnswer(ApiModel):
    answers: dict[str, str]
    flagged: bool


class MockResult(ApiModel):
    marks_awarded: int
    marks_available: int
    expired: bool


class MockSession(ApiModel):
    session_id: UUID
    paper_key: str
    title: str
    instructions: str
    status: Literal["in_progress", "submitted"]
    deadline_at: datetime
    server_time: datetime
    response_revision: int
    items: list[MockQuestion]
    answers: dict[str, MockSavedAnswer]
    result: MockResult | None


class MockHistoryItem(ApiModel):
    session_id: UUID
    started_at: datetime
    result: MockResult


class MockPaperSummary(ApiModel):
    paper_key: str
    title: str
    available: bool
    question_count: int
    marks: int
    duration_seconds: int
    open_session_id: UUID | None = None
    history: list[MockHistoryItem]


class MockAvailability(ApiModel):
    available: bool
    papers: list[MockPaperSummary]
