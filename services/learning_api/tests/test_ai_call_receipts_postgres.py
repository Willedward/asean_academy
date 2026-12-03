"""Real database receipts: concurrency, erasure, permissions and failed-call reporting."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace

import psycopg
import pytest
from psycopg.conninfo import make_conninfo
from test_ai_cost_report_postgres import extract, tutor_session
from test_essay_fake_worker_postgres import enqueue
from test_launch_readiness_postgres import catalogue as catalogue
from test_launch_readiness_postgres import clean_template as clean_template
from test_launch_readiness_postgres import database as database
from test_tutor_provider import provider, run, successful_response, tutor_request

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.ai_call_receipts import (
    CallDispatchDenied,
    CallEvidence,
    CallRecorder,
    PostgresCallLedger,
)
from learning_api.english_essay_provider_feedback import (
    ProviderFeedbackResult,
    process_claimed_provider_feedback_attempt,
)
from learning_api.tutor_repository import (
    PostgresTutorRepository,
    TutorLimits,
    UsageReservationQuote,
)

pytestmark = pytest.mark.postgres


def setup_call(database):
    learner, session = tutor_session(database)
    tutor = PostgresTutorRepository(database)
    reservation = tutor.reserve(
        learner,
        session,
        TutorLimits(20, 100000, 1000000, 10000000, 5000, 500, 10000),
        request_id="receipt-test",
        quote=UsageReservationQuote(5000, 500, 10000),
    )
    rec = CallRecorder(
        tutor.ai_calls,
        student_id=learner,
        tutor_reservation_id=reservation.reservation_id,
        provider_name="test-provider",
        model_name="test-model",
        policy_version="test-v1",
        input_price_micros_sgd=1000000,
        output_price_micros_sgd=2000000,
    )
    return tutor, reservation, rec


def test_transport_retries_persist_before_dispatch_and_survive_allowance_release(database):
    tutor, reservation, rec = setup_call(database)
    sent = []

    def transport(*_):
        with psycopg.connect(database) as connection:
            count = connection.execute("select count(*) from ai_provider_calls").fetchone()[0]
            assert count == len(sent) + 1
        sent.append(1)
        if len(sent) == 1:
            raise TimeoutError("PRIVATE supplier body")
        return successful_response()

    run(provider(transport, attempts=2).generate(replace(tutor_request(), call_recorder=rec)))
    tutor.release(reservation, request_id="release", reason="test")
    report = extract(database)
    assert len(report["facts"]) == 2
    assert sum(g["execution_cost_micros_sgd"] for g in report["groups"]) == 175
    assert sum(g["unknown_cost_facts"] for g in report["groups"]) == 1
    assert "PRIVATE" not in str(report)
    assert extract(database)["report_digest"] == report["report_digest"]
    with psycopg.connect(database) as connection:
        receipts = connection.execute("select count(*) from ai_provider_call_receipts").fetchone()[
            0
        ]
        assert receipts == 2


def test_concurrent_same_key_replay_and_append_only_resolution(database):
    _, _, rec = setup_call(database)
    call_id = rec.start()
    evidence = CallEvidence("transport_error")
    with ThreadPoolExecutor(max_workers=4) as pool:
        ids = list(pool.map(lambda _: rec.ledger.record(call_id, "transport", evidence), range(4)))
    assert len(set(ids)) == 1
    resolved = CallEvidence("reconciled", "provider_estimate", "response-id", cost_micros_sgd=90)
    final = rec.ledger.record(call_id, "verified-test-evidence", resolved, supersedes=ids[0])
    assert (
        rec.ledger.record(call_id, "verified-test-evidence", resolved, supersedes=ids[0]) == final
    )
    with pytest.raises(ValueError, match="Conflicting"):
        rec.ledger.record(
            call_id,
            "verified-test-evidence",
            replace(resolved, cost_micros_sgd=99),
            supersedes=ids[0],
        )
    with pytest.raises(psycopg.errors.UniqueViolation):
        rec.ledger.record(call_id, "conflicting-successor", resolved, supersedes=ids[0])
    fact = extract(database)["facts"][0]
    assert fact["execution_cost_micros_sgd"] == 90 and fact["observation_count"] == 2
    for statement in (
        "update ai_provider_calls set policy_version='forged'",
        "delete from ai_provider_calls",
        "update ai_provider_call_receipts set cost_micros_sgd=5",
        "delete from ai_provider_call_receipts",
    ):
        with pytest.raises(psycopg.errors.RaiseException), psycopg.connect(database) as connection:
            connection.execute(statement)


def test_crash_intent_is_unknown_and_service_role_can_record_but_clients_cannot(database):
    _, reservation, rec = setup_call(database)
    service = PostgresCallLedger(make_conninfo(database, options="-c role=service_role"))
    rec.ledger = service
    call_id = rec.start()
    fact = extract(database)["facts"][0]
    assert (
        fact["execution_cost_micros_sgd"] is None and "dispatch_outcome_unobserved" in fact["flags"]
    )
    rec.record(call_id, CallEvidence("transport_error"))
    for role in ("anon", "authenticated"):
        for table in ("ai_provider_calls", "ai_provider_call_receipts"):
            with (
                pytest.raises(psycopg.errors.InsufficientPrivilege),
                psycopg.connect(database) as connection,
            ):
                connection.execute(f"set local role {role}")
                connection.execute(f"select * from {table}")
    with psycopg.connect(database, row_factory=psycopg.rows.dict_row) as connection:
        counts = PostgresAccountDeletionRepository._counts(connection, reservation.learner_id)
        assert counts["ai_provider_calls"] == counts["ai_provider_call_receipts"] == 1
    with psycopg.connect(database) as connection:
        connection.execute(
            "select set_config('app.account_deletion_target',%s,true)", (reservation.learner_id,)
        )
        connection.execute("delete from auth.users where id=%s", (reservation.learner_id,))
        assert connection.execute("select count(*) from ai_provider_calls").fetchone()[0] == 0
        assert (
            connection.execute("select count(*) from ai_provider_call_receipts").fetchone()[0] == 0
        )


def test_wrong_owner_retry_source_and_estimate_cannot_be_forged(database):
    _, _, rec = setup_call(database)
    call_id = rec.start()
    _, other, other_rec = setup_call(database)
    with pytest.raises(psycopg.errors.RaiseException):
        rec.ledger.start(**{**rec.source, "student_id": other.learner_id}, retry_of=None)
    with pytest.raises(psycopg.errors.RaiseException):
        other_rec.ledger.start(**other_rec.source, retry_of=call_id)
    with pytest.raises(psycopg.errors.RaiseException):
        rec.record(
            call_id,
            CallEvidence(
                "response_received",
                "configured_token_estimate",
                input_tokens=1,
                output_tokens=1,
                cost_micros_sgd=100,
            ),
        )
    with pytest.raises(ValueError, match="Synthetic"):
        rec.record(call_id, CallEvidence("response_received", "synthetic", cost_micros_sgd=0))


def test_essay_failed_validation_preserves_cost_and_duplicate_dispatch_is_denied(database):
    repository, _, _, _, _ = enqueue(database)
    claimed = repository.claim_next(
        provider_name="development-fake",
        model_name="deterministic-fake-v1",
        worker_id="test",
        lease_seconds=60,
    )
    assert claimed

    class BadProvider:
        def generate(self, attempt):
            return ProviderFeedbackResult({"invalid": "PRIVATE essay"}, 700)

    assert not process_claimed_provider_feedback_attempt(
        repository, claimed, provider=BadProvider(), request_id="test"
    )
    fact = extract(database)["facts"][0]
    assert fact["execution_cost_micros_sgd"] == 700
    assert "PRIVATE" not in str(fact)
    with psycopg.connect(database) as connection:
        assert (
            connection.execute(
                "select status from english_essay_feedback_reservations where id=%s",
                (claimed["reservation_id"],),
            ).fetchone()[0]
            == "released"
        )
    assert not process_claimed_provider_feedback_attempt(
        repository, claimed, provider=BadProvider(), request_id="test"
    )


def test_duplicate_active_essay_lease_cannot_dispatch_twice(database):
    repository, _, _, _, _ = enqueue(database)
    claimed = repository.claim_next(
        provider_name="development-fake",
        model_name="deterministic-fake-v1",
        worker_id="test",
        lease_seconds=60,
    )
    rec = CallRecorder(
        repository.ai_calls,
        student_id=claimed["learner_id"],
        essay_reservation_id=claimed["reservation_id"],
        essay_attempt_id=claimed["attempt_id"],
        lease_token=claimed["lease_token"],
        provider_name=claimed["provider_name"],
        model_name=claimed["model_name"],
        policy_version=claimed["policy_version"],
    )
    rec.start()
    with pytest.raises(CallDispatchDenied, match="already_dispatched"):
        rec.start()
