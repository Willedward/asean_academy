"""Disabled-by-default, server-only fake orders and entitlements.

No HTTP route imports this module. Identity/guardian authorisation must be established
by a future trusted adapter, never by accepting payer/student IDs from a browser.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import TypeAdapter

from .db import connect
from .engagement_policy import aware_utc
from .fake_payment_gateway import FakePaymentGateway
from .payment_contracts import Capability, Key, PaymentError, TestOffer, next_state


class FakePaymentRepository:
    def __init__(
        self,
        database_url: str,
        *,
        allow_development: bool = False,
        clock: Callable[[], datetime] | None = None,
    ):
        self.database_url = database_url
        self.allow_development = allow_development
        self.clock = clock  # Tests only; runtime adapters must use the database clock.

    def _connect(self):
        if self.allow_development is not True:
            raise PaymentError("fake_payments_disabled", 403)
        return connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        )

    def _now(self, connection):
        value = (
            self.clock()
            if self.clock
            else connection.execute("select clock_timestamp() as now").fetchone()["now"]
        )
        return aware_utc(value)

    def register_offer(self, offer: TestOffer):
        offer = TestOffer.model_validate(offer.model_dump(mode="json"))
        payload = offer.model_dump(mode="json")
        digest = hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        with self._connect() as connection:
            connection.execute(
                """insert into payment_test_offers values(%s,%s,%s)
                   on conflict do nothing""",
                (offer.offer_key, Jsonb(payload), digest),
            )
            row = connection.execute(
                "select content_sha256 from payment_test_offers where offer_key=%s",
                (offer.offer_key,),
            ).fetchone()
            if row["content_sha256"] != digest:
                raise PaymentError("payment_offer_revision_conflict")

    def create_order(self, payer_id: str, student_id: str, *, offer_key: str, idempotency_key: str):
        """Trusted caller only. Payer may differ from learner; never accepts a client price."""
        payer, student = UUID(payer_id), UUID(student_id)
        TypeAdapter(Key).validate_python(idempotency_key)
        with self._connect() as connection:
            source = connection.execute(
                "select payload from payment_test_offers where offer_key=%s", (offer_key,)
            ).fetchone()
            if not source:
                raise PaymentError("payment_offer_not_found", 404)
            offer = TestOffer.model_validate(source["payload"])
            now, order_id = self._now(connection), uuid4()
            connection.execute(
                """insert into payment_test_orders
                (id,payer_id,student_id,idempotency_key,offer_key,provider_reference,
                 amount_idr,currency,status,created_at,checkout_expires_at)
                values(%s,%s,%s,%s,%s,%s,%s,'IDR','pending',%s,%s)
                on conflict(payer_id,idempotency_key) do nothing""",
                (
                    order_id,
                    payer,
                    student,
                    idempotency_key,
                    offer_key,
                    f"fake:{order_id}",
                    offer.amount_idr,
                    now,
                    now + timedelta(seconds=offer.checkout_seconds),
                ),
            )
            row = connection.execute(
                "select * from payment_test_orders where payer_id=%s and idempotency_key=%s",
                (payer, idempotency_key),
            ).fetchone()
            if row["student_id"] != student or row["offer_key"] != offer_key:
                raise PaymentError("payment_checkout_replay_conflict")
            return self._view(row, now)

    @staticmethod
    def _view(row, now):
        # No payer identity or secret in the returned checkout representation.
        return {
            "order_id": str(row["id"]),
            "provider_reference": row["provider_reference"],
            "offer_key": row["offer_key"],
            "amount_idr": row["amount_idr"],
            "currency": row["currency"],
            "status": row["status"],
            "checkout_expires_at": row["checkout_expires_at"],
            "checkout_expired": now >= row["checkout_expires_at"],
            "development_only": True,
        }

    def order(self, payer_id: str, order_id: str):
        with self._connect() as connection:
            row = connection.execute(
                "select * from payment_test_orders where id=%s and payer_id=%s",
                (UUID(order_id), UUID(payer_id)),
            ).fetchone()
            if not row:
                raise PaymentError("payment_order_not_found", 404)
            return self._view(row, self._now(connection))

    def receive(
        self,
        gateway: FakePaymentGateway,
        body: bytes,
        signature: str,
        *,
        source: Literal["notification", "reconciliation"] = "notification",
    ):
        event = gateway.verify(body, signature)
        if source not in {"notification", "reconciliation"}:
            raise PaymentError("payment_invalid_source", 422)
        digest = hashlib.sha256(body).hexdigest()
        with self._connect() as connection:
            # Serialise the global event ID before order locks, including cross-order replays.
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s,0))",
                ("fake-payment-event:" + event.event_id,),
            )
            previous = connection.execute(
                "select * from payment_test_events where event_id=%s", (event.event_id,)
            ).fetchone()
            if previous:
                if previous["content_sha256"] != digest:
                    raise PaymentError("payment_event_conflict")
                return {"replayed": True, "status": previous["resulting_state"]}
            order = connection.execute(
                "select * from payment_test_orders where id=%s for update", (event.order_id,)
            ).fetchone()
            if not order:
                raise PaymentError("payment_order_not_found", 404)
            if (
                event.provider_reference != order["provider_reference"]
                or event.amount_idr != order["amount_idr"]
                or event.currency != order["currency"]
            ):
                raise PaymentError("payment_order_mismatch")
            now = self._now(connection)
            if not order["created_at"] <= event.occurred_at <= now:
                raise PaymentError("payment_invalid_event_time")
            state = next_state(order["status"], event.state)
            paid_at = order["paid_at"]
            if state == "paid" and event.state == "paid":
                if paid_at is not None and paid_at != event.occurred_at:
                    raise PaymentError("payment_settlement_time_conflict")
                paid_at = event.occurred_at
            if state == "paid" and order["status"] != "paid":
                payload = connection.execute(
                    "select payload from payment_test_offers where offer_key=%s",
                    (order["offer_key"],),
                ).fetchone()["payload"]
                offer = TestOffer.model_validate(payload)
                self._grant(connection, order, offer, paid_at)
            if state in {"refunded", "disputed"}:
                connection.execute(
                    """update payment_test_entitlements set revoked_at=coalesce(revoked_at,%s)
                       where order_id=%s""",
                    (now, event.order_id),
                )
            connection.execute(
                "update payment_test_orders set status=%s,paid_at=%s where id=%s",
                (state, paid_at, event.order_id),
            )
            connection.execute(
                """insert into payment_test_events
                (event_id,order_id,content_sha256,reported_state,occurred_at,received_at,
                 resulting_state,source) values(%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    event.event_id,
                    event.order_id,
                    digest,
                    event.state,
                    event.occurred_at,
                    now,
                    state,
                    source,
                ),
            )
            return {"replayed": False, "status": state}

    @staticmethod
    def _grant(connection, order, offer, paid_at):
        connection.execute(
            """insert into payment_test_entitlements
            (order_id,student_id,capabilities,starts_at,ends_at) values(%s,%s,%s,%s,%s)""",
            (
                order["id"],
                order["student_id"],
                Jsonb(offer.capabilities),
                paid_at,
                paid_at + timedelta(seconds=offer.access_seconds),
            ),
        )

    def has_test_access(self, student_id: str, capability: Capability) -> bool:
        """Synthetic access only: MUST NOT be used as production API authorisation."""
        TypeAdapter(Capability).validate_python(capability)
        with self._connect() as connection:
            now = self._now(connection)
            return connection.execute(
                """select exists(select 1 from payment_test_entitlements e
                join payment_test_orders o on o.id=e.order_id
                where e.student_id=%s and o.status='paid' and e.revoked_at is null
                  and e.starts_at <= %s and %s < e.ends_at and e.capabilities ? %s) as allowed""",
                (UUID(student_id), now, now, capability),
            ).fetchone()["allowed"]

    def reconcile(self, gateway: FakePaymentGateway, payer_id: str, order_id: str):
        """Replay fake provider history through the identical verifier/atomic handler."""
        order = self.order(payer_id, order_id)
        notifications = gateway.notifications(order["provider_reference"])
        if len(notifications) > 100:
            raise PaymentError("payment_reconciliation_batch_too_large")
        outcomes = [self.receive(gateway, *item, source="reconciliation") for item in notifications]
        return {"processed": len(outcomes), "replayed": sum(x["replayed"] for x in outcomes)}
