"""Pure helpers for founder essay marking: rounding, disagreement flags and anchors."""

from __future__ import annotations

from pathlib import Path

import pytest

from learning_api.english_essay_calibration import CalibrationAnchor
from learning_api.essay_calibration_marking import (
    EssayMarkingError,
    SampleImportFile,
    anchor_levels,
    build_anchor_package,
    compare_marks,
    resolve_samples,
    rounded_mean,
)

ROOT = Path(__file__).resolve().parents[3]
CRITERIA = [
    {"criterion_key": key, "title": key.title()}
    for key in (
        "task_fulfilment",
        "organisation_cohesion",
        "development_evidence",
        "language_control",
    )
]


def mark(bands, overall):
    return {
        "criterion_bands": dict(zip([c["criterion_key"] for c in CRITERIA], bands, strict=True)),
        "overall_band": overall,
    }


def sample_file(**overrides):
    item = {
        "sample_key": "fixture-01",
        "prompt_key": "english-essay-prompt-phones-at-school-v1",
        "prompt_revision": 1,
        "intended_level": "middling",
        "case_tags": [],
        "essay_text": "Dummy essay text for tests.",
    }
    item.update(overrides)
    return SampleImportFile.model_validate(
        {"format": "nextscholar-essay-calibration-samples-v1", "samples": [item]}
    )


def test_rounded_mean_rounds_half_up():
    assert rounded_mean([3, 4]) == 4
    assert rounded_mean([2, 3]) == 3
    assert rounded_mean([2, 2, 3]) == 2
    assert rounded_mean([5]) == 5
    with pytest.raises(ValueError):
        rounded_mean([])


def test_compare_flags_only_spreads_larger_than_one_band():
    result = compare_marks(CRITERIA, [mark([3, 2, 4, 1], 3), mark([4, 4, 4, 2], 5)])
    flags = {row.key: row.flagged for row in result["criteria"]}
    assert flags == {
        "task_fulfilment": False,
        "organisation_cohesion": True,
        "development_evidence": False,
        "language_control": False,
    }
    assert result["overall"].flagged and result["overall"].spread == 2
    assert result["flagged_count"] == 2
    assert result["suggested_bands"]["task_fulfilment"] == 4


def test_anchor_levels_prefer_resolution_then_rounded_mean():
    marks = [mark([3, 2, 4, 1], 3), mark([4, 4, 4, 2], 4)]
    levels, source = anchor_levels(CRITERIA, marks, None)
    assert source == "rounded_mean"
    assert levels == {
        "task_fulfilment": 4,
        "organisation_cohesion": 3,
        "development_evidence": 4,
        "language_control": 2,
    }
    resolved = mark([2, 2, 2, 2], 2)
    assert anchor_levels(CRITERIA, marks, resolved) == (resolved["criterion_bands"], "resolved")


def test_resolve_samples_pins_prompt_and_rubric_snapshots():
    [resolved] = resolve_samples(sample_file(case_tags=["very_short"]), ROOT)
    assert resolved["prompt_title"] == "Phones at school"
    assert resolved["rubric_key"] == "english-essay-rubric-instructional-v1"
    assert resolved["rubric_revision"] == 2
    assert len(resolved["rubric_criteria"]) == 4
    with pytest.raises(EssayMarkingError) as missing:
        resolve_samples(sample_file(prompt_revision=99), ROOT)
    assert missing.value.code == "prompt_not_found"


def test_import_file_rejects_unknown_tags_and_duplicate_keys():
    with pytest.raises(ValueError):
        sample_file(case_tags=["typical"])
    with pytest.raises(ValueError):
        SampleImportFile.model_validate(
            {
                "format": "nextscholar-essay-calibration-samples-v1",
                "samples": [sample_file().samples[0].model_dump()] * 2,
            }
        )


def test_package_contains_valid_anchors_and_skips_incomplete_samples():
    [base] = resolve_samples(sample_file(), ROOT)
    keys = [c["criterion_key"] for c in base["rubric_criteria"]]

    def bands(values):
        return {"criterion_bands": dict(zip(keys, values, strict=True)), "overall_band": values[0]}

    entries = [
        (
            {**base, "sample_key": "fixture-a", "case_tags": []},
            [bands([3, 3, 3, 3]), bands([4, 4, 4, 5])],
            None,
        ),
        (
            {**base, "sample_key": "fixture-b", "case_tags": ["off_topic"]},
            [bands([1, 1, 1, 3]), bands([3, 1, 1, 3])],
            bands([1, 1, 1, 3]),
        ),
        ({**base, "sample_key": "fixture-c", "case_tags": []}, [bands([2, 2, 2, 2])], None),
    ]
    package, summary = build_anchor_package(
        entries,
        educator_reference="educator-ref-test",
        provider_name="pending",
        model_name="pending",
        provider_policy_version="pending",
    )
    anchors = {anchor["anchor_key"]: anchor for anchor in package["anchors"]}
    assert set(anchors) == {"anchor-fixture-a", "anchor-fixture-b"}
    for anchor in anchors.values():
        CalibrationAnchor.model_validate(anchor)
    assert anchors["anchor-fixture-a"]["case_tags"] == ["typical"]
    assert anchors["anchor-fixture-a"]["educator_levels"]["language_control"] == 4
    assert anchors["anchor-fixture-b"]["educator_levels"]["task_fulfilment"] == 1
    assert package["candidate_runs"] == []
    assert summary["skipped_sample_keys"] == ["fixture-c"]
    assert summary["level_sources"] == {"rounded_mean": 1, "resolved": 1}
    assert summary["unresolved_disagreement_sample_keys"] == ["fixture-a"]
    assert not summary["anchor_count_within_policy"]
    assert "Dummy essay" not in str(summary)
