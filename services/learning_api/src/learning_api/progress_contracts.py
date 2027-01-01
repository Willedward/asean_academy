"""Learner-facing progress, checkpoint and recommendation contracts."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import Field, StringConstraints

from .contracts import ApiModel
from .identity_contracts import LearnerClockResponse

ProgressState = Literal[
    "not_started",
    "in_progress",
    "practice_completed",
    "proficient",
    "mastered",
]
NextActionType = Literal[
    "start_lesson",
    "resume_practice",
    "retry_practice",
    "continue_lesson",
    "content_pending",
    "start_checkpoint",
    "resume_checkpoint",
    "course_complete",
]
CheckpointState = Literal["locked", "available", "in_progress", "passed"]


class LessonProgressResponse(ApiModel):
    course_key: str
    lesson_key: str
    lesson_title: str
    position: int
    state: ProgressState
    unlocked: bool = False
    unlock_reason: Literal["prerequisite_not_proficient"] | None = None
    question_count: int = 0
    resolved_count: int = 0
    correct_count: int = 0
    gave_up_count: int = 0
    retry_question_count: int = 0
    eventual_correct_percentage: float = 0
    checkpoint_passed: bool = False
    last_session_id: str | None = None
    updated_at: str | None = None


class LessonSectionProgressResponse(ApiModel):
    lesson_key: str
    lesson_revision: int = Field(ge=1)
    total_sections: int = Field(ge=0)
    completed_count: int = Field(ge=0)
    completed_section_keys: list[str]


class SetLessonSectionCompletionRequest(ApiModel):
    completed: bool


RecallAnswer = Annotated[str, StringConstraints(max_length=500)]


class ActiveRecallAttemptRequest(ApiModel):
    answer: RecallAnswer


class ActiveRecallAttemptResponse(ApiModel):
    correct: bool
    error: str | None
    feedback: list[dict[str, Any]]
    progress: LessonSectionProgressResponse


class CheckpointProgressResponse(ApiModel):
    course_key: str
    unit_key: str
    state: CheckpointState
    available: bool
    question_count: int
    passing_percentage: int
    last_session_id: str | None = None
    last_percentage: float | None = None


class NextActionResponse(ApiModel):
    type: NextActionType
    title: str
    description: str
    href: str
    lesson_key: str | None = None
    unit_key: str | None = None
    session_id: str | None = None


class ProgressCourseResponse(ApiModel):
    course_key: str
    course_revision: int
    title: str
    school_level: str
    proficiency_threshold: int


class ProgressResponse(ApiModel):
    learner_id: str
    # The first enrolled course. Use courses, lessons[].course_key and
    # checkpoints[].course_key for anything specific to one course.
    course_key: str
    courses: list[ProgressCourseResponse]
    proficiency_threshold: int
    checkpoint_required_for_mastery: bool
    scheduled_retry_count: int = 0
    next_retry_due_at: str | None = None
    lessons: list[LessonProgressResponse]
    checkpoints: list[CheckpointProgressResponse]


class LearningHomeResponse(ApiModel):
    learner_id: str
    course_key: str
    courses: list[ProgressCourseResponse]
    next_action: NextActionResponse
    # True only for staff accounts: every island, lesson and checkpoint is open for checking.
    unlock_all: bool = False
    unresolved_retry_count: int
    scheduled_retry_count: int = 0
    next_retry_due_at: str | None = None
    lessons: list[LessonProgressResponse]
    checkpoints: list[CheckpointProgressResponse]
    clock: LearnerClockResponse
