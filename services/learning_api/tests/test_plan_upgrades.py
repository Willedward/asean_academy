"""Upgrade prices and windows, and which plan includes which AI feature (no database)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from learning_api.paid_access import plan_includes
from learning_api.plan_upgrades import (
    CurrentPlan,
    TargetPlan,
    UpgradeNotAllowed,
    months_left,
    quote_upgrade,
)

NOW = datetime(2026, 12, 16, 3, 0, tzinfo=UTC)
TEST_END = datetime(2027, 4, 4, 17, 0, tzinfo=UTC)  # The end of 4 Apr 2027 in Jakarta.
MONTH_END = datetime(2027, 1, 10, 3, 0, tzinfo=UTC)


def monthly(tier="practice", paid=250_000, ends=MONTH_END, starts=NOW - timedelta(days=6)):
    return CurrentPlan(kind="monthly", tier=tier, paid_idr=paid, starts_at=starts, ends_at=ends)


def bundle(tier="practice", paid=800_000, starts=NOW - timedelta(days=5)):
    return CurrentPlan(kind="until_test", tier=tier, paid_idr=paid, starts_at=starts, ends_at=TEST_END)


TUTOR_MONTH = TargetPlan(kind="monthly", tier="practice_tutor", price_idr=500_000, ends_at=None)
PRACTICE_MONTH = TargetPlan(kind="monthly", tier="practice", price_idr=250_000, ends_at=None)
TUTOR_BUNDLE = TargetPlan(kind="until_test", tier="practice_tutor", price_idr=1_700_000, ends_at=TEST_END)
PRACTICE_BUNDLE = TargetPlan(kind="until_test", tier="practice", price_idr=800_000, ends_at=TEST_END)


def test_monthly_practice_to_monthly_tutor_costs_250000_and_keeps_the_end_date():
    quote = quote_upgrade(monthly(), TUTOR_MONTH, NOW)
    assert quote.amount_idr == 250_000
    assert (quote.starts_at, quote.ends_at) == (NOW, MONTH_END)


def test_bundle_upgrade_is_226000_per_month_left_counting_this_month_in_full():
    # 16 Dec to 4 Apr: 16 Jan, 16 Feb, 16 Mar, 16 Apr -> four months; 4 x 226.000 is capped at 900.000.
    quote = quote_upgrade(bundle(), TUTOR_BUNDLE, NOW)
    assert quote.months_left == 4 and quote.amount_idr == 900_000
    assert quote.ends_at == TEST_END
    # Two weeks before the test: one (part) month left.
    late = TEST_END - timedelta(days=14)
    assert quote_upgrade(bundle(), TUTOR_BUNDLE, late).amount_idr == 226_000
    # 1 Mar to 4 Apr is one month and a few days: two months.
    march = datetime(2027, 3, 1, 3, 0, tzinfo=UTC)
    assert quote_upgrade(bundle(), TUTOR_BUNDLE, march).amount_idr == 452_000


def test_bundle_upgrade_never_costs_more_than_the_price_difference():
    early = datetime(2026, 12, 1, 3, 0, tzinfo=UTC)  # Five part months left: 5 x 226.000 > 900.000.
    quote = quote_upgrade(bundle(starts=early), TUTOR_BUNDLE, early)
    assert quote.months_left == 5 and quote.amount_idr == 900_000


def test_monthly_to_bundle_is_the_bundle_price_minus_this_months_payment():
    same_tier = quote_upgrade(monthly(), PRACTICE_BUNDLE, NOW)
    assert same_tier.amount_idr == 550_000 and same_tier.ends_at == TEST_END and same_tier.starts_at == NOW
    assert quote_upgrade(monthly(), TUTOR_BUNDLE, NOW).amount_idr == 1_450_000
    assert quote_upgrade(monthly("practice_tutor", 500_000), TUTOR_BUNDLE, NOW).amount_idr == 1_200_000


def test_chained_upgrades_count_everything_already_paid():
    # Monthly practice, then the Practice bundle (250.000 + 550.000), then the tutor bundle.
    chain = bundle(paid=800_000)
    assert quote_upgrade(chain, TUTOR_BUNDLE, NOW).amount_idr == 900_000
    # Monthly practice upgraded to the monthly tutor plan (250.000 + 250.000), then to the tutor bundle.
    assert quote_upgrade(monthly("practice_tutor", 500_000), TUTOR_BUNDLE, NOW).amount_idr == 1_200_000


@pytest.mark.parametrize(
    ("current", "target", "code"),
    [
        (monthly("practice_tutor", 500_000), PRACTICE_MONTH, "upgrade_is_downgrade"),
        (bundle("practice_tutor", 1_700_000), PRACTICE_BUNDLE, "upgrade_is_downgrade"),
        (monthly("practice_tutor", 500_000), PRACTICE_BUNDLE, "upgrade_is_downgrade"),
        (bundle(), TUTOR_MONTH, "upgrade_shorter"),
        (monthly(), PRACTICE_MONTH, "upgrade_same_plan"),
        (bundle(), PRACTICE_BUNDLE, "upgrade_same_plan"),
        (monthly(ends=NOW - timedelta(seconds=1)), TUTOR_MONTH, "upgrade_plan_ended"),
        (monthly(ends=TEST_END + timedelta(days=1)), TUTOR_BUNDLE, "upgrade_shorter"),
        (monthly(paid=1_700_000), TUTOR_BUNDLE, "upgrade_nothing_to_pay"),
    ],
)
def test_changes_that_are_not_upgrades_are_refused(current, target, code):
    with pytest.raises(UpgradeNotAllowed) as caught:
        quote_upgrade(current, target, NOW)
    assert caught.value.code == code


def test_a_plan_that_starts_later_is_upgraded_from_its_start():
    later = NOW + timedelta(days=10)
    quote = quote_upgrade(monthly(starts=later, ends=later + timedelta(days=31)), TUTOR_MONTH, NOW)
    assert quote.starts_at == later


def test_months_left_counts_part_months_as_full():
    assert months_left(NOW, NOW + timedelta(hours=1)) == 1
    assert months_left(NOW, NOW) == 1
    assert months_left(datetime(2027, 1, 31, tzinfo=UTC), datetime(2027, 3, 1, tzinfo=UTC)) == 2


def test_only_the_tutor_plan_includes_the_ai_features():
    for feature in ("tutor", "lesson_chat", "essay_feedback"):
        assert plan_includes("practice_tutor", feature)
        assert not plan_includes("practice", feature)
        assert not plan_includes("free", feature)
    assert not plan_includes("unknown", "tutor")
