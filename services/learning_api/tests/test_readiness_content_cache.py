"""A passed content check is reused for a few minutes; schema checks and failures are not."""

import contextlib

from fastapi.testclient import TestClient

import learning_api.main as main
from learning_api.config import Settings
from learning_api.content_sync import ContentSyncError


class _Connection:
    def __init__(self, calls):
        self.calls = calls

    def execute(self, *_args, **_kwargs):
        self.calls["schema"] += 1
        return self

    def fetchone(self):
        return {"schema_ready": True}


def _app(monkeypatch, seconds, content_result):
    calls = {"schema": 0, "content": 0}

    @contextlib.contextmanager
    def fake_connect(*_args, **_kwargs):
        yield _Connection(calls)

    def fake_verify(*_args, **_kwargs):
        calls["content"] += 1
        if isinstance(content_result, Exception):
            raise content_result

    monkeypatch.setattr(main, "connect", fake_connect)
    monkeypatch.setattr(main, "verify_database_content", fake_verify)
    now = {"t": 1000.0}
    monkeypatch.setattr(main, "monotonic", lambda: now["t"])
    app = main.create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url="postgresql://unused",
            readiness_content_cache_seconds=seconds,
        )
    )
    return TestClient(app), calls, now


def test_passed_content_check_is_reused_then_rechecked(monkeypatch):
    client, calls, now = _app(monkeypatch, 300, None)
    for _ in range(3):
        assert client.get("/api/v1/ready").status_code == 200
    assert calls == {"schema": 3, "content": 1}
    now["t"] += 301
    assert client.get("/api/v1/ready").status_code == 200
    assert calls == {"schema": 4, "content": 2}


def test_failed_content_check_is_never_reused(monkeypatch):
    client, calls, _ = _app(monkeypatch, 300, ContentSyncError("out of sync"))
    for _ in range(2):
        response = client.get("/api/v1/ready")
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "content_out_of_sync"
    assert calls["content"] == 2


def test_zero_seconds_checks_content_every_time(monkeypatch):
    client, calls, _ = _app(monkeypatch, 0, None)
    for _ in range(2):
        assert client.get("/api/v1/ready").status_code == 200
    assert calls["content"] == 2
