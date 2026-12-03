"""Type scores never cover so few questions that they reveal an answer."""

import pytest

from learning_api.gat_learning import MIN_TYPE_QUESTIONS, score_by_type


def result(*counts: int, right: int = 0) -> dict:
    items = [
        {
            "position": 0,
            "type_key": f"gat-type-{index}",
            "type_name": f"Type {index}",
            "payload": {"marks": 1, "correct_choice": "A"},
        }
        for index, count in enumerate(counts)
        for _ in range(count)
    ]
    items = [{**item, "position": position} for position, item in enumerate(items, 1)]
    return score_by_type(items, {position: "A" for position in range(1, right + 1)})


@pytest.mark.parametrize(
    "counts",
    [(1,) * 11 + (2,) * 8 + (3,), (2, 2, 2, 24), (1, 10, 10), (2, 3, 25), (3, 3), (1, 1, 1), (1, 3)],
)
def test_every_row_covers_enough_questions_and_the_rows_add_up(counts):
    scored = result(*counts, right=sum(counts) // 2)
    assert scored["types"]
    assert all(row["max_score"] >= MIN_TYPE_QUESTIONS for row in scored["types"])
    assert sum(row["max_score"] for row in scored["types"]) == scored["max_score"]
    assert sum(row["score"] for row in scored["types"]) == scored["score"]
    assert all(set(row) == {"type_key", "name", "score", "max_score"} for row in scored["types"])


def test_large_types_keep_their_own_row_and_small_ones_share_the_last():
    assert [row["name"] for row in result(5, 1, 2, 4)["types"]] == [
        "Type 0",
        "Type 3",
        "Other puzzle types",
    ]
    assert [row["name"] for row in result(5, 4)["types"]] == ["Type 0", "Type 1"]


def test_a_very_short_form_gets_a_total_only():
    scored = result(1, 1, right=1)
    assert (scored["score"], scored["max_score"], scored["types"]) == (1, 2, [])
