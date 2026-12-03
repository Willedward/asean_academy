"""Learner-facing contract for the Mathematics spaced-review queue.

The queue lists which questions are back for review and why. It deliberately carries no
stem, answer, hint, solution or reserve-variant key: a review is still served and marked
through the existing practice-session routes.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import Field

from .contracts import ApiModel

ReviewQueueState = Literal["due", "scheduled", "cleared"]
ReviewQueueReason = Literal[
    "gave_up",
    "checkpoint_incorrect",
    "assisted_correct",
    "clean_correct",
    "incorrect",
]


class ReviewQueueClock(ApiModel):
    """The server instant and calendar day every row in the response was computed from."""

    server_time: datetime
    timezone: str
    local_date: date


class ReviewQueueCounts(ApiModel):
    due: int = Field(ge=0)
    scheduled: int = Field(ge=0)
    cleared: int = Field(ge=0)


class ReviewQueueItem(ApiModel):
    question_key: str
    question_title: str
    course_key: str
    unit_key: str
    unit_title: str
    lesson_key: str
    lesson_title: str
    state: ReviewQueueState
    # Why the question is in the queue: the resolution of its latest counted answer.
    reason: ReviewQueueReason | None = None
    # Stored 0-based stage: 0 after a miss or help, 1 and 2 after clean reviews, 3 once cleared.
    review_stage: int = Field(ge=0, le=3)
    # 1-based step for display: "Step {step} of {stage_count}".
    step: int = Field(ge=1)
    stage_count: int = Field(ge=1)
    # The gap this review is waiting out. Null once cleared.
    interval_days: int | None = None
    due_at: datetime | None = None
    # Calendar days from clock.local_date to the due day. Zero is today, negative is overdue.
    due_in_days: int | None = None
    cleared_at: datetime | None = None
    # True when the next review will be served as a different question on the same skill.
    variant_available: bool = False


class ReviewQueueResponse(ApiModel):
    learner_id: str
    course_key: str | None = None
    state: ReviewQueueState | None = None
    clock: ReviewQueueClock
    counts: ReviewQueueCounts
    next_due_at: datetime | None = None
    stage_count: int = Field(ge=1)
    # Server-enforced number of review questions a learner can start per day.
    daily_limit: int = Field(ge=0)
    remaining_today: int = Field(ge=0)
    items: list[ReviewQueueItem]
    next_cursor: str | None = None
