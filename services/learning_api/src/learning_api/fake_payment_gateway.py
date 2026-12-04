"""Zero-network fake gateway. Its HMAC format is NOT a real provider integration."""

from __future__ import annotations

import hashlib
import hmac

from pydantic import ValidationError

from .payment_contracts import FakePaymentEvent, PaymentError


class FakePaymentGateway:
    def __init__(self, secret: bytes):
        if not isinstance(secret, bytes) or len(secret) < 32:
            raise ValueError("Use a separate test secret of at least 32 bytes")
        self._secret = secret
        self._events: dict[str, tuple[bytes, str]] = {}

    def sign(self, event: FakePaymentEvent) -> tuple[bytes, str]:
        body = event.model_dump_json().encode()
        signature = hmac.new(self._secret, body, hashlib.sha256).hexdigest()
        return body, signature

    def verify(self, body: bytes, signature: str) -> FakePaymentEvent:
        if not isinstance(body, bytes) or len(body) > 4096 or not isinstance(signature, str):
            raise PaymentError("payment_invalid_notification", 400)
        expected = hmac.new(self._secret, body, hashlib.sha256).hexdigest()
        if not signature.isascii() or not hmac.compare_digest(expected, signature):
            raise PaymentError("payment_invalid_signature", 401)
        try:
            return FakePaymentEvent.model_validate_json(body)
        except ValidationError as error:
            raise PaymentError("payment_invalid_notification", 400) from error

    def record(self, event: FakePaymentEvent) -> None:
        """Simulate a provider-side change, including a lost push notification."""
        receipt = self.sign(event)
        if event.event_id in self._events and self._events[event.event_id] != receipt:
            raise PaymentError("payment_event_conflict")
        self._events[event.event_id] = receipt

    def notifications(self, reference: str) -> list[tuple[bytes, str]]:
        # Deliberately in-memory, for deterministic tests only; no live status/settlement claim.
        return [
            receipt
            for receipt in self._events.values()
            if self.verify(*receipt).provider_reference == reference
        ]
