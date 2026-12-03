"""The v2 bank contract, its pictures and its isolation rules. Synthetic items only."""

import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from question_bank.gat_bank import (
    GAT_BANK_PATH,
    GatBank,
    GatBankError,
    bank_question_hash,
    load_gat_bank,
    main,
    question_fingerprint,
    set_fingerprint,
    write_gat_bank,
)
from question_bank.gat_bank_fixture import synthetic_bank
from question_bank.svg_safety import svg_safety_issues

SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">{}</svg>'


def source():
    return synthetic_bank().bank.model_dump(mode="json")


def first(data, pool="test"):
    return next(q for q in data["questions"] if q["pool"] == pool and q["picture"])


def test_the_synthetic_bank_round_trips_through_the_authored_layout(tmp_path):
    original = synthetic_bank(sets=3, choices=8)
    write_gat_bank(tmp_path, original.bank, original.assets)
    loaded = load_gat_bank(tmp_path)
    assert loaded.bank.by_key == original.bank.by_key and loaded.assets == original.assets
    assert load_gat_bank(tmp_path / "missing") is None


@pytest.mark.parametrize(
    "body",
    [
        "<script>alert(1)</script>",
        '<rect onload="x()"/>',
        '<a href="https://example.test"><rect/></a>',
        '<image href="x.png"/>',
        "<foreignObject/>",
        '<rect style="fill:red"/>',
        '<rect fill="url(https://example.test/x)"/>',
        "<!-- note -->",
    ],
)
def test_pictures_that_are_not_plain_drawings_are_refused(body):
    assert svg_safety_issues(SVG.format(body))


def test_plain_drawings_pass_and_external_entities_do_not():
    assert svg_safety_issues(SVG.format('<g><rect fill="url(#p)" width="3"/></g>')) == []
    assert svg_safety_issues('<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + SVG)
    assert svg_safety_issues('<svg xmlns="http://www.w3.org/2000/svg"/>')  # no viewBox


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda q: q["choices"].pop(), "5, 6 or 8"),
        (lambda q: q.update(correct_choice="H"), "identify exactly one"),
        (lambda q: q["choices"][1].update(text=q["choices"][0]["text"]), "different text"),
        (lambda q: q["choices"][1].update(picture=None), "every choice is a picture"),
        (
            lambda q: q["choices"][1]["picture"].update(sha256=q["choices"][0]["picture"]["sha256"]),
            "same picture",
        ),
        (lambda q: q["picture"].update(alt_text="The answer is the second tile."), "mention"),
        (lambda q: q["choices"][0].update(text="The correct tile"), "whether it is right"),
        (lambda q: q["picture"].pop("alt_text"), "alt_text"),
        (lambda q: q.update(difficulty=6), "less than or equal to 5"),
    ],
)
def test_unfair_or_incomplete_questions_are_refused(change, message):
    data = source()
    change(first(data))
    with pytest.raises(ValidationError, match=message):
        GatBank.model_validate(data)


def test_a_prompt_cannot_name_only_the_right_text_choice():
    data = source()
    question = next(q for q in data["questions"] if not q["picture"])
    for choice, text in zip(question["choices"], ("31", "34", "33", "41", "28"), strict=True):
        choice["text"] = text
    question.update(correct_choice="A", prompt="1, 7, 13, 19, 25, 31. What comes next?")
    with pytest.raises(ValidationError, match="Only the right choice"):
        GatBank.model_validate(data)
    question["prompt"] = "1, 7, 13, 19, 25. What comes next?"
    GatBank.model_validate(data)


def test_sets_and_practice_never_share_a_question():
    data = source()
    shared = copy.deepcopy(data)
    shared["sets"][1]["items"][0] = shared["sets"][0]["items"][0]
    with pytest.raises(ValidationError, match="more than one set"):
        GatBank.model_validate(shared)
    mixed = copy.deepcopy(data)
    practice = next(s for s in mixed["sets"] if s["pool"] == "practice")
    practice["items"][0] = mixed["sets"][0]["items"].pop(0)
    with pytest.raises(ValidationError, match="stay apart"):
        GatBank.model_validate(mixed)
    unused = copy.deepcopy(data)
    unused["sets"][0]["items"].pop()
    with pytest.raises(ValidationError, match="belong to one set"):
        GatBank.model_validate(unused)


def test_the_same_puzzle_under_another_key_is_a_repeat():
    data = source()
    original, other = first(data), first(data, "practice")
    other.update(picture=original["picture"], choices=original["choices"])
    other["correct_choice"] = original["correct_choice"]
    with pytest.raises(ValidationError, match="repeats another question"):
        GatBank.model_validate(data)


def test_timing_belongs_to_the_set_and_only_to_tests():
    long = synthetic_bank(questions_per_set=100, duration_seconds=3600).bank
    assert len(long.sets[0].items) == 100 and long.sets[0].duration_seconds == 3600
    data = source()
    data["sets"][-1]["duration_seconds"] = 60
    with pytest.raises(ValidationError, match="practice set has neither"):
        GatBank.model_validate(data)
    data = source()
    data["sets"][1]["rotation"] = 1
    with pytest.raises(ValidationError, match="own rotation"):
        GatBank.model_validate(data)


def test_status_moves_with_the_set_and_keeps_the_approved_hashes():
    draft, published = synthetic_bank().bank, synthetic_bank(status="published").bank
    question = draft.questions[0]
    live = published.by_key[question.stable_key]
    assert bank_question_hash(question) == bank_question_hash(live)
    assert question_fingerprint(question, "Name") == question_fingerprint(live, "Name")
    assert question_fingerprint(question, "Name") != question_fingerprint(question, "Other")
    assert set_fingerprint(draft.sets[0], draft) == set_fingerprint(published.sets[0], published)
    data = source()
    data["sets"][0]["status"] = "published"
    with pytest.raises(ValidationError, match="change status together"):
        GatBank.model_validate(data)


def test_a_new_revision_changes_every_fingerprint_that_depends_on_it():
    before = synthetic_bank().bank
    data = source()
    data["questions"][0]["revision"] = 2
    data["sets"][0]["items"][0]["question_revision"] = 2
    after = GatBank.model_validate(data)
    assert question_fingerprint(before.questions[0], "n") != question_fingerprint(
        after.questions[0], "n"
    )
    assert set_fingerprint(before.sets[0], before) != set_fingerprint(after.sets[0], after)
    assert set_fingerprint(before.sets[1], before) == set_fingerprint(after.sets[1], after)


def test_picture_files_must_match_and_nothing_may_be_left_over(tmp_path):
    original = synthetic_bank()
    write_gat_bank(tmp_path, original.bank, original.assets)
    (question_key, asset_key), _ = next(iter(original.assets.items()))
    path = tmp_path / "assets" / question_key / f"{asset_key}.svg"
    kept = path.read_bytes()
    path.write_bytes(kept + b"\n")
    with pytest.raises(GatBankError, match="recorded hash"):
        load_gat_bank(tmp_path)
    path.unlink()
    with pytest.raises(GatBankError, match="no picture file"):
        load_gat_bank(tmp_path)
    path.write_bytes(kept)
    (tmp_path / "assets" / "stray.svg").write_text("x")
    with pytest.raises(GatBankError, match="not used"):
        load_gat_bank(tmp_path)


def test_generated_bank_schema_matches_the_runtime_contract():
    root = Path(__file__).resolve().parents[2]
    path = root / "backend_resources/gat/schema/bank-v2.schema.json"
    assert json.loads(path.read_text()) == GatBank.model_json_schema()


def test_the_authored_bank_is_valid_if_there_is_one():
    load_gat_bank(Path(__file__).resolve().parents[2] / GAT_BANK_PATH)


def test_command_line_check_reports_the_sets_and_refuses_a_bad_bank(tmp_path, capsys):
    source = synthetic_bank()
    write_gat_bank(tmp_path, source.bank, source.assets)
    assert main([str(tmp_path)]) == 0
    assert "Valid: 8 questions" in capsys.readouterr().out
    next((tmp_path / "assets").glob("*/*.svg")).write_text("<svg/>")
    assert main([str(tmp_path)]) == 1
    assert main([str(tmp_path / "missing")]) == 1
