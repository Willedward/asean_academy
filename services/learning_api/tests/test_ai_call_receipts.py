"""Per-dispatch usage evidence survives retries, validation failure and unknown outcomes."""

import json
from dataclasses import replace

import pytest
from test_ai_cost_report import NOW, report, row
from test_english_essay_provider_feedback import _repositories
from test_tutor_provider import (
    openai_provider,
    provider,
    run,
    successful_openai_response,
    successful_response,
    tutor_request,
)

from learning_api.ai_call_receipts import CallEvidence, CallRecorder, InMemoryCallLedger
from learning_api.english_essay_provider_feedback import (
    EssayProviderCallError,
    ProviderFeedbackResult,
    process_provider_feedback_attempt,
)
from learning_api.tutor_provider import TutorProviderResponseError


def recorder(ledger=None):
    return CallRecorder(
        ledger or InMemoryCallLedger(),
        student_id="student",
        tutor_reservation_id="reservation",
        provider_name="test-provider",
        model_name="test-model",
        policy_version="test-v1",
        input_price_micros_sgd=1000000,
        output_price_micros_sgd=2000000,
    )


@pytest.mark.parametrize(
    "factory,response,identity",
    [
        (provider, successful_response, "responseId"),
        (openai_provider, successful_openai_response, "id"),
    ],
)
def test_each_physical_retry_has_durable_identity_and_unknown_timeout(factory, response, identity):
    rec = recorder()
    outbound = []

    def transport(*_):
        # Persistence must happen before the transport can send bytes.
        assert len(rec.ledger.calls) == len(outbound) + 1
        outbound.append(1)
        if len(outbound) == 1:
            raise TimeoutError("PRIVATE exception and API KEY")
        payload = json.loads(response())
        payload[identity] = "supplier-response-123"
        return json.dumps(payload).encode()

    result = run(
        factory(transport, attempts=2).generate(replace(tutor_request(), call_recorder=rec))
    )
    calls = list(rec.ledger.calls.values())
    receipts = list(rec.ledger.receipts.values())
    assert len(calls) == len(receipts) == 2
    assert calls[1]["retry_of"] == calls[0]["id"]
    assert receipts[0]["cost_micros_sgd"] is None
    assert receipts[0]["valuation_quality"] == "unknown"
    assert receipts[1]["cost_micros_sgd"] == result.usage.cost_micros_sgd
    assert receipts[1]["valuation_quality"] == "configured_token_estimate"
    assert receipts[1]["provider_request_id"] == "supplier-response-123"
    assert "PRIVATE" not in str(rec.ledger.receipts) and "learner_message" not in str(
        rec.ledger.calls
    )


@pytest.mark.parametrize(
    "factory,response",
    [(provider, successful_response), (openai_provider, successful_openai_response)],
)
def test_malformed_output_preserves_usage_before_validation(factory, response):
    rec = recorder()
    payload = json.loads(response())
    payload.pop("candidates" if factory is provider else "output")
    with pytest.raises(TutorProviderResponseError):
        run(
            factory(lambda *_: json.dumps(payload).encode()).generate(
                replace(tutor_request(), call_recorder=rec)
            )
        )
    receipt = next(iter(rec.ledger.receipts.values()))
    assert receipt["cost_micros_sgd"] > 0
    assert receipt["valuation_quality"] == "configured_token_estimate"


@pytest.mark.parametrize("at_start", [True, False])
def test_receipt_storage_failure_never_dispatches_or_retries(at_start):
    class BrokenLedger(InMemoryCallLedger):
        def start(self, **source):
            if at_start:
                raise RuntimeError("Storage unavailable")
            return super().start(**source)

        def record(self, *args, **kwargs):
            raise RuntimeError("Storage unavailable")

    sent = []

    def transport(*_):
        sent.append(1)
        return successful_response()

    with pytest.raises(RuntimeError, match="Storage"):
        run(
            provider(transport, attempts=3).generate(
                replace(tutor_request(), call_recorder=recorder(BrokenLedger()))
            )
        )
    assert len(sent) == (0 if at_start else 1)


def test_failed_attempt_and_replay_keep_charge_evidence_without_consuming_allowance():
    allowances, repository, attempt = _repositories()

    class FailedProvider:
        def generate(self, claimed):
            raise EssayProviderCallError(
                CallEvidence(
                    "transport_error",
                    "provider_estimate",
                    "supplier-failed-call",
                    cost_micros_sgd=700,
                )
            )

    for _ in range(2):
        assert not process_provider_feedback_attempt(
            repository, attempt["attempt_id"], provider=FailedProvider(), request_id="test"
        )
    assert len(repository.ai_calls.calls) == len(repository.ai_calls.receipts) == 1
    assert next(iter(repository.ai_calls.receipts.values()))["cost_micros_sgd"] == 700
    assert next(iter(allowances.reservations.values()))["status"] == "released"
    assert not repository.feedback


def test_invalid_essay_output_keeps_provider_cost_and_does_not_publish():
    allowances, repository, attempt = _repositories()

    class InvalidProvider:
        def generate(self, claimed):
            return ProviderFeedbackResult({"invalid": "PRIVATE ESSAY"}, 700)

    assert not process_provider_feedback_attempt(
        repository, attempt["attempt_id"], provider=InvalidProvider(), request_id="test"
    )
    receipt = next(iter(repository.ai_calls.receipts.values()))
    assert receipt["cost_micros_sgd"] == 700
    assert "PRIVATE" not in str(repository.ai_calls.receipts)
    assert next(iter(allowances.reservations.values()))["status"] == "released"


@pytest.mark.parametrize(
    "kwargs",
    [
        {"input_tokens": True},
        {"cost_micros_sgd": -1},
        {"provider_request_id": "private text\n"},
        {"valuation_quality": "synthetic", "cost_micros_sgd": 1},
        {"valuation_quality": "provider_estimate"},
        {"cost_micros_sgd": 0},
        {"valuation_quality": "configured_token_estimate", "cost_micros_sgd": 1},
    ],
)
def test_invalid_receipt_evidence_is_rejected(kwargs):
    with pytest.raises(ValueError):
        CallEvidence("response_received", **kwargs)


def test_append_only_reconciliation_and_idempotent_replay():
    rec = recorder()
    call = rec.start()
    initial = rec.record(call, CallEvidence("transport_error"))
    evidence = CallEvidence("reconciled", "provider_estimate", "response-1", cost_micros_sgd=7)
    final = rec.ledger.record(call, "reconcile-1", evidence, supersedes=initial)
    assert rec.ledger.record(call, "reconcile-1", evidence, supersedes=initial) == final
    assert len(rec.ledger.receipts) == 2
    with pytest.raises(ValueError, match="Conflicting"):
        rec.ledger.record(
            call, "reconcile-1", replace(evidence, cost_micros_sgd=8), supersedes=initial
        )
    with pytest.raises(ValueError):
        rec.ledger.record(call, "reconcile-2", evidence, supersedes=initial)


def call_row(key="call-1", **overrides):
    return {
        "call_id": key,
        "receipt_id": "receipt-1",
        "feature": "tutor",
        "reservation_id": "one",
        "learner_id": "student",
        "activity_id": "session",
        "started_at": NOW,
        "provider_name": "test-provider",
        "model_name": "test-model",
        "policy_version": "test-v1",
        "cost_micros_sgd": 17,
        "valuation_quality": "provider_estimate",
        **overrides,
    }


def test_dispatch_replaces_reservation_proxy_unknown_not_zero_and_replays_do_not_add_cost():
    first = call_row()
    second = call_row("retry", retry_of="call-1", cost_micros_sgd=None, receipt_id=None)
    result = report([row(actual_cost_micros_sgd=999999)], calls=[first, second, first])
    assert len(result["facts"]) == 2
    assert sum(g["execution_cost_micros_sgd"] for g in result["groups"]) == 17
    assert sum(g["unknown_cost_facts"] for g in result["groups"]) == 1
    assert any("dispatch_outcome_unobserved" in f["flags"] for f in result["facts"])


def test_dispatch_period_does_not_fall_back_to_later_reservation_completion():
    assert report([row(has_call_evidence=True)])["facts"] == []


def test_shared_supplier_identity_withholds_ambiguous_aggregate_cost():
    result = report(
        [],
        calls=[
            call_row(provider_request_id="resp-1"),
            call_row("retry", provider_request_id="resp-1"),
        ],
    )
    assert len(result["facts"]) == 2
    assert result["groups"][0]["unknown_cost_facts"] == 2
    assert result["groups"][0]["execution_cost_micros_sgd"] == 0
    assert all(f["reported_cost_micros_sgd"] == 17 for f in result["facts"])
