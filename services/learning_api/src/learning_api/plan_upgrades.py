"""What an upgrade costs, and the access it opens. Pure rules, no database (William's decisions, 16 Dec 2026; prices from 17 Dec 2026).

- Practice -> Practice + AI Tutor, both monthly: the tutor month price minus what was paid (Rp 250.000 today: 549.000 - 299.000).
  Same end date.
- Practice -> Practice + AI Tutor, both until the test: Rp 226.000 for each month left (475.000 - 249.000), the current month counted
  as a full month. Same end date. Never more than buying the tutor plan outright would have cost on top.
- Monthly -> until the test (same tier or higher): the until-the-test price minus what was paid this month.
  Access then runs until the test.
- No downgrades, and until-the-test plans do not move back to monthly. A cheaper plan is simply bought again
  and starts when the current one ends.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from .paid_access import TIER_RANK, add_month

BUNDLE_TIER_UPGRADE_PER_MONTH_IDR = 226_000
MIN_PAYMENT_IDR = 1000  # The smallest amount payment_requests accepts.


class UpgradeNotAllowed(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


@dataclass(frozen=True)
class CurrentPlan:
    """The plan being upgraded: its first payment plus any upgrades already approved."""

    kind: str  # monthly | until_test, of the latest approved step
    tier: str  # practice | practice_tutor, the highest approved
    paid_idr: int  # everything paid for this plan so far
    starts_at: datetime  # when its access began (or begins)
    ends_at: datetime  # when its access ends


@dataclass(frozen=True)
class TargetPlan:
    kind: str
    tier: str
    price_idr: int
    ends_at: datetime | None  # the end of the test day for an until-the-test plan; None for monthly


@dataclass(frozen=True)
class UpgradeQuote:
    amount_idr: int
    starts_at: datetime
    ends_at: datetime
    months_left: int | None  # set for until-the-test tier upgrades


def months_left(start: datetime, end: datetime) -> int:
    """Whole months from `start` until `end`, a part month counted as a full month (at least 1)."""
    months, step = 0, start
    while step < end:
        step = add_month(step)
        months += 1
    return max(months, 1)


def quote_upgrade(current: CurrentPlan, target: TargetPlan, now: datetime) -> UpgradeQuote:
    if current.ends_at <= now:
        raise UpgradeNotAllowed("upgrade_plan_ended", "This plan has already ended. Choose a new plan instead.")
    if TIER_RANK[target.tier] < TIER_RANK[current.tier]:
        raise UpgradeNotAllowed(
            "upgrade_is_downgrade", "A cheaper plan can only start when the current one ends."
        )
    start = max(now, current.starts_at)
    if current.kind == "until_test" and target.kind == "monthly":
        raise UpgradeNotAllowed("upgrade_shorter", "An until-the-test plan can't change to a monthly plan.")
    if current.kind == target.kind:
        if TIER_RANK[target.tier] == TIER_RANK[current.tier]:
            raise UpgradeNotAllowed("upgrade_same_plan", "This is already your plan.")
        if current.kind == "monthly":
            amount = target.price_idr - current.paid_idr
            months = None
        else:
            months = months_left(start, current.ends_at)
            amount = min(months * BUNDLE_TIER_UPGRADE_PER_MONTH_IDR, target.price_idr - current.paid_idr)
        ends = current.ends_at
    else:  # monthly -> until the test
        if target.ends_at is None or target.ends_at <= current.ends_at:
            raise UpgradeNotAllowed(
                "upgrade_shorter", "This plan would end before your current one. Pay again when it ends."
            )
        amount, months, start, ends = target.price_idr - current.paid_idr, None, now, target.ends_at
    if amount < MIN_PAYMENT_IDR:
        raise UpgradeNotAllowed("upgrade_nothing_to_pay", "There is nothing to pay for this change. Write to us.")
    return UpgradeQuote(amount_idr=amount, starts_at=start, ends_at=ends, months_left=months)
