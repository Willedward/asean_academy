"""Live essay worker against the real queue, leases and allowance ledger, with a fake transport."""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor

import psycopg
import pytest
from test_english_essay_openai_provider import _response, _valid_output
from test_essay_fake_worker_postgres import enqueue, setup, template_db  # noqa: F401 - fixtures
from test_essay_live_worker import MODEL, release_repository, settings

from learning_api.english_essay_live_worker import EssayFeedbackWorker
from learning_api.english_essay_openai_provider import OpenAIEssayFeedbackProvider, TokenPrices
from learning_api.english_essay_provider_feedback import ProviderFeedbackResult

pytestmark = pytest.mark.postgres
FALLBACK = "gpt-test-fallback"


def openai_provider(transport, **overrides):
    options = {
        "api_key": "test-key-not-real",
        "model": MODEL,
        "prices": TokenPrices(input=100_000, output=200_000),
        "max_output_tokens": 2500,
        "timeout_seconds": 30,
        "transport": transport,
        "sleep_seconds": lambda _: None,
    }
    options.update(overrides)
    return OpenAIEssayFeedbackProvider(**options)


def worker_for(url, repository, provider):
    return EssayFeedbackWorker(
        settings(database_url=url),
        provider_repository=repository,
        release_repository=release_repository(),
        provider=provider,
    )


def attempt_row(url, attempt_id):
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select status, last_error_code from english_essay_provider_feedback_attempts where id=%s",
            (attempt_id,),
        ).fetchone()


def test_queued_job_is_marked_and_feedback_is_stored_with_cost(setup):  # noqa: F811
    repository, attempt, service, allowances, limits = enqueue(setup, provider="openai", model=MODEL)
    requests = []

    def transport(url, headers, body, timeout):
        payload = json.loads(body)
        requests.append(payload)
        claimed = {**attempt_context, "provider_name": "openai", "model_name": MODEL}
        return _response(_valid_output(claimed), input_tokens=1000, output_tokens=500, rid="resp_live")

    workspace = service.self_review_workspace(attempt["submission_id"])
    attempt_context = {
        "submission_body": service.repository.get_submission(service.learner_id, attempt["submission_id"])["body"],
        "rubric_key": workspace.rubric_key,
        "rubric_revision": workspace.rubric_revision,
        "rubric_criteria": [
            {"criterion_key": c.criterion_key, "title": c.title} for c in workspace.criteria
        ],
    }
    result = worker_for(setup, repository, openai_provider(transport)).run_once()

    assert result == {"status": "ran", "recovered": 0, "claimed": 1, "succeeded": 1, "failed": 0}
    assert attempt_row(setup, attempt["attempt_id"]) == ("succeeded", None)
    assert service.feedback_report(attempt["submission_id"]).feedback is not None
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 9

    # The provider received the pinned prompt, resolved through the submission's prompt version.
    prompt = service.current_prompt()
    prompt_text = requests[0]["input"][1]["content"][0]["text"]
    assert prompt.title in prompt_text and prompt.prompt_text in prompt_text
    assert "not supplied" not in prompt_text

    with psycopg.connect(setup) as connection:
        cost = connection.execute(
            "select actual_cost_micros_sgd from english_essay_feedback_reservations"
        ).fetchone()[0]
        call = connection.execute(
            "select outcome, input_tokens, output_tokens, cost_micros_sgd from ai_provider_call_receipts"
        ).fetchone()
    assert cost == 100 + 100  # 1000 in @ 0.1 SGD/M + 500 out @ 0.2 SGD/M
    assert call == ("response_received", 1000, 500, 200)
    assert worker_for(setup, repository, openai_provider(transport)).run_once()["claimed"] == 0


def test_invalid_output_uses_the_fallback_then_fails_and_releases(setup):  # noqa: F811
    repository, attempt, service, allowances, limits = enqueue(setup, provider="openai", model=MODEL)
    models = []

    def transport(url, headers, body, timeout):
        models.append(json.loads(body)["model"])
        return _response({"invalid": True}, input_tokens=100, output_tokens=50)

    provider = openai_provider(transport, fallback_model=FALLBACK)
    result = worker_for(setup, repository, provider).run_once()

    assert models == [MODEL, FALLBACK]
    assert result["claimed"] == result["failed"] == 1
    assert attempt_row(setup, attempt["attempt_id"]) == (
        "permanent_failed",
        "essay_feedback_provider_schema_invalid",
    )
    assert service.feedback_report(attempt["submission_id"]).feedback is None
    assert allowances.allowance(service.learner_id, limits).monthly_feedback_remaining == 10
    with psycopg.connect(setup) as connection:
        assert connection.execute(
            "select status from english_essay_feedback_reservations"
        ).fetchone()[0] == "released"
        # Both paid calls are still recorded against the attempt.
        assert connection.execute("select input_tokens from ai_provider_call_receipts").fetchone()[0] == 200


def test_lease_prevents_two_workers_claiming_one_job(setup):  # noqa: F811
    repository, attempt, *_ = enqueue(setup, provider="openai", model=MODEL)
    first = repository.claim_next(provider_name="openai", model_name=MODEL, worker_id="one", lease_seconds=60)
    assert first["attempt_id"] == attempt["attempt_id"]
    assert repository.claim_next(provider_name="openai", model_name=MODEL, worker_id="two", lease_seconds=60) is None
    assert repository.recover_expired(provider_name="openai", model_name=MODEL, limit=5, request_id="sweep") == 0


def test_concurrent_live_workers_call_the_provider_once(setup):  # noqa: F811
    repository, attempt, *_ = enqueue(setup, provider="openai", model=MODEL)
    calls = []

    class Counting:
        def generate(self, claimed):
            calls.append(claimed["attempt_id"])
            return ProviderFeedbackResult({"invalid": True}, 0)

    workers = [worker_for(setup, repository, Counting()) for _ in range(2)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda worker: worker.run_once(), workers))
    assert calls == [attempt["attempt_id"]]
    assert sum(result["claimed"] for result in results) == 1


def test_suspended_release_leaves_the_job_queued(setup):  # noqa: F811
    repository, attempt, *_ = enqueue(setup, provider="openai", model=MODEL)
    worker = EssayFeedbackWorker(
        settings(database_url=setup),
        provider_repository=repository,
        release_repository=release_repository(action="suspended"),
        provider=openai_provider(lambda *_: pytest.fail("no provider call")),
    )
    assert worker.run_once() == {"status": "refused", "reason": "release_not_recorded"}
    assert attempt_row(setup, attempt["attempt_id"]) == ("queued", None)
