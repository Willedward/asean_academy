"""The learner's Mathematics question bank: browse, save, and practise a chosen set (25 Dec 2026)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Path, Query, Request
from question_bank.models import QUESTION_KEY_PATTERN
from question_bank.practice import PracticeError

from ..course_catalogue import CatalogueError
from ..dependencies import (
    EnrolledLearnerDependency,
    LearnerPageReadRateLimitDependency,
    LearnerProgressWriteRateLimitDependency,
    PracticeServiceDependency,
    PracticeSessionRateLimitDependency,
    QuestionBankServiceDependency,
    plan_upgrade_required,
)
from ..practice_contracts import PracticeSessionResponse
from ..progress_repository import ProgressError
from ..question_bank_browse import (
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    MAX_SEARCH_LENGTH,
    QuestionBankError,
)
from ..question_bank_browse_contracts import (
    BankTab,
    CalculatorFilter,
    CreateBankPracticeSetRequest,
    DifficultyBand,
    QuestionBankResponse,
    SavedQuestionResponse,
)

router = APIRouter(prefix="/api/v1", tags=["question bank"])

QuestionKeyPath = Annotated[str, Path(pattern=QUESTION_KEY_PATTERN)]
IdempotencyHeader = Annotated[str, Header(alias="Idempotency-Key", min_length=1, max_length=200)]
SlugQuery = Annotated[str | None, Query(pattern=r"^[a-z0-9-]+$", max_length=120)]


def _safe(call):
    try:
        return call()
    except (QuestionBankError, PracticeError, CatalogueError, ProgressError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc


# Synchronous handlers run their database reads in FastAPI's worker pool.
@router.get(
    "/question-bank/questions",
    operation_id="browseQuestionBank",
    response_model=QuestionBankResponse,
    summary="Browse the learner's Mathematics question bank by topic, difficulty and progress",
)
def browse_questions(
    service: QuestionBankServiceDependency,
    _rate_limit: LearnerPageReadRateLimitDependency,
    course_key: SlugQuery = None,
    unit_key: SlugQuery = None,
    lesson_key: SlugQuery = None,
    difficulty: Annotated[list[DifficultyBand] | None, Query(max_length=3)] = None,
    calculator: Annotated[CalculatorFilter | None, Query()] = None,
    tab: Annotated[BankTab, Query()] = "all",
    q: Annotated[str | None, Query(max_length=MAX_SEARCH_LENGTH)] = None,
    cursor: Annotated[str | None, Query(min_length=1, max_length=12)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
) -> QuestionBankResponse:
    return _safe(
        lambda: service.browse(
            course_key=course_key,
            unit_key=unit_key,
            lesson_key=lesson_key,
            difficulty=difficulty,
            calculator=calculator,
            tab=tab,
            search=q,
            cursor=cursor,
            limit=limit,
        )
    )


@router.put(
    "/question-bank/saved/{question_key}",
    operation_id="saveBankQuestion",
    response_model=SavedQuestionResponse,
    summary="Save (star) a question in the learner's question bank",
)
def save_question(
    question_key: QuestionKeyPath,
    service: QuestionBankServiceDependency,
    _rate_limit: LearnerProgressWriteRateLimitDependency,
) -> SavedQuestionResponse:
    return _safe(lambda: service.set_saved(question_key, True))


@router.delete(
    "/question-bank/saved/{question_key}",
    operation_id="unsaveBankQuestion",
    response_model=SavedQuestionResponse,
    summary="Remove a question from the learner's saved questions",
)
def unsave_question(
    question_key: QuestionKeyPath,
    service: QuestionBankServiceDependency,
    _rate_limit: LearnerProgressWriteRateLimitDependency,
) -> SavedQuestionResponse:
    return _safe(lambda: service.set_saved(question_key, False))


@router.post(
    "/question-bank/practice-sets",
    operation_id="createBankPracticeSet",
    response_model=PracticeSessionResponse,
    status_code=201,
    summary="Start an idempotent practice session on questions chosen from the bank",
)
def create_practice_set(
    body: CreateBankPracticeSetRequest,
    idempotency_key: IdempotencyHeader,
    bank: QuestionBankServiceDependency,
    practice: PracticeServiceDependency,
    _rate_limit: PracticeSessionRateLimitDependency,
    request: Request,
    learner: EnrolledLearnerDependency,
) -> PracticeSessionResponse:
    entries = _safe(lambda: bank.practice_set(body.question_keys))
    # The free plan: the same first-lesson-of-each-unit rule as lesson practice (paid_access.py).
    if bank.locked_lessons(entries):
        raise plan_upgrade_required("all_lessons")
    return _safe(
        lambda: practice.create_bank_session(
            question_keys=[entry.question_key for entry in entries],
            idempotency_key=idempotency_key,
        )
    )
