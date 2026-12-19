"""Learner contracts for Words, the daily word list practice."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import Field

from .contracts import ApiModel


class WordCardResponse(ApiModel):
    word_id: str
    word: str
    part_of_speech: str
    meaning: str
    example: str
    collocation: str
    word_family: list[str]
    note_for_indonesian_speakers: str | None
    theme_key: str
    theme_title: str
    tier: int


class WordQuestionResponse(ApiModel):
    # meaning: pick what `word` means. gap: pick the word for the gap in `text` (the example sentence).
    # collocation: pick the word that completes the phrase in `text`.
    kind: Literal["meaning", "gap", "collocation"]
    word: str | None
    text: str | None
    # True when the sentence uses another form of the word (overcame for overcome).
    form_may_change: bool
    options: list[str] = Field(min_length=2, max_length=4)


class NewWordResponse(ApiModel):
    card: WordCardResponse
    check: WordQuestionResponse


class ReviewWordResponse(ApiModel):
    word_id: str
    question: WordQuestionResponse


class WordsSummaryResponse(ApiModel):
    learned_today: int
    learned_total: int
    due_today: int
    due_tomorrow: int
    finished_total: int
    words_in_list: int


class WordsTodayResponse(ApiModel):
    list_key: str
    list_revision: int
    title: str
    local_date: date
    words_per_day: int
    review_intervals_days: list[int]
    new_words: list[NewWordResponse]
    reviews: list[ReviewWordResponse]
    summary: WordsSummaryResponse


class SubmitWordAnswerRequest(ApiModel):
    word_id: str = Field(pattern=r"^wl-[a-z]{3,6}-[0-9]{3}$")
    purpose: Literal["new", "review"]
    answer: str = Field(min_length=1, max_length=300)


class WordAnswerResponse(ApiModel):
    word_id: str
    purpose: Literal["new", "review"]
    correct: bool
    correct_answer: str
    # True when this word was already answered today: nothing changed.
    already_recorded: bool
    card: WordCardResponse
    step: int
    due_on: date | None
    finished: bool
    summary: WordsSummaryResponse
