"""Known totals, replay, missing cost evidence, calendar and private export boundaries."""

import copy
import csv
import importlib.util
import io
import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from learning_api.ai_cost_report import build_report, extract_report, facts_csv, period_bounds

NOW = datetime(2026, 11, 25, tzinfo=UTC)
ROOT = Path(__file__).resolve().parents[3]


def row(key="one", **overrides):
    return {
        "feature": "tutor",
        "reservation_id": key,
        "learner_id": "private-student-id",
        "activity_id": "session-id",
        "status": "committed" if overrides.get("feature") == "essay_feedback" else "reconciled",
        "created_at": NOW,
        "completed_at": NOW,
        "reserved_cost_micros_sgd": 1000,
        "actual_cost_micros_sgd": 101,
        "input_tokens": 20,
        "output_tokens": 10,
        "provider_name": "synthetic",
        "model_name": "synthetic-tutor-v1",
        "policy_version": "policy-v1",
        "routing_mode": "shadow",
        "route_decision_id": "route-one",
        "terminal_events": [{"id": "event-one", "cost_micros_sgd": 101}],
        **overrides,
    }


def report(rows, **overrides):
    return build_report(
        rows,
        namespace="disposable-fixture-v1",
        environment="test",
        month="2026-11",
        timezone="Asia/Jakarta",
        observed_at=NOW,
        **overrides,
    )


def test_canonical_totals_do_not_add_reservations_events_or_shared_request_retries():
    first = row(request_id="same-request", body="PRIVATE ESSAY", token_usage={"cost": 99999})
    second = row(
        "retry",
        actual_cost_micros_sgd=202,
        terminal_events=[{"id": "event-two", "cost_micros_sgd": 202}],
        request_id="same-request",
    )
    essay = row(
        "essay",
        feature="essay_feedback",
        actual_cost_micros_sgd=0,
        provider_name="development-fake",
        model_name="fake",
        attempt_status="succeeded",
        input_tokens=None,
        output_tokens=None,
        terminal_events=[{"id": "essay-event", "cost_micros_sgd": 0}],
    )
    result = report([first, copy.deepcopy(first), second, essay])
    assert len(result["facts"]) == 3
    assert sum(g["execution_cost_micros_sgd"] for g in result["groups"]) == 303
    assert result["facts"][0]["currency"] == "SGD"
    assert "PRIVATE ESSAY" not in json.dumps(result) and "token_usage" not in json.dumps(result)
    assert not result["supplier_billing_complete"] and not result["release_authorized"]
    assert any(f["routing_mode"] == "shadow" for f in result["facts"])
    assert (
        next(f for f in result["facts"] if f["feature"] == "essay_feedback")["input_tokens"] is None
    )
    replay = build_report(
        [essay, second, first],
        namespace="disposable-fixture-v1",
        environment="test",
        month="2026-11",
        timezone="Asia/Jakarta",
        observed_at=datetime(2026, 11, 26, tzinfo=UTC),
    )
    assert replay["facts"] == result["facts"]
    assert replay["report_digest"] == result["report_digest"]


def test_releases_unknowns_and_open_reservations_are_not_costs():
    result = report(
        [
            row("open", status="reserved", completed_at=None, actual_cost_micros_sgd=None),
            row("released", status="released", actual_cost_micros_sgd=None),
            row(
                "essay-failed",
                feature="essay_feedback",
                status="released",
                attempt_status="permanent_failed",
                actual_cost_micros_sgd=None,
            ),
        ]
    )
    assert result["facts"] == result["groups"] == []
    assert result["observed_open_reserved_budget_micros_sgd_by_feature"] == {
        "tutor": 1000,
        "essay_feedback": 0,
    }
    assert [e["code"] for e in result["exceptions"]].count("released_charge_unknown") == 2


def test_conflicting_sources_are_flagged_without_counting_extra_cost():
    result = report(
        [
            row(
                terminal_events=[
                    {"id": "a", "cost_micros_sgd": 101},
                    {"id": "b", "cost_micros_sgd": 500},
                ]
            )
        ]
    )
    assert result["groups"][0]["execution_cost_micros_sgd"] == 101
    assert {"multiple_terminal_events", "terminal_event_cost_mismatch"} <= set(
        result["facts"][0]["flags"]
    )
    with pytest.raises(ValueError, match="Conflicting"):
        report([row(), row(actual_cost_micros_sgd=2)])


def test_missing_metadata_keeps_known_cost_but_never_invents_tokens_or_attribution():
    result = report(
        [
            row(
                feature="essay_feedback",
                provider_name=None,
                model_name=None,
                input_tokens=None,
                output_tokens=None,
                terminal_events=[],
            )
        ]
    )
    assert set(result["facts"][0]["flags"]) == {
        "missing_provider_attribution",
        "missing_successful_attempt",
        "missing_terminal_event",
    }
    assert result["facts"][0]["execution_cost_micros_sgd"] == 101


def test_jakarta_month_is_half_open_and_uses_completion_instead_of_reservation_month():
    start, end = period_bounds("2026-12", "Asia/Jakarta")
    assert start == datetime(2026, 11, 30, 17, tzinfo=UTC)
    assert end == datetime(2026, 12, 31, 17, tzinfo=UTC)
    november_start, november_end = period_bounds("2026-11", "Asia/Jakarta")
    result = report(
        [
            row(
                "included", created_at=datetime(2026, 9, 1, tzinfo=UTC), completed_at=november_start
            ),
            row("excluded", completed_at=november_end),
        ]
    )
    assert [f["reservation_id"] for f in result["facts"]] == ["included"]


@pytest.mark.parametrize("value", [-1, 0.25, True, None])
def test_malformed_or_missing_committed_cost_fails_instead_of_reporting_zero(value):
    with pytest.raises(ValueError):
        report([row(actual_cost_micros_sgd=value)])


def test_ids_are_scoped_to_source_environment_and_csv_is_formula_safe():
    result = report([row(model_name=' \t=IMPORTDATA("https://invalid")')])
    export = list(csv.DictReader(io.StringIO(facts_csv(result))))[0]
    assert export["model_name"].startswith("' \t=")
    assert export["environment"] == "test" and export["source_namespace"] == "disposable-fixture-v1"
    other = build_report(
        [row()],
        namespace="another-db",
        environment="staging",
        month="2026-11",
        timezone="Asia/Jakarta",
        observed_at=NOW,
    )
    assert result["facts"][0]["fact_id"] != other["facts"][0]["fact_id"]


@pytest.mark.parametrize(
    "url,environment",
    [
        ("postgresql://user:SECRET@remote.invalid/db", "test"),
        ("host=127.0.0.1 hostaddr=192.0.2.1 dbname=db", "test"),
        ("postgresql://localhost/db", "production"),
    ],
)
def test_remote_or_production_extraction_is_refused_before_connecting(url, environment):
    with pytest.raises(ValueError):
        extract_report(url, namespace="fixture", environment=environment, month="2026-11")


def cli():
    spec = importlib.util.spec_from_file_location(
        "cost_cli", ROOT / "services/learning_api/scripts/ai_cost_report.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def arguments(tmp_path):
    return [
        "--test-mode",
        "--database-env",
        "COST_TEST_URL",
        "--source-namespace",
        "fixture",
        "--environment",
        "test",
        "--month",
        "2026-11",
        "--output-dir",
        str(tmp_path / "private"),
    ]


def test_cli_exports_private_files_without_overwriting_or_leaking_ids_to_stdout(
    tmp_path, monkeypatch, capsys
):
    module = cli()
    monkeypatch.setenv("COST_TEST_URL", "unused-secret")
    monkeypatch.setattr(module, "extract_report", lambda *a, **k: report([row()]))
    assert module.main(arguments(tmp_path)) == 0
    output = capsys.readouterr().out
    assert "private-student-id" not in output and "unused-secret" not in output
    folder = tmp_path / "private"
    assert folder.stat().st_mode & 0o777 == 0o700
    assert (folder / "report.json").stat().st_mode & 0o777 == 0o600
    assert (folder / "facts.csv").stat().st_mode & 0o777 == 0o600
    assert module.main(arguments(tmp_path)) == 2


def test_cli_errors_do_not_print_credentials_or_driver_details(tmp_path, monkeypatch, capsys):
    module = cli()
    monkeypatch.setenv("COST_TEST_URL", "postgresql://secret")

    def fail(*a, **k):
        raise RuntimeError("secret password and private learner text")

    monkeypatch.setattr(module, "extract_report", fail)
    assert module.main(arguments(tmp_path)) == 2
    result = json.loads(capsys.readouterr().out)
    assert result == {
        "status": "blocked",
        "error_type": "RuntimeError",
        "release_authorized": False,
    }
    assert not (tmp_path / "private").exists()
