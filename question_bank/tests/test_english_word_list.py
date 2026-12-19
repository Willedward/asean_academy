import copy
import json

import pytest

from question_bank.cli import main
from question_bank.english_word_list import (
    validate_word_list,
    validate_word_lists,
    word_list_overlap,
)


@pytest.fixture(scope="session")
def english_root(repository_root):
    return repository_root / "backend_resources/english/v1"


@pytest.fixture(scope="session")
def word_list_path(english_root):
    return english_root / "word_list/sec3-entry-words-v1.json"


@pytest.fixture
def word_list_data(word_list_path):
    return json.loads(word_list_path.read_text())


def _write(tmp_path, data):
    path = tmp_path / "words.json"
    path.write_text(json.dumps(data))
    return path


def _codes(report):
    return {issue.code for issue in report.errors}


def _small_list(data, size=3):
    """A two-theme list cut down to a few entries for focused failure checks."""
    small = copy.deepcopy(data)
    small["themes"] = small["themes"][:2]
    keep = []
    for theme in small["themes"]:
        theme["sequence"] = theme["sequence"][:size]
        keep.extend(theme["sequence"])
    small["entries"] = [entry for entry in small["entries"] if entry["id"] in keep]
    return small


def test_shipped_word_list_is_valid(english_root):
    results = validate_word_lists(english_root)
    assert results, "expected at least one word list"
    for path, report in results:
        assert report.valid, (path, report.as_dict()["issues"][:5])


def test_shipped_word_list_shape(word_list_path, english_root):
    report = validate_word_list(word_list_path)
    word_list = report.word_list
    assert 400 <= len(word_list.entries) <= 600
    assert 10 <= len(word_list.themes) <= 14
    assert word_list.words_per_day == 5
    assert word_list.review_intervals_days == [1, 3, 7, 21]
    tiers = {entry.tier for entry in word_list.entries}
    assert tiers == {1, 2, 3}
    for theme in word_list.themes:
        first_day = [entry.tier for entry in word_list.entries if entry.id in theme.sequence[:5]]
        assert first_day == [1] * 5, theme.key
    assert any(entry.note_for_indonesian_speakers for entry in word_list.entries)
    overlap = word_list_overlap(word_list, english_root)
    assert set(overlap) == {"ev_targets", "eb_bank_words"}


def test_cli_validates_word_lists(english_root, capsys):
    assert main(["english-word-list-validate", str(english_root)]) == 0
    output = json.loads(capsys.readouterr().out)
    assert all(report["valid"] for report in output.values())


def test_small_list_passes_when_count_limits_are_relaxed(tmp_path, word_list_data):
    path = _write(tmp_path, _small_list(word_list_data))
    report = validate_word_list(path, min_words=1, max_words=10)
    assert report.valid, report.as_dict()["issues"]


def test_count_outside_range_fails(tmp_path, word_list_data):
    report = validate_word_list(_write(tmp_path, _small_list(word_list_data)))
    assert "entry_count" in _codes(report)


def test_duplicate_id_and_word_fail(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    first, second = data["entries"][0], data["entries"][1]
    second["word"] = first["word"].upper()
    second["id"] = first["id"]
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert {"duplicate_id", "duplicate_word"} <= _codes(report)


def test_example_must_use_word_or_listed_form(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    entry = data["entries"][0]
    entry["example"] = "This sentence leaves the word out entirely."
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert "example_missing_word" in _codes(report)


def test_inflection_in_word_family_is_accepted(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    entry = data["entries"][0]
    entry["word"] = "fluctuate"
    entry["word_family"] = ["fluctuates"]
    entry["example"] = "Prices fluctuates a lot."
    entry["collocation"] = "fluctuate wildly"
    assert "example_missing_word" not in _codes(
        validate_word_list(_write(tmp_path, data), min_words=1)
    )
    entry["word_family"] = []
    assert "example_missing_word" in _codes(validate_word_list(_write(tmp_path, data), min_words=1))


def test_length_limits_and_sentence_shape(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    entry = data["entries"][0]
    entry["meaning"] = " ".join(["word"] * 16)
    entry["example"] = entry["word"] + " " + " ".join(["more"] * 20)
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert {"meaning_length", "example_length", "example_sentence"} <= _codes(report)


def test_unknown_theme_and_bad_sequence_fail(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    data["entries"][0]["theme"] = "not_a_theme"
    data["themes"][0]["sequence"].append("wl-none-999")
    data["themes"][1]["sequence"].pop()
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert {
        "unknown_theme",
        "sequence_unknown_id",
        "sequence_missing",
    } <= _codes(report)


def test_sequence_must_not_go_down_a_tier(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    first_id = data["themes"][0]["sequence"][0]
    for entry in data["entries"]:
        if entry["id"] == first_id:
            entry["tier"] = 3
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert "sequence_tier_order" in _codes(report)


def test_missing_required_field_is_a_schema_error(tmp_path, word_list_data):
    data = _small_list(word_list_data)
    del data["entries"][0]["collocation"]
    report = validate_word_list(_write(tmp_path, data), min_words=1)
    assert _codes(report) == {"word_list_schema"}


def test_unknown_source_ref_fails(tmp_path, word_list_data, english_root):
    data = _small_list(word_list_data)
    data["provenance"]["source_refs"] = ["made-up-source"]
    report = validate_word_list(
        _write(tmp_path, data), sources_path=english_root / "sources.json", min_words=1
    )
    assert "unknown_source" in _codes(report)
