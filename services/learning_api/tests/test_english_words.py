"""Words, the daily word list practice: schedule, questions and the learner routes (no database)."""

from __future__ import annotations

from datetime import date, timedelta

import pytest
from test_english_learning import REPOSITORY_ROOT, application, request

from learning_api.course_catalogue import CourseCatalogue
from learning_api.english_words import BLANK, WORD_LIST_KEY, WordBook
from learning_api.english_words_repository import InMemoryWordProgressRepository

TODAY = "/api/v1/english/words/today"
ANSWERS = "/api/v1/english/words/answers"
DAY = date(2026, 12, 21)


@pytest.fixture(scope="module")
def book() -> WordBook:
    return WordBook(CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True).english_word_lists[WORD_LIST_KEY])


class Clock:
    def __init__(self, day: date):
        self.day = day

    def __call__(self) -> date:
        return self.day


def words_app(day: date = DAY, *, allow_drafts: bool = True):
    app = application(allow_drafts=allow_drafts)
    clock = Clock(day)
    app.state.english_words_repository = InMemoryWordProgressRepository(today=clock)
    return app, clock


def answer(app, word_id: str, purpose: str, value: str):
    return request(app, "POST", ANSWERS, json={"word_id": word_id, "purpose": purpose, "answer": value})


def right(book: WordBook, question: dict, word_id: str) -> str:
    entry = book.entries[word_id]
    return entry.meaning if question["kind"] == "meaning" else entry.word


def wrong(book: WordBook, question: dict, word_id: str) -> str:
    return next(option for option in question["options"] if option != right(book, question, word_id))


def learn_today(app, book: WordBook) -> list[str]:
    today = request(app, "GET", TODAY).json()
    ids = []
    for item in today["new_words"]:
        word_id = item["card"]["word_id"]
        assert answer(app, word_id, "new", right(book, item["check"], word_id)).json()["correct"] is True
        ids.append(word_id)
    return ids


def test_new_words_follow_the_list_theme_by_theme(book):
    assert book.order[:5] == [f"wl-feel-00{n}" for n in range(1, 6)]
    first_theme = book.word_list.themes[0]
    assert book.order[: len(first_theme.sequence)] == first_theme.sequence
    tiers = [book.entries[word_id].tier for word_id in first_theme.sequence]
    assert tiers == sorted(tiers)
    assert len(book.order) == len(set(book.order)) == 480


def test_every_word_gets_four_distinct_options_with_one_answer_in_every_kind(book):
    for word_id in book.order:
        kinds = book.kinds_for(word_id)
        assert kinds == ["meaning", "gap", "collocation"], word_id
        for kind in kinds:
            question = book.question(word_id, kind, "learner", "2026-12-21")
            assert len(question.options) == 4 == len({option.lower() for option in question.options}), word_id
            assert question.options.count(question.answer) == 1
            if kind != "meaning":
                assert BLANK in question.text
                assert question.word is None


def test_questions_are_stable_for_a_day_and_change_between_days(book):
    first = book.review_question("wl-feel-001", "learner", DAY)
    assert book.review_question("wl-feel-001", "learner", DAY) == first
    days = {book.review_question("wl-feel-001", "learner", DAY + timedelta(days=n)).kind for n in range(30)}
    assert days == {"meaning", "gap", "collocation"}


def test_gap_blanks_the_form_used_in_the_sentence(book):
    overcome = next(entry for entry in book.entries.values() if entry.word == "overcome")
    question = book.question(overcome.id, "gap", "learner", "day")
    assert "overcame" not in question.text and BLANK in question.text
    assert question.form_may_change is True and question.answer == "overcome"


def test_reviews_come_1_3_7_and_21_days_after_learning(book):
    learned = book.learn("wl-feel-001", DAY, correct=True)
    assert (learned.step, learned.due_on) == (0, DAY + timedelta(days=1))
    progress = learned
    for step, (on, next_due) in enumerate([(1, 3), (3, 7), (7, 21)], start=1):
        progress = book.review(progress, DAY + timedelta(days=on), correct=True)
        assert (progress.step, progress.due_on) == (step, DAY + timedelta(days=next_due))
    finished = book.review(progress, DAY + timedelta(days=21), correct=True)
    assert (finished.step, finished.due_on, finished.reviews_correct) == (4, None, 4)


def test_a_wrong_review_starts_the_word_again_at_the_one_day_step(book):
    progress = book.review(book.learn("wl-feel-001", DAY, correct=False), DAY + timedelta(days=1), correct=True)
    missed_on = DAY + timedelta(days=4)
    reset = book.review(progress, missed_on, correct=False)
    assert (reset.step, reset.ladder_from, reset.due_on, reset.reviews_wrong) == (
        0, missed_on, missed_on + timedelta(days=1), 1
    )
    again = book.review(reset, missed_on + timedelta(days=1), correct=True)
    assert again.due_on == missed_on + timedelta(days=3)


def test_today_sends_cards_and_questions_but_never_an_answer(book):
    app, _ = words_app()
    response = request(app, "GET", TODAY)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["local_date"] == DAY.isoformat() and body["words_per_day"] == 5
    assert body["review_intervals_days"] == [1, 3, 7, 21]
    assert [item["card"]["word_id"] for item in body["new_words"]] == book.order[:5]
    assert body["reviews"] == []
    card = body["new_words"][0]["card"]
    assert {"word", "part_of_speech", "meaning", "example", "collocation", "word_family",
            "note_for_indonesian_speakers"} <= card.keys()
    for item in body["new_words"]:
        assert set(item["check"]) == {"kind", "word", "text", "form_may_change", "options"}
    keys = set()

    def walk(value):
        if isinstance(value, dict):
            keys.update(value)
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)

    walk(body)
    assert not {"answer", "correct", "correct_answer"} & keys


def test_five_new_words_a_day_then_reviews_the_next_day(book):
    app, clock = words_app()
    learned = learn_today(app, book)
    assert len(learned) == 5
    body = request(app, "GET", TODAY).json()
    assert body["new_words"] == [] and body["reviews"] == []
    assert body["summary"]["learned_today"] == 5 and body["summary"]["due_tomorrow"] == 5

    clock.day = DAY + timedelta(days=1)
    body = request(app, "GET", TODAY).json()
    assert [item["card"]["word_id"] for item in body["new_words"]] == book.order[5:10]
    assert [item["word_id"] for item in body["reviews"]] == learned
    first, second = body["reviews"][0], body["reviews"][1]
    passed = answer(app, first["word_id"], "review", right(book, first["question"], first["word_id"])).json()
    assert passed["correct"] is True and passed["step"] == 1
    assert passed["due_on"] == (DAY + timedelta(days=3)).isoformat()
    failed = answer(app, second["word_id"], "review", wrong(book, second["question"], second["word_id"])).json()
    assert failed["correct"] is False and failed["step"] == 0
    assert failed["correct_answer"] == right(book, second["question"], second["word_id"])
    assert failed["due_on"] == (DAY + timedelta(days=2)).isoformat()
    assert failed["card"]["word_id"] == second["word_id"]
    assert len(request(app, "GET", TODAY).json()["reviews"]) == 3


def test_a_repeated_tap_changes_nothing(book):
    app, clock = words_app()
    word_id = learn_today(app, book)[0]
    check = book.new_word_check(word_id, "english-development-learner", DAY)
    again = answer(app, word_id, "new", check.answer).json()
    assert again["already_recorded"] is True and again["summary"]["learned_today"] == 5

    clock.day = DAY + timedelta(days=1)
    review = next(item for item in request(app, "GET", TODAY).json()["reviews"] if item["word_id"] == word_id)
    value = wrong(book, review["question"], word_id)
    assert answer(app, word_id, "review", value).json()["already_recorded"] is False
    repeated = answer(app, word_id, "review", value).json()
    assert repeated["already_recorded"] is True and repeated["step"] == 0
    assert repeated["due_on"] == (DAY + timedelta(days=2)).isoformat()


def test_answers_outside_today_are_refused(book):
    app, clock = words_app()
    later = book.order[7]
    response = answer(app, later, "new", book.entries[later].meaning)
    assert response.status_code == 409 and response.json()["error"]["code"] == "word_not_today"
    response = answer(app, book.order[0], "review", "anything")
    assert response.status_code == 409 and response.json()["error"]["code"] == "word_not_learned"
    response = answer(app, book.order[0], "new", "not one of the options")
    assert response.status_code == 409 and response.json()["error"]["code"] == "word_question_changed"
    word_id = learn_today(app, book)[0]
    clock.day = DAY + timedelta(days=1)
    review = request(app, "GET", TODAY).json()["reviews"][0]
    answer(app, word_id, "review", right(book, review["question"], word_id))
    clock.day = DAY + timedelta(days=2)
    response = answer(app, word_id, "review", book.entries[word_id].word)
    assert response.status_code == 409 and response.json()["error"]["code"] == "word_not_due"
    response = answer(app, "wl-zzz-999", "new", "x")
    assert response.status_code == 404


def test_a_draft_list_is_hidden_without_draft_content():
    app, _ = words_app(allow_drafts=False)
    response = request(app, "GET", TODAY)
    assert response.status_code == 404 and response.json()["error"]["code"] == "word_list_not_found"
