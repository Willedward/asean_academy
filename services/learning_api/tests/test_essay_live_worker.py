"""Live essay worker gates, prompt resolution and the background loop. No network calls."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from uuid import UUID

import pytest
from test_english_essay_release import ADMIN_ID, privacy, report

from learning_api.config import Settings
from learning_api.english_essay_live_worker import (
    BackgroundEssayWorker,
    EssayFeedbackWorker,
    lease_seconds_for,
    start_background_worker,
    with_essay_prompt,
    worker_refusal,
)
from learning_api.english_essay_release_repository import InMemoryEnglishEssayReleaseRepository

ROOT = Path(__file__).resolve().parents[3]
MODEL = "gpt-test-primary"
POLICY = "english-essay-feedback-policy-v1"


def settings(**overrides) -> Settings:
    values = {
        "environment": "test",
        "cors_origins": (),
        "log_level": "INFO",
        "database_url": "postgresql://unused.invalid/never_test",
        "english_essay_worker_enabled": True,
        "english_essay_feedback_enabled": True,
        "english_essay_provider_name": "openai",
        "english_essay_model_name": MODEL,
        "english_essay_openai_api_key": "test-key-not-real",
        "english_essay_provider_policy_version": POLICY,
        "repository_root": ROOT,
    }
    values.update(overrides)
    return Settings(**values)


def release_repository(*, model=MODEL, action="released", provider="openai"):
    repository = InMemoryEnglishEssayReleaseRepository()
    calibration = repository.record_calibration(
        report().model_copy(update={"provider_name": provider, "model_name": model}), ADMIN_ID, "cal"
    )
    review = repository.record_privacy_review(privacy(calibration["gate_report_id"]), ADMIN_ID, "privacy")
    for step in ("released", action) if action == "suspended" else (action,):
        repository.record_release_decision(
            calibration_gate_report_id=UUID(calibration["gate_report_id"]),
            privacy_review_id=UUID(review["privacy_review_id"]),
            action=step,
            reason="Synthetic decision for the worker gate test.",
            actor_user_id=ADMIN_ID,
            request_id=f"decision-{step}",
        )
    return repository


def test_worker_flag_defaults_to_false(monkeypatch):
    monkeypatch.delenv("ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED", raising=False)
    assert Settings.from_environment().english_essay_worker_enabled is False
    monkeypatch.setenv("ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED", "true")
    assert Settings.from_environment().english_essay_worker_enabled is True


@pytest.mark.parametrize(
    ("overrides", "release", "reason"),
    [
        ({"english_essay_worker_enabled": False}, "released", "worker_disabled"),
        ({"english_essay_feedback_enabled": False}, "released", "feedback_disabled"),
        ({"english_essay_provider_name": "disabled"}, "released", "provider_not_openai"),
        ({"english_essay_provider_name": "gemini"}, "released", "provider_not_openai"),
        ({"english_essay_openai_api_key": None}, "released", "api_key_missing"),
        ({}, "none", "release_not_recorded"),
        ({}, "suspended", "release_not_recorded"),
        ({}, "other-model", "release_not_recorded"),
        ({}, "other-provider", "release_not_recorded"),
    ],
)
def test_worker_refuses_unless_every_gate_holds(overrides, release, reason):
    repository = {
        "released": lambda: release_repository(),
        "none": InMemoryEnglishEssayReleaseRepository,
        "suspended": lambda: release_repository(action="suspended"),
        "other-model": lambda: release_repository(model="gpt-other"),
        "other-provider": lambda: release_repository(provider="candidate-provider"),
    }[release]()
    configured = settings(**overrides)
    assert worker_refusal(configured, repository) == reason

    class NeverCalled:
        def recover_expired(self, **_):
            raise AssertionError("A refused worker must not touch the queue")

        claim_next = recover_expired

    def never_generate(_attempt):
        raise AssertionError("A refused worker must not call the provider")

    provider = type("Provider", (), {"generate": staticmethod(never_generate)})()
    worker = EssayFeedbackWorker(
        configured, provider_repository=NeverCalled(), release_repository=repository, provider=provider
    )
    assert worker.run_once() == {"status": "refused", "reason": reason}


def test_released_gate_for_the_configured_identity_allows_the_worker():
    assert worker_refusal(settings(), release_repository()) is None


def test_worker_without_a_database_refuses():
    assert worker_refusal(settings(database_url=None)) == "database_missing"


def test_background_worker_is_not_started_when_disabled_or_misconfigured():
    assert start_background_worker(settings(english_essay_worker_enabled=False)) is None
    assert start_background_worker(settings(english_essay_openai_api_key=None)) is None
    assert start_background_worker(settings(english_essay_provider_name="disabled")) is None
    assert start_background_worker(settings(database_url=None)) is None


def test_lease_covers_retries_and_fallback_within_the_queue_maximum():
    assert lease_seconds_for(settings(english_essay_provider_timeout_seconds=45)) == 210
    assert lease_seconds_for(settings(english_essay_provider_timeout_seconds=200)) == 300


def test_prompt_text_is_resolved_from_the_pinned_prompt_resource():
    claimed = {"prompt_key": "english-essay-prompt-phones-at-school-v1", "prompt_revision": 1}
    resolved = with_essay_prompt(claimed, ROOT)
    source = json.loads(
        (ROOT / "backend_resources/english/v1/prompts/english-essay-prompt-phones-at-school-v1-v1.json").read_text()
    )
    assert resolved["prompt_title"] == source["title"]
    assert resolved["prompt_text"] == source["prompt_text"]
    assert resolved["prompt_instructions"] == source["instructions"]
    assert resolved["word_count_guidance"] == source["word_count_guidance"]
    # A claim that already carries the prompt (the PostgreSQL join) is unchanged.
    assert with_essay_prompt({"prompt_text": "Given."}, ROOT) == {"prompt_text": "Given."}
    # An unknown revision is left alone; the provider then says no prompt was supplied.
    assert "prompt_text" not in with_essay_prompt({**claimed, "prompt_revision": 99}, ROOT)


def test_background_loop_polls_and_stops_cleanly():
    calls = threading.Event()

    class Worker:
        count = 0

        def run_once(self, max_jobs):
            assert max_jobs == 1
            self.count += 1
            calls.set()
            return {"status": "ran", "recovered": 0, "claimed": 0, "succeeded": 0, "failed": 0}

    worker = Worker()
    background = BackgroundEssayWorker(worker, poll_seconds=0.01)
    background.start()
    assert calls.wait(2)
    background.stop(timeout=2)
    assert not background.running
    assert worker.count >= 1


def test_background_loop_survives_errors_without_logging_their_text(caplog):
    seen = threading.Event()

    class Worker:
        def run_once(self, max_jobs):
            seen.set()
            raise RuntimeError("postgresql://secret@host/db")

    background = BackgroundEssayWorker(Worker(), poll_seconds=0.01)
    background.start()
    assert seen.wait(2)
    background.stop(timeout=2)
    assert "secret" not in caplog.text


def test_cli_refuses_with_a_code_and_no_secrets(monkeypatch, capsys):
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "run_essay_worker", ROOT / "services/learning_api/scripts/run_essay_worker.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.delenv("ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED", raising=False)
    assert module.main(["--once"]) == 2
    assert json.loads(capsys.readouterr().out) == {"status": "refused", "reason": "worker_disabled"}
