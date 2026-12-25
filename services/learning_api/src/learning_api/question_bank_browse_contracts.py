"""Learner-safe contracts for browsing the Mathematics question bank.

A list item carries a question's title and labels only. Stems, parts, answers, hints and
worked solutions are never part of this contract: a question opens through the normal
practice session, which marks on the server (practice_contracts.py).
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import Field, StringConstraints
from question_bank.models import QUESTION_KEY_PATTERN

from .contracts import ApiModel

DifficultyBand = Literal["easy", "medium", "hard"]
BankTab = Literal["all", "not_tried", "missed", "saved"]
CalculatorFilter = Literal["allowed", "not_allowed"]
QuestionProgress = Literal["not_tried", "tried", "correct", "missed"]
SubjectKey = Literal["maths", "english", "gat"]

# The most questions one "Practise these" set may hold.
PRACTICE_SET_LIMIT = 10


class QuestionBankItem(ApiModel):
    question_key: str
    revision: int
    title: str
    difficulty: int = Field(ge=1, le=5)
    difficulty_band: DifficultyBand
    calculator_allowed: bool
    total_marks: int
    course_key: str
    level: int = Field(ge=1, description="1 for Level 1 (Secondary 1), 2 for Level 2.")
    unit_key: str
    topic_title: str
    lesson_key: str
    lesson_title: str
    progress: QuestionProgress
    saved: bool
    locked: bool = Field(
        description="True on the free plan when the question's lesson is not one of the free first lessons."
    )


class QuestionBankLesson(ApiModel):
    lesson_key: str
    title: str
    question_count: int


class QuestionBankTopic(ApiModel):
    unit_key: str
    title: str
    course_key: str
    level: int
    question_count: int
    tried_count: int
    lessons: list[QuestionBankLesson]


class QuestionBankLevel(ApiModel):
    course_key: str
    level: int
    title: str
    question_count: int


class QuestionBankSubject(ApiModel):
    key: SubjectKey
    title: str
    available: bool


class QuestionBankCounts(ApiModel):
    all: int
    not_tried: int
    missed: int
    saved: int


class QuestionBankResponse(ApiModel):
    subjects: list[QuestionBankSubject]
    levels: list[QuestionBankLevel]
    topics: list[QuestionBankTopic]
    counts: QuestionBankCounts = Field(
        description="Questions per tab for the current topic, difficulty, calculator and search filters."
    )
    total: int = Field(description="Questions matching every filter, including the tab.")
    items: list[QuestionBankItem]
    next_cursor: str | None
    practice_set_limit: int = PRACTICE_SET_LIMIT
    locked_count: int = Field(
        description="Questions in this result that the free plan locks (0 on a paid plan)."
    )


QuestionKey = Annotated[str, StringConstraints(pattern=QUESTION_KEY_PATTERN)]


class CreateBankPracticeSetRequest(ApiModel):
    question_keys: list[QuestionKey] = Field(min_length=1, max_length=PRACTICE_SET_LIMIT)


class SavedQuestionResponse(ApiModel):
    question_key: str
    saved: bool
