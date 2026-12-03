"""Profiling commands must not accidentally target a remote database or expose its URL."""

import importlib.util
import json
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

import pytest


@pytest.mark.parametrize(
    "url",
    ["postgresql://owner:PRIVATE@remote.invalid/db", "host=127.0.0.1 hostaddr=192.0.2.1 dbname=db"],
)
def test_profiler_refuses_remote_target_without_creating_an_artifact(
    url, tmp_path, monkeypatch, capsys
):
    script = Path(__file__).resolve().parents[1] / "scripts/profile_readiness.py"
    spec = importlib.util.spec_from_file_location("profile_readiness", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.setenv("PROFILE_URL", url)
    output = tmp_path / "profile.json"
    assert module.main(["--database-env", "PROFILE_URL", "--output", str(output)]) == 2
    assert json.loads(capsys.readouterr().out) == {
        "status": "blocked",
        "error_type": "ValueError",
        "release_authorized": False,
    }
    assert not output.exists()


@pytest.mark.parametrize("changed", [False, True])
def test_profile_metadata_binds_candidate_time_and_rejects_mid_run_changes(
    tmp_path, monkeypatch, changed
):
    script = Path(__file__).resolve().parents[1] / "scripts/profile_readiness.py"
    spec = importlib.util.spec_from_file_location("profile_metadata", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.setenv("PROFILE_URL", "postgresql://127.0.0.1/disposable")
    snapshots = iter(
        [
            ("a" * 40, False, {"main.py": "1" * 64}),
            ("b" * 40 if changed else "a" * 40, False, {"main.py": "1" * 64}),
        ]
    )
    monkeypatch.setattr(module, "collection_identity", lambda: next(snapshots))
    invoked = []

    def child(arguments, **kwargs):
        invoked.append(arguments[-1])
        return SimpleNamespace(returncode=0, stdout=json.dumps({"case": arguments[-1]}))

    monkeypatch.setattr(module.subprocess, "run", child)
    target = tmp_path / "profile.json"
    assert module.main(["--database-env", "PROFILE_URL", "--output", str(target)]) == (
        2 if changed else 0
    )
    assert tuple(invoked) == module.CASES
    if changed:
        assert not target.exists()
    else:
        report = json.loads(target.read_text())
        assert report["candidate_sha"] == "a" * 40 and report["dirty_worktree"] is False
        assert datetime.fromisoformat(report["generated_at"]) >= datetime.fromisoformat(
            report["started_at"]
        )
        assert report["release_authorized"] is False
