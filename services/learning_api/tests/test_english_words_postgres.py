"""Words progress on disposable PostgreSQL: storage, the learner's day, and row-level security."""

from __future__ import annotations

from datetime import timedelta

import psycopg
import pytest
from test_learner_preferences_postgres import _learners
from test_two_course_postgres import _request

from learning_api.course_catalogue import CourseCatalogue
from learning_api.english_words import WORD_LIST_KEY, WordBook

pytestmark = pytest.mark.postgres
TODAY = "/api/v1/english/words/today"
ANSWERS = "/api/v1/english/words/answers"


@pytest.fixture(scope="module")
def book():
    from test_two_course_postgres import ROOT

    return WordBook(CourseCatalogue(ROOT, allow_drafts=True).english_word_lists[WORD_LIST_KEY])


def _right(book, question, word_id):
    entry = book.entries[word_id]
    return entry.meaning if question["kind"] == "meaning" else entry.word


def _answer(app, token, word_id, purpose, value):
    return _request(app, "POST", ANSWERS, token, json={"word_id": word_id, "purpose": purpose, "answer": value})


def _rows(url, learner_id):
    with psycopg.connect(url) as connection:
        return connection.execute(
            """select word_id, step, learned_on, ladder_from, due_on, last_correct
               from english_word_progress where student_id = %s order by word_id""",
            (learner_id,),
        ).fetchall()


def _days_pass(url, learner_id, days):
    """Move a learner's progress into the past instead of moving the database clock."""
    with psycopg.connect(url) as connection:
        connection.execute(
            """update english_word_progress set learned_on = learned_on - %(d)s, ladder_from = ladder_from - %(d)s,
                   due_on = due_on - %(d)s, last_answered_on = last_answered_on - %(d)s
               where student_id = %(s)s""",
            {"d": days, "s": learner_id},
        )


def test_words_are_stored_per_learner_on_the_learner_day(book):
    url, app, ids, tokens, _ = _learners(2)
    first = _request(app, "GET", TODAY, tokens[0])
    assert first.status_code == 200, first.text
    body = first.json()
    with psycopg.connect(url) as connection:
        local = connection.execute("select (now() at time zone 'Asia/Jakarta')::date").fetchone()[0]
    assert body["local_date"] == local.isoformat()
    for item in body["new_words"]:
        word_id = item["card"]["word_id"]
        response = _answer(app, tokens[0], word_id, "new", _right(book, item["check"], word_id))
        assert response.status_code == 200, response.text
    rows = _rows(url, ids[0])
    assert [row[0] for row in rows] == book.order[:5]
    assert all(row[1] == 0 and row[2] == local and row[4] == local + timedelta(days=1) for row in rows)
    assert _rows(url, ids[1]) == []
    assert _request(app, "GET", TODAY, tokens[0]).json()["new_words"] == []
    assert len(_request(app, "GET", TODAY, tokens[1]).json()["new_words"]) == 5

    _days_pass(url, ids[0], 1)
    body = _request(app, "GET", TODAY, tokens[0]).json()
    assert [item["word_id"] for item in body["reviews"]] == book.order[:5]
    assert [item["card"]["word_id"] for item in body["new_words"]] == book.order[5:10]
    review = body["reviews"][0]
    wrong = next(o for o in review["question"]["options"] if o != _right(book, review["question"], review["word_id"]))
    result = _answer(app, tokens[0], review["word_id"], "review", wrong).json()
    assert result["correct"] is False and result["step"] == 0
    row = next(row for row in _rows(url, ids[0]) if row[0] == review["word_id"])
    assert (row[1], row[3], row[5]) == (0, local, False)
    review = body["reviews"][1]
    result = _answer(app, tokens[0], review["word_id"], "review", _right(book, review["question"], review["word_id"]))
    assert result.json()["step"] == 1


def test_learners_read_only_their_own_progress_and_cannot_write(book):
    url, app, ids, tokens, _ = _learners(2)
    for index in (0, 1):
        item = _request(app, "GET", TODAY, tokens[index]).json()["new_words"][0]
        _answer(app, tokens[index], item["card"]["word_id"], "new", item["check"]["options"][0])
    with psycopg.connect(url) as connection:
        connection.execute("set local role authenticated")
        connection.execute("select set_config('request.jwt.claim.sub', %s, true)", (ids[0],))
        seen = connection.execute("select distinct student_id::text from english_word_progress").fetchall()
        assert seen == [(ids[0],)]
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(
                "update english_word_progress set step = 3 where student_id = %s", (ids[0],)
            )
    with psycopg.connect(url) as connection:
        connection.execute("set local role authenticated")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute("select count(*) from english_word_list_entries")
    with psycopg.connect(url) as connection:
        connection.execute("set local role anon")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute("select count(*) from english_word_progress")


def test_word_progress_goes_with_the_account():
    url = _learners(1)[0]
    with psycopg.connect(url) as connection:
        rule = connection.execute(
            """select confdeltype from pg_constraint
               where conrelid = 'english_word_progress'::regclass and confrelid = 'auth.users'::regclass"""
        ).fetchone()
    assert rule == ("c",)


def test_importing_the_same_list_again_rewrites_nothing(book):
    from question_bank.english_word_list_repository import WordListImporter
    from test_two_course_postgres import ROOT

    url = _learners(1)[0]
    # Autocommit: each import is its own transaction, so a rewritten row would get a new xmin.
    with psycopg.connect(url, autocommit=True) as connection:
        result = WordListImporter(connection).import_all(ROOT / "backend_resources/english/v1")
        assert result == [{"list_key": WORD_LIST_KEY, "revision": 1, "words": 480}]
        before = connection.execute("select max(xmin::text::bigint) from english_word_list_entries").fetchone()
        WordListImporter(connection).import_all(ROOT / "backend_resources/english/v1")
        after = connection.execute("select max(xmin::text::bigint) from english_word_list_entries").fetchone()
        assert before == after
        order = connection.execute(
            "select word_id from english_word_list_entries where list_key = %s order by position", (WORD_LIST_KEY,)
        ).fetchall()
    assert [row[0] for row in order] == book.order
