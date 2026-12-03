"""Synthetic payment contracts. No merchant, production price or access policy is seeded."""

from __future__ import annotations

from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, Field, StringConstraints, model_validator

from .contracts import ApiModel

Key = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9:._-]{0,119}$")]
Capability = Literal["maths", "english", "gat", "tutor", "essay"]
PaymentState = Literal["pending", "failed", "expired", "cancelled", "paid", "refunded", "disputed"]


class TestOffer(ApiModel):
    __test__ = False
    offer_key: Key
    # Whole rupiah, explicitly NOT an implicit cents/minor-unit conversion.
    amount_idr: int = Field(strict=True, ge=1, le=1_000_000_000)
    currency: Literal["IDR"] = "IDR"
    access_seconds: int = Field(strict=True, ge=60, le=366 * 86400)
    checkout_seconds: int = Field(strict=True, ge=60, le=86400)
    capabilities: list[Capability] = Field(min_length=1, max_length=5)
    refund_policy: Literal["full_refund_revokes_immediately"]
    development_only: Literal[True] = True

    @model_validator(mode="after")
    def unique_capabilities(self):
        if len(set(self.capabilities)) != len(self.capabilities):
            raise ValueError("Capabilities must be unique")
        return self


class FakePaymentEvent(ApiModel):
    provider: Literal["development-fake"] = "development-fake"
    event_id: Key
    order_id: UUID
    provider_reference: Key
    state: PaymentState
    amount_idr: int = Field(strict=True, ge=1, le=1_000_000_000)
    currency: Literal["IDR"]
    occurred_at: AwareDatetime


class PaymentError(Exception):
    def __init__(self, code: str, status: int = 409):
        super().__init__(code)
        self.code, self.status = code, status


def next_state(current: PaymentState, incoming: PaymentState) -> PaymentState:
    """Payment confirmation outranks checkout failure; reversals can never resurrect access."""
    if current in {"refunded", "disputed"}:
        return current
    if incoming in {"refunded", "disputed"}:
        return incoming
    if current == "paid" or incoming == "paid":
        return "paid"
    if current != "pending":
        return current
    return incoming
