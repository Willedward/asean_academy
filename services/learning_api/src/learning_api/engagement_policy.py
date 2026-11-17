"""Explicit, versioned XP policy and deterministic local calendar calculations."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import Field, StringConstraints, field_validator, model_validator

from .contracts import ApiModel

PolicyKey = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)]
Action = Literal["lesson_completed", "practice_completed", "checkpoint_passed"]
Subject = Literal["maths", "english", "gat"]


class XpRule(ApiModel):
    subject: Subject
    action: Action
    points: int = Field(strict=True, ge=1, le=1000)
    qualifies_streak: bool


class EngagementPolicy(ApiModel):
    schema_version: Literal["1.0.0"] = "1.0.0"
    policy_key: PolicyKey
    timezone: str
    daily_xp_cap: int = Field(strict=True, ge=1, le=100000)
    time_assignment: Literal["server_receipt"]
    week_boundary: Literal["monday_0000"]
    rules: list[XpRule] = Field(min_length=1, max_length=9)

    @field_validator("timezone")
    @classmethod
    def valid_timezone(cls, value):
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("Use a valid IANA timezone") from exc
        return value

    @model_validator(mode="after")
    def unique_rules(self):
        keys = {(rule.subject, rule.action) for rule in self.rules}
        if len(keys) != len(self.rules):
            raise ValueError("One XP rule per subject/action is required")
        return self


def aware_utc(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("An aware server timestamp is required")
    return value.astimezone(UTC)


def activity_day(now: datetime, timezone: str) -> date:
    return aware_utc(now).astimezone(ZoneInfo(timezone)).date()


def week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def week_bounds(start: date, timezone: str) -> tuple[datetime, datetime]:
    if start.weekday() != 0:
        raise ValueError("League weeks start on Monday")
    zone = ZoneInfo(timezone)
    # Construct both local midnights: a DST week need not contain exactly 168 hours.
    return (
        datetime.combine(start, time.min, zone).astimezone(UTC),
        datetime.combine(start + timedelta(days=7), time.min, zone).astimezone(UTC),
    )


def streak_summary(days: set[date], today: date) -> dict:
    days = {day for day in days if day <= today}
    longest = run = 0
    previous = None
    for day in sorted(days):
        run = run + 1 if previous is not None and day == previous + timedelta(days=1) else 1
        longest = max(longest, run)
        previous = day
    cursor = today if today in days else today - timedelta(days=1)
    current = 0
    while cursor in days:
        current += 1
        cursor -= timedelta(days=1)
    return {
        "current_days": current,
        "longest_days": longest,
        "active_today": today in days,
        "last_activity_day": max(days).isoformat() if days else None,
    }
