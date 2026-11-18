"""Cross-foundation backend journey; this is separate from learner browser acceptance."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path

import psycopg
import pytest
from test_engagement_delivery_postgres import context as context
from test_engagement_delivery_postgres import english, maths
from test_engagement_delivery_postgres import source as source
from test_essay_fake_worker_postgres import enqueue
from test_fake_payment_contracts import offer_source
from test_gat_assessment import synthetic_source

from learning_api.engagement_delivery import EngagementDeliveryRepository
from learning_api.engagement_repository import EngagementError, EngagementRepository
from learning_api.english_essay_repository import EnglishEssayError, PostgresEnglishEssayRepository
from learning_api.fake_payment_gateway import FakePaymentGateway
from learning_api.gat_assessment import GatAssessmentRepository, GatError
from learning_api.payment_contracts import FakePaymentEvent, PaymentError, TestOffer
from learning_api.payment_repository import FakePaymentRepository

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


def command(url, script, *arguments):
    result = subprocess.run(
        [
            sys.executable,
            str(ROOT / "services/learning_api/scripts" / script),
            *map(str, arguments),
        ],
        cwd=ROOT,
        env={**os.environ, "ASEAN_ACADEMY_ENV": "test", "TEST_DATABASE_URL": url},
        capture_output=True,
        text=True,
        timeout=30,
    )
    # Avoid dumping driver errors or connection strings into a CI assertion.
    assert result.returncode == 0, f"{script} exited {result.returncode}"
    return json.loads(result.stdout)


def test_synthetic_paid_learning_worker_and_league_journey_preserves_release_boundaries(
    context, tmp_path
):
    url, people, ledger, delivery, catalogue = context
    learner, payer, outsider = people
    payments = FakePaymentRepository(url, allow_development=True)
    payments.register_offer(TestOffer.model_validate(offer_source()))
    order = payments.create_order(
        payer, learner, offer_key="synthetic-pass-v1", idempotency_key="journey-order"
    )
    assert not payments.has_test_access(learner, "maths")
    gateway = FakePaymentGateway(b"synthetic-journey-secret" * 2)
    paid = FakePaymentEvent(
        event_id="journey-paid",
        order_id=order["order_id"],
        provider_reference=order["provider_reference"],
        amount_idr=order["amount_idr"],
        currency="IDR",
        state="paid",
        occurred_at=datetime.now(UTC),
    )
    assert payments.receive(gateway, *gateway.sign(paid))["status"] == "paid"
    restarted_payments = FakePaymentRepository(url, allow_development=True)
    assert restarted_payments.receive(gateway, *gateway.sign(paid))["replayed"]
    assert restarted_payments.has_test_access(learner, "maths")
    assert not restarted_payments.has_test_access(outsider, "maths")
    with pytest.raises(PaymentError):
        restarted_payments.order(outsider, order["order_id"])

    # Membership and consent are explicit synthetic setup, before any rewardable work.
    ledger.create_league(
        "journey-cohort", policy_key="synthetic-delivery-v1", title="Synthetic cohort"
    )
    for person in (learner, payer):
        ledger.register_membership(person, "journey-cohort")
        ledger.set_opt_in(person, "journey-cohort", True)
    maths(context)
    english(context)

    # Draft GAT import is a real CLI process; response state survives a new repository.
    path = tmp_path / "synthetic-gat.json"
    path.write_text(json.dumps(synthetic_source()))
    imported = command(url, "gat_content.py", path, "--import-drafts")
    assert imported["questions"] == 6
    gat = GatAssessmentRepository(url, allow_draft_preview=True)
    session = gat.create_session(learner, "gat-form-practice", "journey-gat")
    gat.save(
        learner,
        session["session_id"],
        position=1,
        choice="B",
        expected_revision=0,
        idempotency_key="journey-save",
    )
    resumed_gat = GatAssessmentRepository(url, allow_draft_preview=True)
    assert resumed_gat.session(learner, session["session_id"])["items"][0]["saved_choice"] == "B"
    with pytest.raises(GatError):
        resumed_gat.session(outsider, session["session_id"])
    result = resumed_gat.submit(learner, session["session_id"])
    assert result["score"] == 1
    assert resumed_gat.submit(learner, session["session_id"]) == result
    with pytest.raises(GatError):
        GatAssessmentRepository(url).session(learner, session["session_id"])

    # The essay uses real immutable submission/self-review/allowance records and a
    # separate fake-worker process. Fake output must stay outside the learner report.
    _, attempt, essays, allowances, limits = enqueue(url, learner=learner)
    with pytest.raises(EnglishEssayError):
        PostgresEnglishEssayRepository(url).get_submission(outsider, attempt["submission_id"])
    first = command(url, "essay_fake_worker.py", "--max-jobs", 1)
    assert first["succeeded"] == 1
    assert command(url, "essay_fake_worker.py", "--max-jobs", 1)["claimed"] == 0
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select status from english_essay_provider_feedback_attempts where id=%s and student_id=%s",
            (attempt["attempt_id"], learner),
        ).fetchone() == ("succeeded",)
    assert allowances.allowance(learner, limits).monthly_feedback_remaining == 9
    assert essays.feedback_report(attempt["submission_id"]).feedback is None

    restarted_delivery = EngagementDeliveryRepository(url, catalogue)
    assert restarted_delivery.reconcile()["captured"] == 0
    receipts = restarted_delivery.drain()
    assert receipts["delivered"] == 2 and receipts["ignored"] == 1  # GAT remains preview-only.
    assert restarted_delivery.drain()["delivered"] == 0
    restarted_ledger = EngagementRepository(url)
    assert restarted_ledger.progress(learner)["total_xp"] == 20
    board = restarted_ledger.leaderboard(learner, "journey-cohort")
    assert board["entries"][0]["xp"] == 20
    assert all(person not in json.dumps(board) for person in people)
    restarted_ledger.set_opt_in(learner, "journey-cohort", False)
    assert len(restarted_ledger.leaderboard(payer, "journey-cohort")["entries"]) == 1
    with pytest.raises(EngagementError):
        restarted_ledger.leaderboard(learner, "journey-cohort")

    refund = paid.model_copy(update={"event_id": "journey-refund", "state": "refunded"})
    assert restarted_payments.receive(gateway, *gateway.sign(refund))["status"] == "refunded"
    assert not restarted_payments.has_test_access(learner, "maths")
    # Reversing the synthetic pass does not erase the learner's work or re-release fake feedback.
    assert restarted_ledger.progress(learner)["total_xp"] == 20
    assert essays.feedback_report(attempt["submission_id"]).feedback is None
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select count(*) from english_essay_provider_feedback where student_id=%s", (learner,)
        ).fetchone() == (1,)
