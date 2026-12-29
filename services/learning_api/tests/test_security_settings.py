"""API docs off by default, and one secret per job with a fallback to the old shared one."""

from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from learning_api.config import Settings
from learning_api.main import create_app
from learning_api.manual_payments import _repository

OLD = "old-shared-abuse-secret-with-32-characters"
ADDRESS = "client-address-secret-with-32-characters!"
PAYMENT = "payment-token-secret-with-32-characters!!"


def _settings(**changes) -> Settings:
    return replace(Settings(environment="test", cors_origins=("http://localhost:3000",), log_level="INFO"), **changes)


def test_api_docs_are_off_unless_turned_on():
    with TestClient(create_app(_settings())) as client:
        assert client.get("/openapi.json").status_code == 404
        assert client.get("/docs").status_code == 404
        assert client.get("/redoc").status_code == 404
    with TestClient(create_app(_settings(api_docs_enabled=True))) as client:
        assert client.get("/openapi.json").status_code == 200
        assert client.get("/docs").status_code == 200


def test_api_docs_default_on_only_in_development(monkeypatch):
    monkeypatch.delenv("ASEAN_ACADEMY_API_DOCS_ENABLED", raising=False)
    monkeypatch.setenv("ASEAN_ACADEMY_ENV", "development")
    assert Settings.from_environment().api_docs_enabled is True
    monkeypatch.setenv("ASEAN_ACADEMY_ENV", "test")
    assert Settings.from_environment().api_docs_enabled is False
    monkeypatch.setenv("ASEAN_ACADEMY_API_DOCS_ENABLED", "true")
    assert Settings.from_environment().api_docs_enabled is True


def test_separate_secrets_fall_back_to_the_old_shared_secret():
    old_only = _settings(abuse_hash_secret=OLD)
    assert old_only.proxy_signature_secret == OLD
    assert old_only.payment_link_secret == OLD

    split = _settings(abuse_hash_secret=OLD, client_address_secret=ADDRESS, payment_token_secret=PAYMENT)
    assert split.proxy_signature_secret == ADDRESS
    assert split.payment_link_secret == PAYMENT


def test_new_secrets_are_read_and_must_be_long(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_ENV", "test")
    monkeypatch.setenv("ASEAN_ACADEMY_ABUSE_HASH_SECRET", OLD)
    monkeypatch.setenv("ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET", ADDRESS)
    monkeypatch.setenv("ASEAN_ACADEMY_PAYMENT_TOKEN_SECRET", PAYMENT)
    settings = Settings.from_environment()
    assert settings.proxy_signature_secret == ADDRESS
    assert settings.payment_link_secret == PAYMENT

    monkeypatch.setenv("ASEAN_ACADEMY_PAYMENT_TOKEN_SECRET", "too-short")
    with pytest.raises(RuntimeError, match="ASEAN_ACADEMY_PAYMENT_TOKEN_SECRET must contain at least 32"):
        Settings.from_environment()


def test_payment_repository_derives_links_from_the_payment_secret():
    class _State:
        settings = _settings(
            abuse_hash_secret=OLD, payment_token_secret=PAYMENT, database_url="postgresql://example.test/db"
        )

    class _App:
        state = _State()

    class _Request:
        app = _App()

    assert _repository(_Request()).secret == PAYMENT
