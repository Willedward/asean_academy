from datetime import UTC, datetime, timedelta

import pytest
from test_english_essay_provider_feedback import _repositories

from learning_api.english_essay_fake_worker import (
    FAKE_MODEL,
    FAKE_PROVIDER,
    FakeEssayFeedbackProvider,
    run_fake_batch,
)
from learning_api.english_essay_provider_feedback import (
    ProviderFeedbackResult,
    process_provider_feedback_attempt,
)
from learning_api.english_essay_repository import InMemoryEnglishEssayRepository


def fake_attempt():
    return _repositories(provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL)


def test_fake_feedback_is_not_returned_as_live_feedback_in_memory():
    repository = InMemoryEnglishEssayRepository()
    repository.provider_feedback["fake"] = {
        "learner_id": "one",
        "submission_id": "one",
        "development_only": True,
    }
    assert repository._feedback_for_submission("one", "one") is None


@pytest.mark.parametrize("cost", [True, 0.5, -1])
def test_invalid_provider_usage_cannot_consume_allowance(cost):
    allowances, repository, attempt = fake_attempt()

    class BadUsageProvider(FakeEssayFeedbackProvider):
        def generate(self, claimed):
            return ProviderFeedbackResult(super().generate(claimed).output, cost)

    assert not process_provider_feedback_attempt(
        repository, attempt["attempt_id"], provider=BadUsageProvider(), request_id="invalid-usage"
    )
    assert (
        repository.attempts[attempt["attempt_id"]]["last_error_code"]
        == "essay_feedback_provider_usage_invalid"
    )
    assert next(iter(allowances.reservations.values()))["status"] == "released"


@pytest.mark.parametrize(
    "scenario,expected",
    [
        ("success", "succeeded"),
        ("timeout", "permanent_failed"),
        ("malformed", "permanent_failed"),
        ("evidence_mismatch", "permanent_failed"),
    ],
)
def test_fake_provider_uses_the_real_validation_and_allowance_lifecycle(scenario, expected):
    allowances, repository, attempt = fake_attempt()
    result = process_provider_feedback_attempt(
        repository,
        attempt["attempt_id"],
        provider=FakeEssayFeedbackProvider(scenario),
        request_id="test-worker",
    )
    assert result == (expected == "succeeded")
    assert repository.attempts[attempt["attempt_id"]]["status"] == expected
    assert len(repository.feedback) == (1 if result else 0)
    reservation = next(iter(allowances.reservations.values()))
    assert reservation["status"] == ("committed" if result else "released")
    assert not process_provider_feedback_attempt(
        repository,
        attempt["attempt_id"],
        provider=FakeEssayFeedbackProvider(scenario),
        request_id="replay",
    )
    assert len(allowances.events) == 2
    if result:
        assert next(iter(repository.feedback.values()))["development_only"] is True


def test_raw_provider_exceptions_are_not_saved_as_error_messages():
    _, repository, attempt = fake_attempt()

    class LeakyProvider:
        def generate(self, _attempt):
            raise RuntimeError("PRIVATE ESSAY and secret=do-not-store")

    assert not process_provider_feedback_attempt(
        repository, attempt["attempt_id"], provider=LeakyProvider(), request_id="test-worker"
    )
    row = repository.attempts[attempt["attempt_id"]]
    assert "PRIVATE" not in row["last_error_message"]
    assert "secret" not in row["last_error_message"]


def test_expired_claim_cannot_publish_feedback_or_consume_allowance():
    allowances, repository, attempt = fake_attempt()

    class ExpiredProvider(FakeEssayFeedbackProvider):
        def generate(self, claimed):
            repository.attempts[claimed["attempt_id"]]["lease_expires_at"] = (
                datetime.now(UTC) - timedelta(seconds=1)
            ).isoformat()
            return super().generate(claimed)

    assert not process_provider_feedback_attempt(
        repository, attempt["attempt_id"], provider=ExpiredProvider(), request_id="test-worker"
    )
    assert repository.feedback == {}
    assert next(iter(allowances.reservations.values()))["status"] == "released"


@pytest.mark.parametrize("limit", [0, 101, True])
def test_worker_rejects_unbounded_or_invalid_batches(limit):
    with pytest.raises(ValueError):
        run_fake_batch(None, max_jobs=limit)
