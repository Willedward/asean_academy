"""Offline completion-worker configuration and bounded execution guards."""

import importlib.util
from pathlib import Path

import pytest

from learning_api.engagement_delivery import EngagementDeliveryRepository

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/engagement_delivery.py"
spec = importlib.util.spec_from_file_location("engagement_worker_cli", SCRIPT)
cli = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cli)


@pytest.mark.parametrize("value", [0, 101, -1, True, "10"])
def test_invalid_batch_cannot_open_database(value):
    repository = EngagementDeliveryRepository("must-not-connect", None)
    for method in (repository.reconcile, repository.drain):
        with pytest.raises(ValueError):
            method(max_jobs=value)


def test_cli_requires_local_environment_and_explicit_disposable_database(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", "must-not-use-production-database")
    with pytest.raises(SystemExit) as error:
        cli.main([])
    assert error.value.code == 2
    monkeypatch.setenv("ASEAN_ACADEMY_ENV", "test")
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)
    with pytest.raises(SystemExit) as error:
        cli.main([])
    assert error.value.code == 2
