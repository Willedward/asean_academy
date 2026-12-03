"""Learner-facing lesson history and practice-day contracts."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import Field

from .contracts import ApiModel
from .progress_contracts import ProgressState

ProgressWord = Literal["Not started", "Started", "Learned", "Mastered"]
LessonHistoryMode = Literal["guided_practice", "retry_review"]
PracticeDaySource = Literal["engagement_streak", "learning_activity"]


class LessonHistorySessionResponse(ApiModel):
    session_id: str
    mode: LessonHistoryMode
    completed_at: str
    question_count: int = Field(ge=0)
    # Questions answered correctly with no counted incorrect attempt.
    correct_first_try: int = Field(ge=0)
    correct_count: int = Field(ge=0)
    gave_up_count: int = Field(ge=0)
    eventual_correct_percentage: float = Field(ge=0, le=100)
    # Questions on which the learner opened at least one authored hint.
    hints_used: int = Field(ge=0)


class LessonHistoryResponse(ApiModel):
    learner_id: str
    course_key: str
    lesson_key: str
    lesson_title: str
    state: ProgressState
    progress_word: ProgressWord
    # Completed sessions, newest first, capped at the most recent 50.
    sessions: list[LessonHistorySessionResponse]


class PracticeDaysResponse(ApiModel):
    learner_id: str
    timezone: str
    # The learner's calendar day on the server's clock, in ``timezone``.
    today: date
    from_date: date
    to_date: date
    # engagement_streak: the same qualifying days as the learner's streak.
    # learning_activity: days with an answered question or a completed lesson section.
    source: PracticeDaySource
    days: list[date]
