"""Disposable PostgreSQL tests; no merchant, money or production access is involved."""

from __future__ import annotations

import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from test_fake_payment_contracts import offer_source

from learning_api.fake_payment_gateway import FakePaymentGateway
from learning_api.payment_contracts import FakePaymentEvent, PaymentError, TestOffer
from learning_api.payment_repository import FakePaymentRepository

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


@pytest.fixture
def context():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "payment_test_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        people = [str(uuid4()) for _ in range(3)]
        with psycopg.connect(target, autocommit=True) as connection:
            connection.execute(helper)
            connection.execute(
                (ROOT / "supabase/migrations/202611170058_fake_payment_foundation.sql").read_text()
            )
            for person in people:
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)",
                    (person, "synthetic@example.invalid"),
                )
        clock = [datetime(2026, 11, 17, 6, tzinfo=UTC)]
        repository = FakePaymentRepository(target, allow_development=True, clock=lambda: clock[0])
        repository.register_offer(TestOffer.model_validate(offer_source()))
        gateway = FakePaymentGateway(b"synthetic-test-secret-not-live" * 2)
        yield target, people, clock, repository, gateway
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def checkout(context, key="checkout-one", student=None):
    _, people, _, repository, _ = context
    return repository.create_order(
        people[0], student or people[1], offer_key="synthetic-pass-v1", idempotency_key=key
    )


def event(context, order, state="paid", **overrides):
    return FakePaymentEvent.model_validate(
        {
            "event_id": "event-" + uuid4().hex,
            "order_id": order["order_id"],
            "provider_reference": order["provider_reference"],
            "amount_idr": order["amount_idr"],
            "currency": "IDR",
            "state": state,
            "occurred_at": context[2][0],
            **overrides,
        }
    )


def send(context, item):
    return context[3].receive(context[4], *context[4].sign(item))


def counts(url):
    with psycopg.connect(url) as connection:
        return tuple(
            connection.execute(
                sql.SQL("select count(*) from {}").format(sql.Identifier(table))
            ).fetchone()[0]
            for table in ["payment_test_orders", "payment_test_events", "payment_test_entitlements"]
        )


def test_server_price_payer_ownership_and_concurrent_checkout_replay(context):
    url, people, _, repository, _ = context
    with ThreadPoolExecutor(max_workers=4) as executor:
        orders = list(executor.map(lambda _: checkout(context), range(4)))
    assert len({x["order_id"] for x in orders}) == 1
    assert orders[0]["amount_idr"] == 12345
    assert counts(url) == (1, 0, 0)
    with pytest.raises(PaymentError, match="checkout_replay_conflict"):
        checkout(context, student=people[2])
    with pytest.raises(PaymentError, match="order_not_found"):
        repository.order(people[2], orders[0]["order_id"])
    assert repository.order(people[0], orders[0]["order_id"])["status"] == "pending"


def test_paid_atomic_owned_scoped_access_and_expiry(context):
    url, people, clock, repository, _ = context
    limited = TestOffer.model_validate(
        {**offer_source(), "offer_key": "maths-only", "capabilities": ["maths"]}
    )
    repository.register_offer(limited)
    order = repository.create_order(
        people[0], people[1], offer_key="maths-only", idempotency_key="limited"
    )
    assert not repository.has_test_access(people[1], "maths")
    item = event(context, order)
    assert send(context, item) == {"replayed": False, "status": "paid"}
    assert send(context, item)["replayed"]
    assert counts(url) == (1, 1, 1)
    assert repository.has_test_access(people[1], "maths")
    assert not repository.has_test_access(people[1], "essay")
    assert not repository.has_test_access(people[0], "maths")
    assert not repository.has_test_access(people[2], "maths")
    clock[0] += timedelta(seconds=3600)
    assert not repository.has_test_access(people[1], "maths")
    send(context, item)  # Replay cannot restart the duration.
    assert not repository.has_test_access(people[1], "maths")


@pytest.mark.parametrize("state", ["pending", "failed", "expired", "cancelled"])
def test_unpaid_states_never_grant_and_late_settlement_can_correct(context, state):
    order = checkout(context)
    send(context, event(context, order, state))
    assert not context[3].has_test_access(context[1][1], "maths")
    send(context, event(context, order))
    assert context[3].has_test_access(context[1][1], "maths")
    send(context, event(context, order, "failed"))
    assert context[3].has_test_access(context[1][1], "maths")


@pytest.mark.parametrize("state", ["refunded", "disputed"])
@pytest.mark.parametrize("reversal_first", [False, True])
def test_reversal_cannot_be_undone_by_delayed_payment(context, state, reversal_first):
    order = checkout(context)
    paid, reversal = event(context, order), event(context, order, state)
    if not reversal_first:
        send(context, paid)
    send(context, reversal)
    send(context, paid)
    send(context, event(context, order))
    assert not context[3].has_test_access(context[1][1], "maths")
    assert context[3].order(context[1][0], order["order_id"])["status"] == state


def test_reversing_one_order_preserves_other_valid_pass(context):
    first, second = checkout(context), checkout(context, "another-purchase")
    send(context, event(context, first))
    send(context, event(context, second))
    send(context, event(context, first, "refunded"))
    assert context[3].has_test_access(context[1][1], "maths")


def test_duplicate_and_different_event_ids_do_not_multiply_grants(context):
    order = checkout(context)
    item = event(context, order)
    with ThreadPoolExecutor(max_workers=4) as executor:
        results = list(executor.map(lambda _: send(context, item), range(4)))
    assert sum(x["replayed"] for x in results) == 3
    with ThreadPoolExecutor(max_workers=4) as executor:
        list(executor.map(lambda _: send(context, event(context, order)), range(4)))
    assert counts(context[0]) == (1, 5, 1)


def test_simultaneous_payment_and_refund_always_revoke(context):
    order = checkout(context)
    items = [event(context, order), event(context, order, "refunded")]
    with ThreadPoolExecutor(max_workers=2) as executor:
        list(executor.map(lambda item: send(context, item), items))
    assert not context[3].has_test_access(context[1][1], "maths")
    assert context[3].order(context[1][0], order["order_id"])["status"] == "refunded"


def test_forgery_mismatch_event_conflict_and_invalid_time_leave_no_grants(context):
    order = checkout(context)
    repository, gateway = context[3:]
    body, _ = gateway.sign(event(context, order))
    with pytest.raises(PaymentError, match="invalid_signature"):
        repository.receive(gateway, body, "0" * 64)
    for change in [
        {"amount_idr": 1},
        {"provider_reference": "fake:wrong"},
        {"occurred_at": context[2][0] + timedelta(seconds=1)},
        {"occurred_at": context[2][0] - timedelta(seconds=1)},
    ]:
        with pytest.raises(PaymentError):
            send(context, event(context, order, **change))
    assert counts(context[0]) == (1, 0, 0)
    item = event(context, order, "pending")
    send(context, item)
    with pytest.raises(PaymentError, match="event_conflict"):
        send(context, item.model_copy(update={"state": "paid"}))
    assert counts(context[0]) == (1, 1, 0)


def test_lost_notification_reconciliation_preserves_original_duration(context):
    _, people, clock, repository, gateway = context
    order = checkout(context)
    gateway.record(event(context, order))
    clock[0] += timedelta(seconds=1800)
    assert repository.order(people[0], order["order_id"])["checkout_expired"]
    assert not repository.has_test_access(people[1], "maths")
    assert repository.reconcile(gateway, people[0], order["order_id"]) == {
        "processed": 1,
        "replayed": 0,
    }
    assert repository.has_test_access(people[1], "maths")
    assert repository.reconcile(gateway, people[0], order["order_id"])["replayed"] == 1
    clock[0] += timedelta(seconds=1800)
    assert not repository.has_test_access(people[1], "maths")
    gateway.record(event(context, order, "refunded"))
    repository.reconcile(gateway, people[0], order["order_id"])
    assert repository.order(people[0], order["order_id"])["status"] == "refunded"


def test_atomic_rollback_after_grant_allows_safe_retry(context, monkeypatch):
    order = checkout(context)
    repository = context[3]
    original = repository._grant

    def fail_after_write(*args):
        original(*args)
        raise RuntimeError("synthetic persistence failure")

    item = event(context, order)
    with monkeypatch.context() as patch:
        patch.setattr(repository, "_grant", fail_after_write)
        with pytest.raises(RuntimeError):
            send(context, item)
    assert counts(context[0]) == (1, 0, 0)
    assert repository.order(context[1][0], order["order_id"])["status"] == "pending"
    send(context, item)
    assert counts(context[0]) == (1, 1, 1)


def test_immutable_offer_and_no_browser_database_access(context):
    url, _, _, repository, _ = context
    repository.register_offer(TestOffer.model_validate(offer_source()))
    with pytest.raises(PaymentError, match="offer_revision_conflict"):
        repository.register_offer(TestOffer.model_validate({**offer_source(), "amount_idr": 1}))
    for role in ["anon", "authenticated"]:
        with psycopg.connect(url) as connection:
            connection.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                connection.execute("select * from payment_test_orders")


def test_refund_receipt_failure_rolls_back_revocation_and_order(context):
    url, people, _, repository, _ = context
    order = checkout(context)
    send(context, event(context, order))
    with psycopg.connect(url) as connection:
        connection.execute("""
            create function fail_test_refund_receipt() returns trigger language plpgsql as $$
            begin
                if new.reported_state = 'refunded' then
                    raise exception 'synthetic receipt failure';
                end if;
                return new;
            end;
            $$;
            create trigger fail_test_refund before insert on payment_test_events
            for each row execute function fail_test_refund_receipt();
        """)
    with pytest.raises(psycopg.errors.RaiseException, match="synthetic receipt failure"):
        send(context, event(context, order, "refunded"))
    assert repository.order(people[0], order["order_id"])["status"] == "paid"
    assert repository.has_test_access(people[1], "maths")
    assert counts(url) == (1, 1, 1)


def test_persisted_replay_after_restart_and_settlement_timestamp_conflict(context):
    url, people, clock, _, gateway = context
    order = checkout(context)
    item = event(context, order)
    send(context, item)
    restarted = FakePaymentRepository(url, allow_development=True, clock=lambda: clock[0])
    assert restarted.receive(gateway, *gateway.sign(item))["replayed"]
    assert restarted.has_test_access(people[1], "maths")
    clock[0] += timedelta(seconds=10)
    with pytest.raises(PaymentError, match="settlement_time_conflict"):
        send(context, event(context, order))
    assert counts(url) == (1, 1, 1)


def test_event_identity_cannot_move_between_orders(context):
    first, second = checkout(context), checkout(context, "second-order")
    item = event(context, first, "pending")
    send(context, item)
    with pytest.raises(PaymentError, match="event_conflict"):
        send(context, event(context, second, event_id=item.event_id))
    assert counts(context[0]) == (2, 1, 0)
