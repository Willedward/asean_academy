"""Profiling commands must not accidentally target a remote database or expose its URL."""

import importlib.util
import json
from pathlib import Path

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
