from datetime import UTC, datetime
from uuid import uuid4

import pytest
from pydantic import ValidationError

from learning_api.fake_payment_gateway import FakePaymentGateway
from learning_api.payment_contracts import FakePaymentEvent, PaymentError, TestOffer
from learning_api.payment_repository import FakePaymentRepository


def offer_source():
    return {
        "offer_key": "synthetic-pass-v1",
        "amount_idr": 12345,
        "access_seconds": 3600,
        "checkout_seconds": 600,
        "capabilities": ["maths", "english", "gat", "essay", "tutor"],
        "refund_policy": "full_refund_revokes_immediately",
    }


def example_event():
    return FakePaymentEvent(
        event_id="test-paid",
        order_id=uuid4(),
        provider_reference="fake:example",
        state="paid",
        amount_idr=12345,
        currency="IDR",
        occurred_at=datetime(2026, 11, 17, tzinfo=UTC),
    )


@pytest.mark.parametrize("amount", [True, 1.2, 0, -1, "12345", 1_000_000_001])
def test_no_implicit_currency_or_price_coercion(amount):
    with pytest.raises(ValidationError):
        TestOffer.model_validate({**offer_source(), "amount_idr": amount})


def test_explicit_policy_and_strict_capabilities():
    source = offer_source()
    source.pop("refund_policy")
    with pytest.raises(ValidationError):
        TestOffer.model_validate(source)
    for override in [{"capabilities": ["maths", "maths"]}, {"currency": "USD"}, {"extra": 1}]:
        with pytest.raises(ValidationError):
            TestOffer.model_validate({**offer_source(), **override})


def test_fake_notifications_authenticate_exact_bytes():
    gateway = FakePaymentGateway(b"test-secret-not-for-live-use" * 2)
    event = example_event()
    body, signature = gateway.sign(event)
    assert gateway.verify(body, signature) == event
    for altered, sig in [(body + b" ", signature), (body, "0" * 64), (body, "é")]:
        with pytest.raises(PaymentError, match="invalid_signature"):
            gateway.verify(altered, sig)
    with pytest.raises(PaymentError, match="invalid_signature"):
        FakePaymentGateway(b"another-test-secret" * 3).verify(body, signature)


def test_notifications_reject_oversize_and_invalid_signed_schema():
    import hashlib
    import hmac

    secret = b"test-secret-not-for-live-use" * 2
    gateway = FakePaymentGateway(secret)
    for body in [b"x" * 4097, b"{}", b"not-json"]:
        signature = hmac.new(secret, body, hashlib.sha256).hexdigest()
        with pytest.raises(PaymentError, match="invalid_notification"):
            gateway.verify(body, signature)


def test_disabled_by_default_before_database_connection():
    repository = FakePaymentRepository("invalid://must-not-connect")
    with pytest.raises(PaymentError, match="fake_payments_disabled"):
        repository.has_test_access(str(uuid4()), "maths")


def test_fake_provider_history_cannot_rewrite_an_event():
    gateway = FakePaymentGateway(b"test-secret-not-for-live-use" * 2)
    event = example_event()
    gateway.record(event)
    gateway.record(event)
    assert len(gateway.notifications(event.provider_reference)) == 1
    with pytest.raises(PaymentError, match="payment_event_conflict"):
        gateway.record(event.model_copy(update={"state": "refunded"}))
