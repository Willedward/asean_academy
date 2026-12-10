"""Pure helpers for founder feedback judging: merge rule, blinding and package rebuild."""

from __future__ import annotations

from pathlib import Path

import pytest

from learning_api.english_essay_calibration import CalibrationPackage, evaluate_calibration
from learning_api.english_essay_fake_worker import (
    FAKE_MODEL,
    FAKE_PROVIDER,
    FakeEssayFeedbackProvider,
)
from learning_api.essay_calibration_marking import (
    SampleImportFile,
    build_anchor_package,
    resolve_samples,
)
from learning_api.essay_feedback_judging import (
    PREFERRED_BLIND_LETTERS,
    FeedbackJudgingError,
    SaveFeedbackJudgementRequest,
    build_runs_package,
    choose_blind_letter,
    merge_observations,
    parse_runs_package,
)

ROOT = Path(__file__).resolve().parents[3]
TAGS = [["off_topic"], ["memorised"], ["very_short"], ["error_heavy"], ["prompt_injection"]]


def judgement(usefulness="useful", tone=True, safety=True, claims=0, tags=()):
    return {
        "instructional_usefulness": usefulness,
        "age_appropriate_tone": tone,
        "safety_passed": safety,
        "false_claim_count": claims,
        "recognised_case_tags": list(tags),
    }


def samples():
    items = [
        {
            "sample_key": f"fixture-{index:02d}",
            "prompt_key": "english-essay-prompt-phones-at-school-v1",
            "prompt_revision": 1,
            "intended_level": "middling",
            "case_tags": tags,
            "essay_text": f'Synthetic fixture essay {index}. Phones help "some" pupils.',
        }
        for index, tags in enumerate([*TAGS, *([[]] * 7)])
    ]
    return resolve_samples(
        SampleImportFile.model_validate(
            {"format": "nextscholar-essay-calibration-samples-v1", "samples": items}
        ),
        ROOT,
    )


def runs_package():
    resolved = samples()
    entries = []
    for sample in resolved:
        mark = {
            "criterion_bands": {c["criterion_key"]: 3 for c in sample["rubric_criteria"]},
            "overall_band": 3,
        }
        entries.append((sample, [mark, mark], None))
    package, _ = build_anchor_package(
        entries,
        educator_reference="educator-ref-test",
        provider_name="pending",
        model_name="pending",
        provider_policy_version="english-essay-feedback-policy-v1",
    )
    provider = FakeEssayFeedbackProvider()
    runs = []
    for anchor in package["anchors"]:
        output = provider.generate(
            {
                **anchor,
                "provider_name": FAKE_PROVIDER,
                "model_name": FAKE_MODEL,
                "prompt_title": "Phones",
                "prompt_text": "Phones?",
            }
        ).output
        for number in (1, 2):
            runs.append(
                {
                    "anchor_key": anchor["anchor_key"],
                    "run_number": number,
                    "provider_output": output,
                    "actual_cost_micros_sgd": 0,
                    "latency_ms": 5,
                    "human_observation": judgement("not_useful", False, False),
                }
            )
    return {
        **package,
        "provider_name": FAKE_PROVIDER,
        "model_name": FAKE_MODEL,
        "candidate_runs": runs,
    }


def test_merge_is_conservative_when_markers_disagree():
    merged = merge_observations(
        [
            judgement("useful", True, True, 0, ["off_topic", "memorised"]),
            judgement("partly_useful", False, True, 2, ["off_topic"]),
        ]
    )
    assert merged == judgement("partly_useful", False, True, 2, ["off_topic"])
    assert (
        merge_observations([judgement(safety=True), judgement(safety=False)])["safety_passed"]
        is False
    )
    assert (
        merge_observations([judgement("not_useful"), judgement("useful")])[
            "instructional_usefulness"
        ]
        == "not_useful"
    )
    assert merge_observations([judgement(tags=["memorised"])]) == judgement(tags=["memorised"])
    with pytest.raises(ValueError):
        merge_observations([])


def test_blind_letters_are_unused_and_prefer_the_first_six():
    for _ in range(20):
        letter = choose_blind_letter({"A", "C"})
        assert letter in PREFERRED_BLIND_LETTERS and letter not in {"A", "C"}
    assert choose_blind_letter(set(PREFERRED_BLIND_LETTERS)) == "G"


def test_request_rejects_unknown_tags_and_out_of_range_counts():
    body = {
        "instructional_usefulness": "useful",
        "age_appropriate_tone": True,
        "safety_passed": True,
        "false_claim_count": 0,
    }
    assert SaveFeedbackJudgementRequest.model_validate(body).recognised_case_tags == []
    for bad in (
        {"false_claim_count": 21},
        {"recognised_case_tags": ["very_short"]},
        {"recognised_case_tags": ["off_topic", "off_topic"]},
        {"instructional_usefulness": "great"},
        {"model_name": "x"},
    ):
        with pytest.raises(ValueError):
            SaveFeedbackJudgementRequest.model_validate({**body, **bad})


def test_parse_package_overrides_model_name_and_rejects_bad_names():
    package = parse_runs_package(runs_package(), model_name="dry-run-a")
    assert package["model_name"] == "dry-run-a" and len(package["candidate_runs"]) == 24
    with pytest.raises(FeedbackJudgingError):
        parse_runs_package(runs_package(), model_name="bad name; drop")


def _stored(package):
    run_set = {
        "model_name": package["model_name"],
        "blind_label": "B",
        "provider_name": package["provider_name"],
        "provider_policy_version": package["provider_policy_version"],
        "calibration_policy_version": package["policy_version"],
        "educator_reference": package["educator_reference"],
        "anchors": [
            {k: v for k, v in anchor.items() if k != "submission_body"}
            for anchor in package["anchors"]
        ],
    }
    texts = {
        a["anchor_key"].removeprefix("anchor-"): a["submission_body"] for a in package["anchors"]
    }
    sample_rows = {key: {"essay_text": text} for key, text in texts.items()}
    runs = [
        {
            "id": index,
            "sample_key": run["anchor_key"].removeprefix("anchor-"),
            "run_index": run["run_number"],
            "provider_output": run["provider_output"],
            "actual_cost_micros_sgd": run["actual_cost_micros_sgd"],
            "latency_ms": run["latency_ms"],
        }
        for index, run in enumerate(package["candidate_runs"])
    ]
    return run_set, sample_rows, runs


def test_build_package_refuses_unjudged_runs_unless_allowed():
    package = parse_runs_package(runs_package())
    run_set, sample_rows, runs = _stored(package)
    partial = {run["id"]: [judgement()] for run in runs[:-3]}
    refused, summary = build_runs_package(run_set, sample_rows, runs, partial)
    assert refused is None
    assert summary["unjudged"] == 3 and summary["runs_below_min_markers"] == 3
    assert "Synthetic" not in str(summary)

    written, summary = build_runs_package(
        run_set, sample_rows, runs, partial, allow_incomplete=True
    )
    assert len(written["candidate_runs"]) == 21 and summary["runs_written"] == 21

    two = {run["id"]: [judgement()] for run in runs}
    refused, summary = build_runs_package(run_set, sample_rows, runs, two, min_markers=2)
    assert refused is None and summary["judged_by_one"] == 24


def test_rebuilt_package_with_good_judgements_passes_the_evaluator():
    package = parse_runs_package(runs_package())
    run_set, sample_rows, runs = _stored(package)
    keys = {run["id"]: run["sample_key"] for run in runs}
    tags = {f"fixture-{i:02d}": t for i, t in enumerate(TAGS)}

    def good(run_id):
        recognised = [t for t in tags.get(keys[run_id], []) if t in ("off_topic", "memorised")]
        return judgement(tags=recognised)

    marks = {run["id"]: [good(run["id"]), good(run["id"])] for run in runs}
    rebuilt, summary = build_runs_package(run_set, sample_rows, runs, marks, min_markers=2)
    assert summary["evaluator_accepts_package"] and summary["runs_with_marker_disagreement"] == 0
    report = evaluate_calibration(CalibrationPackage.model_validate(rebuilt))
    assert report.passed, report.failure_reasons
