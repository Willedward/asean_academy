"""Live English essay feedback worker. Off unless every gate below holds.

The worker drains the provider-candidate queue for the configured provider and model, one
attempt at a time, through the same lease, validation, allowance and cost path as the fake
worker. It refuses to run unless all of these hold, and checks them again before every batch so
a suspension at ``/admin/essay-feedback`` stops it at once:

1. ``ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED`` is true (default false);
2. the provider name is ``openai``;
3. an OpenAI API key is configured; and
4. the live release gate (calibration report, privacy review and an explicit administrator
   release, all for this exact provider, model and policy) is in the released state.

Failures follow the orchestration design: a failed or invalid provider result permanently fails
that attempt and releases its reservation. Nothing is retried automatically beyond the adapter's
single transport retry and its validation fallback; a learner retry makes a fresh attempt.

On Render's free web service the worker runs as a daemon thread started from the FastAPI
lifespan; ``scripts/run_essay_worker.py --once`` runs one batch locally. Logs carry counts and
safe codes only, never essays, prompts, learner IDs or provider payloads.
"""

from __future__ import annotations

import json
import logging
import socket
import threading
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import uuid4

from .english_essay_openai_provider import OPENAI_ESSAY_PROVIDER, essay_feedback_provider_for
from .english_essay_provider_feedback import (
    EssayFeedbackProvider,
    process_claimed_provider_feedback_attempt,
)

LOGGER = logging.getLogger("learning_api.essay_worker")

WORKER_FLAG = "ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED"
MAX_LEASE_SECONDS = 300

# Each refusal has a safe code an operator can act on.
REFUSALS = {
    "worker_disabled": f"{WORKER_FLAG} is not true.",
    "feedback_disabled": (
        "ASEAN_ACADEMY_ENGLISH_ESSAY_FEEDBACK_ENABLED is not true, so queued essays wait."
    ),
    "provider_not_openai": "ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_NAME must be openai.",
    "api_key_missing": "OPENAI_API_KEY is not set.",
    "database_missing": "The worker needs ASEAN_ACADEMY_DATABASE_URL.",
    "release_not_recorded": (
        "The live release gate has no current release for the configured provider and model."
    ),
}


class EssayWorkerRefused(RuntimeError):
    def __init__(self, code: str):
        super().__init__(REFUSALS[code])
        self.code = code


def lease_seconds_for(settings) -> int:
    """Long enough for two tries on the primary and fallback models, capped at the queue maximum."""
    return min(MAX_LEASE_SECONDS, settings.english_essay_provider_timeout_seconds * 4 + 30)


def release_refusal(settings, release_repository) -> str | None:
    """The release gate must record a release for exactly the configured provider and model."""
    evidence = release_repository.evidence(
        settings.english_essay_provider_name,
        settings.english_essay_model_name,
        settings.english_essay_provider_policy_version,
        # The learner-facing switch is separate; the worker has its own flag.
        environment_enabled=True,
    )
    decision = evidence.get("release_decision") or {}
    calibration = evidence.get("calibration") or {}
    if (
        evidence.get("state") != "released"
        or decision.get("action") != "released"
        or calibration.get("provider_name") != settings.english_essay_provider_name
        or calibration.get("model_name") != settings.english_essay_model_name
    ):
        return "release_not_recorded"
    return None


def worker_refusal(settings, release_repository=None) -> str | None:
    """The first unmet condition, or ``None`` when the worker may run. Cheap checks come first."""
    if not settings.english_essay_worker_enabled:
        return "worker_disabled"
    # Turning learner essay feedback off also pauses jobs that were already queued.
    if not getattr(settings, "english_essay_feedback_enabled", False):
        return "feedback_disabled"
    if settings.english_essay_provider_name != OPENAI_ESSAY_PROVIDER:
        return "provider_not_openai"
    if not settings.english_essay_openai_api_key:
        return "api_key_missing"
    if not settings.database_url and release_repository is None:
        return "database_missing"
    if release_repository is None:
        from .english_essay_release_repository import PostgresEnglishEssayReleaseRepository

        release_repository = PostgresEnglishEssayReleaseRepository(settings.database_url)
    return release_refusal(settings, release_repository)


# ------------------------------------------------------------------------------- essay prompt


@lru_cache(maxsize=64)
def _prompt_resource(repository_root: str, prompt_key: str, revision: int) -> dict | None:
    folder = Path(repository_root) / "backend_resources/english/v1/prompts"
    for path in sorted(folder.glob("english-essay-prompt-*.json")):
        try:
            prompt = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        if prompt.get("stable_key") == prompt_key and prompt.get("revision") == revision:
            return {
                "prompt_title": prompt.get("title"),
                "prompt_text": prompt.get("prompt_text"),
                "prompt_instructions": prompt.get("instructions"),
                "word_count_guidance": prompt.get("word_count_guidance"),
            }
    return None


def with_essay_prompt(claimed: dict[str, Any], repository_root: Path) -> dict[str, Any]:
    """Make sure the provider sees the prompt the learner answered.

    The PostgreSQL claim already joins the pinned prompt version. Otherwise the prompt is
    resolved from the published prompt resources by the attempt's prompt key and revision.
    """
    if claimed.get("prompt_text"):
        return claimed
    key, revision = claimed.get("prompt_key"), claimed.get("prompt_revision")
    if not key or type(revision) is not int:
        return claimed
    resolved = _prompt_resource(str(repository_root), key, revision)
    return {**claimed, **resolved} if resolved else claimed


# ------------------------------------------------------------------------------- batches


def run_live_batch(
    repository,
    provider: EssayFeedbackProvider,
    *,
    provider_name: str,
    model_name: str,
    repository_root: Path,
    max_jobs: int = 1,
    lease_seconds: int = MAX_LEASE_SECONDS,
) -> dict:
    """Recover expired leases, then claim and process up to ``max_jobs`` attempts in order."""
    if type(max_jobs) is not int or not 1 <= max_jobs <= 100:
        raise ValueError("Batch must contain 1–100 attempts")
    worker_id = f"essay-worker:{socket.gethostname()}:{uuid4().hex[:12]}"
    request_id = "essay-worker:" + uuid4().hex
    counts = {
        "status": "ran",
        "recovered": repository.recover_expired(
            provider_name=provider_name,
            model_name=model_name,
            limit=max_jobs,
            request_id=request_id,
        ),
        "claimed": 0,
        "succeeded": 0,
        "failed": 0,
    }
    for _ in range(max_jobs):
        claimed = repository.claim_next(
            provider_name=provider_name,
            model_name=model_name,
            worker_id=worker_id,
            lease_seconds=lease_seconds,
        )
        if claimed is None:
            break
        counts["claimed"] += 1
        succeeded = process_claimed_provider_feedback_attempt(
            repository,
            with_essay_prompt(claimed, repository_root),
            provider=provider,
            request_id=request_id,
        )
        counts["succeeded" if succeeded else "failed"] += 1
    return counts


class EssayFeedbackWorker:
    """Checks the gates, then runs one bounded batch. Safe to call repeatedly."""

    def __init__(
        self,
        settings,
        *,
        provider_repository=None,
        release_repository=None,
        provider: EssayFeedbackProvider | None = None,
    ):
        self.settings = settings
        self._provider_repository = provider_repository
        self._release_repository = release_repository
        self._provider = provider

    def refusal(self) -> str | None:
        return worker_refusal(self.settings, self._release_repository)

    def _repository(self):
        if self._provider_repository is None:
            from .english_essay_provider_repository import (
                PostgresEnglishEssayProviderFeedbackRepository,
            )

            self._provider_repository = PostgresEnglishEssayProviderFeedbackRepository(
                self.settings.database_url
            )
        return self._provider_repository

    def _configured_provider(self) -> EssayFeedbackProvider:
        if self._provider is None:
            self._provider = essay_feedback_provider_for(self.settings)
        return self._provider

    def run_once(self, max_jobs: int = 1) -> dict:
        refusal = self.refusal()
        if refusal:
            return {"status": "refused", "reason": refusal}
        return run_live_batch(
            self._repository(),
            self._configured_provider(),
            provider_name=self.settings.english_essay_provider_name,
            model_name=self.settings.english_essay_model_name,
            repository_root=self.settings.repository_root,
            max_jobs=max_jobs,
            lease_seconds=lease_seconds_for(self.settings),
        )


class BackgroundEssayWorker:
    """A daemon thread that polls every few seconds and processes one attempt at a time.

    Blocking database and HTTP work stays off the API event loop. ``stop`` asks the loop to
    finish after the current attempt; an attempt cut short by a restart is recovered by the
    lease sweep, which fails it and releases the reservation without publishing feedback.
    """

    def __init__(self, worker: EssayFeedbackWorker, *, poll_seconds: float):
        self.worker = worker
        self.poll_seconds = poll_seconds
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def start(self) -> None:
        if self.running:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, name="essay-feedback-worker", daemon=True)
        self._thread.start()

    def stop(self, timeout: float = 10.0) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout)

    def _loop(self) -> None:
        LOGGER.info("essay_worker_started", extra={"poll_seconds": self.poll_seconds})
        last_refusal = None
        while not self._stop.is_set():
            try:
                result = self.worker.run_once(max_jobs=1)
            except Exception as error:  # noqa: BLE001 - driver errors may carry connection strings
                LOGGER.warning("essay_worker_error", extra={"error_type": type(error).__name__})
                result = None
            if result and result["status"] == "refused":
                if result["reason"] != last_refusal:
                    LOGGER.warning("essay_worker_refused", extra={"reason": result["reason"]})
                last_refusal = result["reason"]
            elif result:
                last_refusal = None
                if result["claimed"] or result["recovered"]:
                    LOGGER.info("essay_worker_batch", extra={k: result[k] for k in (
                        "recovered", "claimed", "succeeded", "failed")})
                    if result["claimed"]:
                        continue  # More work may be waiting; poll again straight away.
            self._stop.wait(self.poll_seconds)
        LOGGER.info("essay_worker_stopped")


def start_background_worker(settings) -> BackgroundEssayWorker | None:
    """Start the loop when the flag is on and the configuration is complete.

    Configuration refusals (flag, provider, key, database) stop it from starting at all. The
    release gate is read from the database before every batch, so the loop starts and stays idle
    until an administrator records a release, and goes idle again after a suspension.
    """
    if not settings.english_essay_worker_enabled:
        return None
    refusal = worker_refusal(settings, _ConfigurationOnly()) or (
        None if settings.database_url else "database_missing"
    )
    if refusal:
        LOGGER.warning("essay_worker_refused", extra={"reason": refusal})
        return None
    background = BackgroundEssayWorker(
        EssayFeedbackWorker(settings), poll_seconds=settings.english_essay_worker_poll_seconds
    )
    background.start()
    return background


class _ConfigurationOnly:
    """Stands in for the release gate when only the configuration is being checked."""

    def evidence(self, provider_name, model_name, provider_policy_version, *, environment_enabled):
        return {
            "state": "released",
            "release_decision": {"action": "released"},
            "calibration": {"provider_name": provider_name, "model_name": model_name},
        }
