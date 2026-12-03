import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).parent))
import backup_restore_drill as recovery


def test_pg_environment_does_not_inherit_target_or_unsafe_pg_options(monkeypatch):
    monkeypatch.setenv("PGDATABASE", "wrong_database")
    monkeypatch.setenv("PGHOST", "wrong_host")
    monkeypatch.setenv("PGOPTIONS", "private options")
    monkeypatch.setenv("PGSERVICE", "wrong_service")
    env = recovery._pg_environment(
        "postgresql://operator:secret@127.0.0.1:5433/disposable"
    )
    assert env["PGDATABASE"] == "disposable" and env["PGHOST"] == "127.0.0.1"
    assert env["PGPORT"] == "5433" and env["PGPASSWORD"] == "secret"
    assert "PGOPTIONS" not in env and "PGSERVICE" not in env


@pytest.mark.parametrize(
    "url",
    ["dbname=test", "postgresql://user@localhost/test", "host=localhost user=test"],
)
def test_implicit_database_identity_is_rejected(url):
    with pytest.raises(ValueError):
        recovery._identity(url)


def test_source_and_target_identity_are_rejected_before_connecting(monkeypatch):
    monkeypatch.setattr(
        recovery.psycopg, "connect", lambda *_: pytest.fail("No connection allowed")
    )
    with pytest.raises(ValueError, match="must be different"):
        recovery.run_drill(
            "postgresql://user@localhost:5432/source",
            "postgresql://user@localhost:5432/source",
        )


def test_tool_failure_does_not_print_raw_stderr_or_command_secrets(monkeypatch):
    monkeypatch.setattr(
        recovery.subprocess,
        "run",
        lambda *_args, **_kwargs: SimpleNamespace(
            returncode=1, stderr=b"password learner@example.test private essay body"
        ),
    )
    with pytest.raises(RuntimeError) as error:
        recovery._run(["pg_restore", "hidden-argument"], environment={})
    assert str(error.value) == "pg_restore failed with exit code 1."


def test_cli_database_errors_are_sanitized(monkeypatch, capsys):
    monkeypatch.setenv("SOURCE_DATABASE_URL", "private-source")
    monkeypatch.setenv("RESTORE_DATABASE_URL", "private-target")

    def fail(*_):
        raise recovery.psycopg.OperationalError("private password and learner text")

    monkeypatch.setattr(recovery, "run_drill", fail)
    assert recovery.main() == 1
    output = capsys.readouterr()
    assert "OperationalError" in output.out and "private" not in output.out
    assert not output.err
