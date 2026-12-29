"""Server-side validation of learner preferences and the safe lists."""

from datetime import date

import pytest
from test_identity import application, request

from learning_api.learner_preferences import (
    PreferenceError,
    nickname_for_key,
    normalise_hornbill_name,
    preferences_payload,
    safe_names_payload,
    validate_changes,
    validate_test_month,
)

TODAY = date(2026, 12, 3)


def _code(call) -> str:
    with pytest.raises(PreferenceError) as error:
        call()
    assert error.value.status == 422
    return error.value.code


def test_hornbill_name_is_trimmed_and_inner_spaces_collapse():
    assert normalise_hornbill_name("  Enggi   the  Bold ") == "Enggi the Bold"
    assert normalise_hornbill_name("A" * 24) == "A" * 24
    # Any whitespace, including a pasted line break, becomes one space.
    assert normalise_hornbill_name("Si\nParuh") == "Si Paruh"


@pytest.mark.parametrize(
    "value", ["", "   ", "A" * 25, "Enggi2", "Enggi!", "En_ggi", "Ènggi", "<b>Enggi</b>"]
)
def test_hornbill_name_allows_only_1_to_24_letters_and_spaces(value):
    assert _code(lambda: normalise_hornbill_name(value)) == "hornbill_name_invalid"


@pytest.mark.parametrize("value", ["Shit", "s h i t", "Big Bangsat", "Mr Dick", "anjing", "KONTOL"])
def test_hornbill_name_is_screened_against_the_block_list(value):
    assert _code(lambda: normalise_hornbill_name(value)) == "hornbill_name_not_allowed"


@pytest.mark.parametrize("value", ["Cassie", "Dickens", "Hello", "Assam", "Babirusa", "Taiga"])
def test_block_list_does_not_refuse_ordinary_names_that_contain_a_short_word(value):
    assert normalise_hornbill_name(value) == value


def test_test_month_is_unsure_or_a_month_from_now_to_three_years_ahead():
    assert validate_test_month("unsure", TODAY) == "unsure"
    assert validate_test_month("2026-12", TODAY) == "2026-12"
    assert validate_test_month("2027-04", TODAY) == "2027-04"
    assert validate_test_month("2029-12", TODAY) == "2029-12"
    assert _code(lambda: validate_test_month("2026-11", TODAY)) == "test_month_out_of_range"
    assert _code(lambda: validate_test_month("2030-01", TODAY)) == "test_month_out_of_range"
    for value in ("April 2027", "2027-13", "2027-4", "27-04", "2027-04-10", ""):
        assert _code(lambda value=value: validate_test_month(value, TODAY)) == "test_month_invalid"


def test_nicknames_and_avatars_come_only_from_the_safe_lists():
    assert nickname_for_key("swift-hornbill-27") == "Swift Hornbill 27"
    for key in ("swift-hornbill-09", "swift-hornbill-100", "rude-hornbill-27", "swift-dragon-27",
                "Swift Hornbill 27", "swift-hornbill", ""):
        assert nickname_for_key(key) is None
        assert _code(lambda key=key: validate_changes({"league_nickname_key": key}, TODAY)) == (
            "league_nickname_not_allowed"
        )
    assert validate_changes({"avatar_key": "turtle"}, TODAY) == {"avatar_key": "turtle"}
    assert _code(lambda: validate_changes({"avatar_key": "dragon"}, TODAY)) == "avatar_not_allowed"


def test_partial_updates_validate_each_field_and_null_clears():
    cleaned = validate_changes(
        {"hornbill_name": " Enggi ", "look": "focus", "focus_outfits": True, "test_month": None},
        TODAY,
    )
    assert cleaned == {
        "hornbill_name": "Enggi",
        "look": "focus",
        "focus_outfits": True,
        "test_month": None,
    }
    assert _code(lambda: validate_changes({}, TODAY)) == "preferences_empty"
    assert _code(lambda: validate_changes({"look": "dark"}, TODAY)) == "look_invalid"
    assert _code(lambda: validate_changes({"focus_outfits": "yes"}, TODAY)) == (
        "focus_outfits_invalid"
    )
    assert _code(lambda: validate_changes({"role": "academic_admin"}, TODAY)) == (
        "preferences_invalid"
    )


def test_defaults_are_nulls_and_the_nickname_text_is_derived_on_the_server():
    assert preferences_payload(None) == {
        "hornbill_name": None,
        "look": None,
        "focus_outfits": None,
        "test_month": None,
        "league_nickname_key": None,
        "league_nickname": None,
        "avatar_key": None,
        "study_days": None,
        "study_mix": None,
        "updated_at": None,
    }
    assert preferences_payload({"league_nickname_key": "calm-otter-42"})["league_nickname"] == (
        "Calm Otter 42"
    )


def test_safe_names_are_marked_pending_and_every_listed_combination_validates():
    names = safe_names_payload()
    assert names["approval_status"] == "pending_review"
    assert len(names["nickname"]["adjectives"]) == 14
    assert len(names["nickname"]["animals"]) == 12
    assert (names["nickname"]["number_min"], names["nickname"]["number_max"]) == (10, 99)
    assert [avatar["key"] for avatar in names["avatars"]] == [
        "bird", "fish", "turtle", "rabbit", "squirrel", "cat", "snail", "shell",
    ]
    for adjective in names["nickname"]["adjectives"]:
        for animal in names["nickname"]["animals"]:
            key = f"{adjective['key']}-{animal['key']}-10"
            assert nickname_for_key(key) == f"{adjective['label']} {animal['label']} 10"


def test_safe_names_route_requires_sign_in_and_preferences_need_postgresql(tmp_path):
    app = application(tmp_path)

    assert request(app, "GET", "/api/v1/me/safe-names").status_code == 401
    listed = request(app, "GET", "/api/v1/me/safe-names", "token-a")
    assert listed.status_code == 200, listed.text
    assert listed.json()["approval_status"] == "pending_review"

    anonymous = request(app, "PATCH", "/api/v1/me/preferences", json={"look": "focus"})
    assert anonymous.status_code == 401
    unconfigured = request(
        app, "PATCH", "/api/v1/me/preferences", "token-a", json={"look": "focus"}
    )
    assert unconfigured.status_code == 503
    assert unconfigured.json()["error"]["code"] == "learner_preferences_not_configured"


def test_study_plan_needs_seven_days_and_at_least_three():
    week = [True, True, True, False, True, False, False]
    cleaned = validate_changes({"study_days": week, "study_mix": "maths"}, date(2026, 12, 5))
    assert cleaned == {"study_days": "1110100", "study_mix": "maths"}
    assert preferences_payload(cleaned)["study_days"] == week
    for bad, code in (
        ([True] * 6, "study_days_invalid"),
        ([1, 1, 1, 0, 0, 0, 0], "study_days_invalid"),
        ([True, True, False, False, False, False, False], "study_days_too_few"),
    ):
        with pytest.raises(PreferenceError) as refused:
            validate_changes({"study_days": bad}, date(2026, 12, 5))
        assert refused.value.code == code
    with pytest.raises(PreferenceError):
        validate_changes({"study_mix": "gat"}, date(2026, 12, 5))
