import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]


def cli():
    spec = importlib.util.spec_from_file_location(
        "recovery_cli", ROOT / "services/learning_api/scripts/recovery_status.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize("name", ["MISSING_RECOVERY_TARGET", "postgresql://private"])
def test_explicit_database_environment_is_required(monkeypatch, name):
    monkeypatch.delenv("MISSING_RECOVERY_TARGET", raising=False)
    with pytest.raises(SystemExit) as error:
        cli().main(["--database-env", name])
    assert error.value.code == 2


@pytest.mark.parametrize(
    "state,exit_code", [("observed", 0), ("needs_attention", 1), ("blocked", 1)]
)
def test_cli_reports_without_performing_recovery(monkeypatch, capsys, state, exit_code):
    module = cli()
    monkeypatch.setenv("RECOVERY_TEST_TARGET", "private-url")
    result = {"status": state, "automatic_actions": False, "release_authorized": False}
    monkeypatch.setattr(module, "recovery_status", lambda *_: result)
    assert module.main(["--database-env", "RECOVERY_TEST_TARGET"]) == exit_code
    assert json.loads(capsys.readouterr().out) == result


def test_unavailable_database_does_not_expose_driver_details(monkeypatch, capsys):
    module = cli()
    monkeypatch.setenv("RECOVERY_TEST_TARGET", "private-url")

    def fail(*_):
        raise RuntimeError("postgresql://secret learner@example.test private essay")

    monkeypatch.setattr(module, "recovery_status", fail)
    assert module.main(["--database-env", "RECOVERY_TEST_TARGET"]) == 2
    output = capsys.readouterr()
    assert "RuntimeError" in output.out and "secret" not in output.out
    assert not output.err
