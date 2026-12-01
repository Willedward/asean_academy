"""Candidate/freshness boundaries: local success cannot become a release approval."""

from datetime import UTC, datetime, timedelta
from email.utils import format_datetime

import pytest

from learning_api import launch_readiness as readiness
from learning_api import launch_readiness_adapters as adapters
from learning_api.config import REQUIRED_SCHEMA_REVISION

NOW = datetime(2026, 11, 18, 8, tzinfo=UTC)
SHA = "a" * 40


def api_observation(url, nonce):
    endpoint = url.rsplit("/", 1)[-1]
    payload = {
        "status": "ok" if endpoint == "health" else "ready",
        "service": "learning-api",
        "environment": "staging",
        "request_id": nonce,
        "release": {"sha": SHA, "required_schema_revision": REQUIRED_SCHEMA_REVISION},
    }
    if endpoint == "ready":
        payload["dependencies"] = {
            "database": "ready",
            "schema_status": "current",
            "content_status": "current",
        }
    return payload, {
        "date": format_datetime(NOW, usegmt=True),
        "x-request-id": nonce,
        "x-release-sha": SHA,
    }


@pytest.mark.parametrize("environment", ["preview", "staging"])
def test_exact_uncached_candidate_observation(monkeypatch, environment):
    calls = []

    def observe(url, nonce):
        calls.append((url, nonce))
        payload, headers = api_observation(url, nonce)
        payload["environment"] = environment
        return payload, headers

    monkeypatch.setattr(adapters, "fetch_json", observe)
    checks, snapshot = adapters.collect_runtime(
        "https://api.example.test", SHA, environment, max_age_seconds=300, clock=lambda: NOW
    )
    assert checks[0]["status"] == "pass"
    assert calls[0][1] != calls[1][1]
    assert len(snapshot["observations"]) == 2
    assert "api.example" not in str(snapshot)


@pytest.mark.parametrize(
    "bad",
    [
        "sha_prefix",
        "sha_other",
        "environment",
        "nonce",
        "header",
        "schema",
        "local_database",
        "stale",
        "future",
        "missing_date",
    ],
)
def test_cached_stale_wrong_or_incomplete_api_observations_fail_closed(monkeypatch, bad):
    def observe(url, nonce):
        payload, headers = api_observation(url, nonce)
        if bad == "sha_prefix":
            payload["release"]["sha"] = SHA[:12]
        elif bad == "sha_other":
            payload["release"]["sha"] = "b" * 40
        elif bad == "environment":
            payload["environment"] = "test"
        elif bad == "nonce":
            payload["request_id"] = "cached-request"
        elif bad == "header":
            headers["x-release-sha"] = "b" * 40
        elif bad == "schema":
            payload["release"]["required_schema_revision"] = "202611020047"
        elif bad == "local_database" and "dependencies" in payload:
            payload["dependencies"]["database"] = "local"
        elif bad in {"stale", "future"}:
            headers["date"] = format_datetime(
                NOW + timedelta(seconds=-301 if bad == "stale" else 31), usegmt=True
            )
        elif bad == "missing_date":
            headers.pop("date")
        return payload, headers

    monkeypatch.setattr(adapters, "fetch_json", observe)
    with pytest.raises((ValueError, KeyError)):
        adapters.collect_runtime(
            "https://api.example.test", SHA, "staging", max_age_seconds=300, clock=lambda: NOW
        )


@pytest.mark.parametrize(
    "url",
    [
        "https://user:secret@example.test",
        "http://remote.example.test",
        "file:///private/secrets",
        "https://api.example.test/?token=secret",
        "https://api.example.test/#fragment",
    ],
)
def test_unsafe_probe_urls_are_rejected_before_network(monkeypatch, url):
    monkeypatch.setattr(adapters, "fetch_json", lambda *_: pytest.fail("Must not access network"))
    with pytest.raises(ValueError):
        adapters.collect_runtime(url, SHA, "staging", max_age_seconds=300, clock=lambda: NOW)


def light_report(monkeypatch, root, **options):
    monkeypatch.setattr(readiness, "maths_source", lambda *_: ([], {}))
    monkeypatch.setattr(readiness, "english_source", lambda *_: ([], {}))
    return readiness.build_report(
        root,
        stage="free_beta",
        english_route="full",
        commit=SHA,
        repository_clean=True,
        clock=lambda: NOW,
        **options,
    )


def test_candidate_mismatch_and_changed_checkout_are_blockers(monkeypatch, tmp_path):
    report = light_report(
        monkeypatch, tmp_path, candidate_commit="a" * 12, candidate_probe=lambda: ("b" * 40, False)
    )
    assert {"candidate.exact_commit", "candidate.stable_snapshot"} <= set(report["blockers"])
    assert report["release_authorized"] is False


@pytest.mark.parametrize("time", [NOW - timedelta(seconds=301), NOW + timedelta(seconds=31), None])
def test_old_future_or_malformed_database_observation_cannot_pass(monkeypatch, tmp_path, time):
    monkeypatch.setattr(
        readiness,
        "collect_database",
        lambda *_args, **_kwargs: (
            [],
            {"observed_at": time.isoformat() if time else "not-a-timestamp"},
        ),
    )
    report = light_report(monkeypatch, tmp_path, database_url="not-exposed")
    assert "candidate.fresh_observations" in report["blockers"]
    assert report["release_authorized"] is False


def test_failed_database_and_runtime_keep_other_manual_requirements_and_hide_secrets(
    monkeypatch, tmp_path
):
    def fail(*args, **kwargs):
        raise RuntimeError("postgres://private:secret@host learner essay canonical_answer")

    monkeypatch.setattr(readiness, "collect_database", fail)
    monkeypatch.setattr(readiness, "collect_runtime", fail)
    report = light_report(
        monkeypatch,
        tmp_path,
        database_url="private-url",
        api_base_url="https://private-host",
        expected_environment="staging",
    )
    assert {
        "database.connection",
        "candidate.api_identity",
        "essay.live_release",
        "platform.hosted_acceptance",
        "operations.release_evidence",
    } <= set(report["blockers"])
    assert not any(
        secret in str(report)
        for secret in ("postgres://", "private-url", "canonical_answer", "private-host")
    )


def test_binary_asset_change_during_observation_invalidates_snapshot(monkeypatch, tmp_path):
    assets = tmp_path / "backend_resources"
    assets.mkdir()
    image = assets / "figure.png"
    image.write_bytes(b"before")

    def observe(*args, **kwargs):
        image.write_bytes(b"after")
        return [], {"observed_at": NOW.isoformat()}

    monkeypatch.setattr(readiness, "collect_database", observe)
    report = light_report(monkeypatch, tmp_path, database_url="hidden")
    assert "candidate.stable_snapshot" in report["blockers"]


def test_report_cannot_follow_authored_symlinks(monkeypatch, tmp_path):
    resources = tmp_path / "backend_resources"
    resources.mkdir()
    private = tmp_path / "private.json"
    private.write_text("must-not-read")
    (resources / "question.json").symlink_to(private)
    report = light_report(monkeypatch, tmp_path)
    assert "candidate.stable_snapshot" in report["blockers"]
    assert report["content_fingerprint"] is None
    assert "must-not-read" not in str(report)
