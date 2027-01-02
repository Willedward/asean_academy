import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from learning_api import launch_readiness as readiness

ROOT = Path(__file__).resolve().parents[3]
BANK_QUESTION_COUNT = sum(
    1 for _ in (ROOT / "backend_resources/question_bank/g3_math").glob("*/*/v*/questions/*.json")
)


@pytest.fixture(scope="module")
def report():
    return readiness.build_report(
        ROOT, stage="free_beta", english_route="full", commit="a" * 40, repository_clean=False
    )


def test_real_inventory_is_not_approval(report):
    assert report["status"] == "blocked"
    assert report["release_authorized"] is False
    assert report["snapshots"]["maths"]["questions"] == 2058 + 40 + 32  # + Sec 1 (40) and Sec 2 (32) hard-extension challenges
    assert report["snapshots"]["maths"]["lessons"] == 87
    # Review-only mixed questions belong to the bank inventory, not the learner pool.
    assert report["snapshots"]["maths"]["all_bank_questions"] == BANK_QUESTION_COUNT
    english = report["snapshots"]["english"]
    assert english["questions"] == 496
    assert english["scored_parts"] == 1795  # + 44 mock items (#834), + 120 mock C and D parts, + 36 Essay Writing items, + 20 E6/E7/E9 checkpoint parts
    assert english["lessons"] == 44
    by_id = {check["id"]: check for check in report["checks"]}
    assert by_id["english.source.validation"]["status"] == "pass"
    assert by_id["english.source.route"]["status"] == "pass"
    # One English question (eo-l5-001) is still a draft, so English publication stays blocked.
    assert by_id["english.source.publication"]["status"] == "blocked"
    assert by_id["maths.source.publication_status"]["status"] == "pass"
    assert by_id["maths.source.all_banks"]["status"] == "pass"
    assert by_id["maths.source.all_question_publication"]["status"] == "pass"
    assert "candidate.clean_commit" in report["blockers"]
    assert "payments.release_evidence" not in by_id
    for check_id in (
        "gat.release_evidence",
        "essay.live_release",
        "leagues.release_evidence",
        "maths.release_evidence",
        "english.release_evidence",
    ):
        assert by_id[check_id]["status"] == "unverified"
        assert check_id in report["blockers"]


def test_draft_content_blocks_publication_checks(draft_content):
    report = readiness.build_report(
        draft_content, stage="free_beta", english_route="full", commit="a" * 40, repository_clean=False
    )
    by_id = {check["id"]: check for check in report["checks"]}
    for check_id in (
        "english.source.publication",
        "maths.source.publication_status",
        "maths.source.all_question_publication",
    ):
        assert by_id[check_id]["status"] == "blocked", check_id
    assert report["release_authorized"] is False


def test_one_broken_subject_does_not_hide_other_subject_or_paid_requirements(monkeypatch, tmp_path):
    def broken(_root):
        raise ValueError("private answer must not appear")

    monkeypatch.setattr(readiness, "maths_source", broken)
    monkeypatch.setattr(readiness, "english_source", lambda *_: ([], {"questions": 1}))
    result = readiness.build_report(
        tmp_path, stage="paid_pilot", english_route="core", commit="b" * 40, repository_clean=True
    )
    assert "maths.source.validation" in result["blockers"]
    assert "payments.release_evidence" in result["blockers"]
    assert result["snapshots"]["english"]["questions"] == 1
    assert "private answer" not in json.dumps(result)
    assert "candidate.clean_commit" not in result["blockers"]
    assert result["release_authorized"] is False


def test_missing_content_fails_closed_without_empty_inventory_pass(tmp_path):
    checks, snapshot = readiness.english_source(tmp_path, "sprint")
    assert all(check["status"] == "blocked" for check in checks)
    assert snapshot["questions"] == 0


def test_content_identity_tracks_dirty_bytes_and_paths_but_not_packets(tmp_path):
    root = tmp_path / "backend_resources"
    root.mkdir()
    source = root / "question.json"
    source.write_text('{"revision": 1}')
    before = readiness.content_fingerprint(tmp_path)
    packet = root / "review_packets"
    packet.mkdir()
    (packet / "questions.json").write_text("ignored")
    assert readiness.content_fingerprint(tmp_path) == before
    source.write_text('{"revision": 2}')
    changed = readiness.content_fingerprint(tmp_path)
    assert changed["sha256"] != before["sha256"]
    source.rename(root / "renamed.json")
    assert readiness.content_fingerprint(tmp_path)["sha256"] != changed["sha256"]


def test_markdown_lists_all_blockers_and_no_question_bodies(report):
    markdown = readiness.report_markdown(report)
    assert all(blocker in markdown for blocker in report["blockers"])
    assert "cannot authorise a release" in markdown
    assert "canonical_answer" not in markdown
    assert "provenance" not in markdown


@pytest.mark.parametrize("stage,route", [("unknown", "full"), ("free_beta", "unknown")])
def test_invalid_scope_rejected(stage, route, tmp_path):
    with pytest.raises(ValueError):
        readiness.build_report(
            tmp_path, stage=stage, english_route=route, commit="a" * 40, repository_clean=True
        )


def test_cli_blocks_by_default_and_report_only_keeps_blocked_artifact(
    monkeypatch, tmp_path, report
):
    spec = importlib.util.spec_from_file_location(
        "launch_readiness_cli", ROOT / "services/learning_api/scripts/launch_readiness.py"
    )
    cli = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli)
    monkeypatch.setattr(cli, "build_report", lambda *_args, **_kwargs: report)
    monkeypatch.setattr(
        cli.subprocess, "run", lambda *_args, **_kwargs: SimpleNamespace(stdout="a" * 40)
    )
    arguments = ["--stage", "free_beta", "--english-route", "full", "--output-dir", str(tmp_path)]
    assert cli.main(arguments) == 1
    assert (
        cli.main(
            [
                *arguments,
                "--report-only",
                "--api-base-url",
                "http://127.0.0.1",
                "--expected-environment",
                "preview",
            ]
        )
        == 0
    )
    written = json.loads((tmp_path / "report.json").read_text())
    assert written["status"] == "blocked"
    assert written["release_authorized"] is False


@pytest.mark.parametrize(
    "extra",
    [
        ["--database-env", "UNCONFIGURED_READINESS_DATABASE"],
        ["--api-base-url", "https://api.example.test"],
        ["--expected-environment", "staging"],
        ["--max-evidence-age-seconds", "3601"],
    ],
)
def test_cli_rejects_ambiguous_or_unbounded_evidence_configuration(monkeypatch, tmp_path, extra):
    spec = importlib.util.spec_from_file_location(
        "readiness_cli_guard", ROOT / "services/learning_api/scripts/launch_readiness.py"
    )
    cli = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli)
    monkeypatch.delenv("UNCONFIGURED_READINESS_DATABASE", raising=False)
    with pytest.raises(SystemExit) as error:
        cli.main(
            [
                "--stage",
                "free_beta",
                "--english-route",
                "full",
                "--output-dir",
                str(tmp_path),
                *extra,
            ]
        )
    assert error.value.code == 2


def test_cli_does_not_write_reports_into_candidate_checkout():
    spec = importlib.util.spec_from_file_location(
        "readiness_cli_output_guard", ROOT / "services/learning_api/scripts/launch_readiness.py"
    )
    cli = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli)
    with pytest.raises(SystemExit) as error:
        cli.main(
            [
                "--stage",
                "free_beta",
                "--english-route",
                "full",
                "--output-dir",
                str(ROOT / "never-write"),
            ]
        )
    assert error.value.code == 2
