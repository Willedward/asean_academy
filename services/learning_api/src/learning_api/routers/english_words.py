"""Authenticated learner routes for Words, the daily word list practice. Part of English for plan access."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..course_catalogue import CatalogueError
from ..dependencies import (
    EnglishWordsServiceDependency,
    PracticeAttemptRateLimitDependency,
    plan_feature,
)
from ..english_words import EnglishWordsError
from ..english_words_contracts import (
    SubmitWordAnswerRequest,
    WordAnswerResponse,
    WordsTodayResponse,
)

router = APIRouter(prefix="/api/v1/english/words", tags=["english"])


def _safe(call):
    try:
        return call()
    except (EnglishWordsError, CatalogueError) as exc:
        status_code = getattr(exc, "status", getattr(exc, "status_code", 400))
        raise HTTPException(status_code=status_code, detail={"code": exc.code, "message": str(exc)}) from exc


@router.get(
    "/today",
    operation_id="getEnglishWordsToday",
    dependencies=[plan_feature("english")],
    response_model=WordsTodayResponse,
    summary="Today's new words and the words due for review, without answers",
)
async def words_today(service: EnglishWordsServiceDependency) -> WordsTodayResponse:
    return _safe(service.today)


@router.post(
    "/answers",
    operation_id="submitEnglishWordAnswer",
    dependencies=[plan_feature("english")],
    response_model=WordAnswerResponse,
    summary="Mark one new-word check or review answer and move the word on its review ladder",
)
async def submit_word_answer(
    body: SubmitWordAnswerRequest,
    service: EnglishWordsServiceDependency,
    _rate_limit: PracticeAttemptRateLimitDependency,
) -> WordAnswerResponse:
    return _safe(lambda: service.answer(body.word_id, body.purpose, body.answer))
