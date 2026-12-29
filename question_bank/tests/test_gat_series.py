"""The harder number series: one fair answer each, and a clean swap into the bank."""

import pytest

from question_bank.gat_series import SERIES, apply_series, predictions, series_question


@pytest.mark.parametrize("key", SERIES)
def test_each_number_series_has_one_next_number(key):
    item = SERIES[key]
    found = predictions(item.shown)
    assert found and set(found.values()) == {item.answer}
    assert len({item.answer, *item.traps}) == 5 and min(item.traps) >= 0


def test_the_check_notices_a_series_with_two_fair_answers():
    assert len(set(predictions((1, 2, 4, 8, 16)).values())) == 1
    assert len(set(predictions((2, 4, 6, 12, 14)).values())) == 1
    assert not predictions((3, 1, 4, 1, 5, 9))


def _question(key, status="draft", revision=1):
    return {"stable_key": key, "revision": revision, "status": status, "prompt": "old"}


def test_series_question_marks_the_right_choice():
    key = next(iter(SERIES))
    question = series_question(_question(key))
    chosen = next(c for c in question["choices"] if c["key"] == question["correct_choice"])
    assert question["revision"] == 2 and chosen["text"] == str(SERIES[key].answer)


def test_apply_series_moves_sets_that_use_them_to_a_new_revision():
    keys = list(SERIES)
    data = {
        "questions": [_question(k) for k in keys] + [_question("other")],
        "sets": [
            {"revision": 1, "items": [{"question_key": keys[0], "question_revision": 1}]},
            {"revision": 1, "items": [{"question_key": "other", "question_revision": 1}]},
        ],
    }
    result = apply_series(data)
    assert [s["revision"] for s in result["sets"]] == [2, 1]
    assert result["sets"][0]["items"][0]["question_revision"] == 2
    assert data["questions"][0]["revision"] == 1  # the input is left alone
    with pytest.raises(SystemExit):
        apply_series(result)  # never applied twice


def test_apply_series_refuses_questions_that_are_no_longer_drafts():
    keys = list(SERIES)
    data = {"questions": [_question(k, "published") for k in keys], "sets": []}
    with pytest.raises(SystemExit):
        apply_series(data)
