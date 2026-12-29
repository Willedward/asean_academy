"""Words for one authenticated learner: today's session and server-side marking."""

from __future__ import annotations

from datetime import date

from .english_words import WORD_LIST_KEY, EnglishWordsError, WordBook, WordProgress
from .english_words_repository import WordProgressRepository


class EnglishWordsService:
    def __init__(self, catalogue, repository: WordProgressRepository, learner_id: str, *, allow_drafts: bool):
        self.catalogue = catalogue
        self.repository = repository
        self.learner_id = learner_id
        self.allow_drafts = allow_drafts

    def _book(self) -> WordBook:
        word_list = self.catalogue.english_word_lists.get(WORD_LIST_KEY)
        visible = word_list is not None and (
            word_list.status == "published" or (self.allow_drafts and word_list.status in {"draft", "reviewed"})
        )
        if not visible:
            raise EnglishWordsError("word_list_not_found", "Words is not available yet.", 404)
        return book_for(word_list)

    def today(self) -> dict:
        book = self._book()
        day, rows = self.repository.read(self.learner_id, book.list_key)
        new_words = [
            {"card": book.card(word_id), "check": book.new_word_check(word_id, self.learner_id, day).public()}
            for word_id in book.new_words_for(rows, day, book.word_list.words_per_day)
        ]
        reviews = [
            {
                "word_id": word_id,
                "question": book.review_question(word_id, self.learner_id, day).public(),
            }
            for word_id in book.reviews_for(rows, day)
        ]
        return {
            "list_key": book.list_key,
            "list_revision": book.word_list.revision,
            "title": book.word_list.title,
            "local_date": day,
            "words_per_day": book.word_list.words_per_day,
            "review_intervals_days": book.intervals,
            "new_words": new_words,
            "reviews": reviews,
            "summary": book.summary(rows, day),
        }

    def answer(self, word_id: str, purpose: str, answer: str) -> dict:
        book = self._book()
        book.entry(word_id)

        def change(day: date, rows: dict[str, WordProgress]):
            existing = rows.get(word_id)
            if purpose == "new":
                question = book.new_word_check(word_id, self.learner_id, day)
                if existing is not None:
                    # Already learned: a repeated tap on the same day is answered without a change.
                    if existing.learned_on != day:
                        raise EnglishWordsError("word_already_learned", "You have already learned this word.", 409)
                    return None, self._result(book, word_id, purpose, question, answer, existing, rows, day, True)
                if word_id not in book.new_words_for(rows, day, book.word_list.words_per_day):
                    raise EnglishWordsError(
                        "word_not_today", "This word is not one of today's new words. Reload Words.", 409
                    )
                self._require_option(question, answer)
                saved = book.learn(word_id, day, answer == question.answer)
            else:
                if existing is None:
                    raise EnglishWordsError("word_not_learned", "Learn this word before reviewing it.", 409)
                question = book.review_question(word_id, self.learner_id, day)
                if existing.due_on is None or existing.due_on > day:
                    if existing.last_answered_on == day:
                        # Answered already today (a repeated tap): answered without a change.
                        return None, self._result(book, word_id, purpose, question, answer, existing, rows, day, True)
                    raise EnglishWordsError("word_not_due", "This word is not due for review today.", 409)
                self._require_option(question, answer)
                saved = book.review(existing, day, answer == question.answer)
            rows[word_id] = saved
            return saved, self._result(book, word_id, purpose, question, answer, saved, rows, day, False)

        return self.repository.change(self.learner_id, book.list_key, change)

    @staticmethod
    def _require_option(question, answer: str) -> None:
        if answer not in question.options:
            # The day changed between loading and answering, so today's question is a different one.
            raise EnglishWordsError("word_question_changed", "This question has changed. Reload Words.", 409)

    @staticmethod
    def _result(book, word_id, purpose, question, answer, progress, rows, day, repeated) -> dict:
        return {
            "word_id": word_id,
            "purpose": purpose,
            "correct": answer == question.answer,
            "correct_answer": question.answer,
            "already_recorded": repeated,
            "card": book.card(word_id),
            "step": progress.step,
            "due_on": progress.due_on,
            "finished": progress.due_on is None,
            "summary": book.summary(rows, day),
        }


_BOOKS: dict[int, WordBook] = {}


def book_for(word_list) -> WordBook:
    """One WordBook per validated list object (the catalogue caches the list)."""
    book = _BOOKS.get(id(word_list))
    if book is None or book.word_list is not word_list:
        book = WordBook(word_list)
        _BOOKS[id(word_list)] = book
    return book
