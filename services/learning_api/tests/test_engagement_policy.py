from datetime import UTC, date, datetime, timedelta

import pytest
from pydantic import ValidationError

from learning_api.engagement_policy import (
    EngagementPolicy,
    activity_day,
    aware_utc,
    streak_summary,
    week_bounds,
    week_start,
)


def policy_source():
    return {
        "policy_key": "synthetic-engagement-v1",
        "timezone": "Asia/Jakarta",
        "daily_xp_cap": 25,
        "time_assignment": "server_receipt",
        "week_boundary": "monday_0000",
        "rules": [
            {
                "subject": "maths",
                "action": "practice_completed",
                "points": 10,
                "qualifies_streak": True,
            }
        ],
    }


@pytest.mark.parametrize(
    "change",
    [
        {"timezone": "not/a/timezone"},
        {"daily_xp_cap": 0},
        {"daily_xp_cap": True},
        {"time_assignment": "client_timestamp"},
        {"week_boundary": "sunday"},
        {"rules": []},
    ],
)
def test_policy_requires_explicit_valid_calendar_and_limits(change):
    with pytest.raises(ValidationError):
        EngagementPolicy.model_validate({**policy_source(), **change})


def test_policy_rejects_duplicate_or_protected_assessment_rewards():
    source = policy_source()
    source["rules"] *= 2
    with pytest.raises(ValidationError):
        EngagementPolicy.model_validate(source)
    source = policy_source()
    source["rules"][0]["action"] = "baseline_submitted"
    with pytest.raises(ValidationError):
        EngagementPolicy.model_validate(source)


def test_jakarta_midnight_and_monday_cutoff_use_utc_boundaries():
    before = datetime(2026, 11, 22, 16, 59, 59, tzinfo=UTC)
    after = before + timedelta(seconds=1)
    assert activity_day(before, "Asia/Jakarta") == date(2026, 11, 22)
    assert activity_day(after, "Asia/Jakarta") == date(2026, 11, 23)
    assert week_start(activity_day(before, "Asia/Jakarta")) == date(2026, 11, 16)
    assert week_bounds(date(2026, 11, 23), "Asia/Jakarta")[0] == after


def test_dst_week_has_local_midnights_instead_of_fixed_168_hours():
    begin, end = week_bounds(date(2026, 3, 2), "America/New_York")
    assert end - begin == timedelta(hours=167)
    begin, end = week_bounds(date(2026, 10, 26), "America/New_York")
    assert end - begin == timedelta(hours=169)
    with pytest.raises(ValueError):
        week_bounds(date(2026, 11, 17), "Asia/Jakarta")
    with pytest.raises(ValueError):
        aware_utc(datetime(2026, 11, 17))


def test_streak_counts_days_not_events_and_preserves_yesterdays_run_until_midnight():
    today = date(2026, 11, 17)
    days = {today - timedelta(days=n) for n in (1, 2, 3, 5)}
    result = streak_summary(days, today)
    assert result["current_days"] == 3 and result["longest_days"] == 3
    assert result["active_today"] is False
    assert streak_summary(days | {today}, today)["current_days"] == 4
    assert streak_summary(days, today + timedelta(days=1))["current_days"] == 0
    assert streak_summary(set(), today)["last_activity_day"] is None
