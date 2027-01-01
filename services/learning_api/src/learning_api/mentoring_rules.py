"""Mentoring rules with no database: packs, free times, what a family or mentor may change, and who sees a child.

Every number here is a default from the mentor app plan (design/mentor-app-2026-12/README.md in the vault). Alvaro
can change any of them; they are kept together so a change is one line.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

# Pack kind -> (sessions, days it lasts). Prices are parked (A106); the team adds packs by hand after payment.
PACKS: dict[str, tuple[int, int]] = {
    "try1": (1, 14),
    "pack4": (4, 30),
    "pack8": (8, 61),
    "pack12": (12, 92),
    "interview": (3, 30),
}
FAMILY_TIME_ZONE = "Asia/Jakarta"
SESSION_MINUTES = 60
BOOK_FROM_HOURS = 24  # The earliest a family can book: 24 hours ahead (M5).
BOOK_UNTIL_DAYS = 21  # The latest: 21 days ahead (M5).
FREE_CHANGE_HOURS = 24  # Move or cancel for free up to 24 hours before the start.
NO_SHOW_WAIT_MINUTES = 10  # The mentor waits 10 minutes before "the child didn't come" (M3).
MENTOR_ABSENT_DAYS = 1  # The family can say the mentor didn't come until the end of the next day.
REPORT_DUE_HOURS = 24  # The parent report is due within 24 hours of the session ending.
SEE_CHILD_DAYS = 30  # A mentor sees a child until 30 days after their last session (M4).
ROOM_OPENS_MINUTES = 10  # "Open the meeting" shows 10 minutes before the start.
USES_A_SESSION = ("booked", "taught", "child_absent")

TRAINING_KEYS = ("sessions", "safety", "reports", "homework")
AGREEMENT_VERSION = "mentor-2026-12-25"
SUBJECTS = ("maths", "english", "gat", "interview")
SCORE_ROWS = ("answering", "examples", "own_form", "clear_speaking", "being_yourself")

Outcome = Literal["taught", "child_absent", "mentor_absent"]


def as_utc(value: datetime) -> datetime:
    return value.astimezone(UTC) if value.tzinfo else value.replace(tzinfo=UTC)


@dataclass(frozen=True)
class PackStatus:
    total: int
    used: int
    left: int
    ended: bool


def pack_status(sessions_total: int, ends_on: date, used: int, today: date) -> PackStatus:
    ended = today >= ends_on
    left = 0 if ended else max(0, sessions_total - used)
    return PackStatus(total=sessions_total, used=used, left=left, ended=ended)


def pack_end(kind: str, starts_on: date) -> date:
    return starts_on + timedelta(days=PACKS[kind][1])


def week_key(moment: datetime, zone: ZoneInfo) -> tuple[int, int]:
    local = as_utc(moment).astimezone(zone)
    year, week, _ = local.isocalendar()
    return year, week


def free_starts(
    *,
    slots: Iterable[tuple[int, time]],
    away: Iterable[date],
    time_zone: str,
    taken: Sequence[datetime],
    now: datetime,
    max_per_week: int,
    student_taken: Sequence[datetime] = (),
) -> list[datetime]:
    """Start times a family can book, in UTC, from 24 hours to 21 days ahead.

    Slots are (weekday, local start) in the mentor's own time zone, Monday = 0. A slot is free when the mentor is not
    away that day, nobody has it, the child has nothing else then, and the mentor's week is not full.
    """
    zone = ZoneInfo(time_zone)
    now = as_utc(now)
    first, last = now + timedelta(hours=BOOK_FROM_HOURS), now + timedelta(days=BOOK_UNTIL_DAYS)
    away_days = set(away)
    taken_set = {as_utc(t) for t in taken}
    child_set = {as_utc(t) for t in student_taken}
    per_week = Counter(week_key(t, zone) for t in taken_set)
    by_day: dict[int, list[time]] = {}
    for weekday, start in slots:
        by_day.setdefault(weekday, []).append(start)
    result: list[datetime] = []
    day = first.astimezone(zone).date()
    while day <= last.astimezone(zone).date():
        if day not in away_days:
            for start in sorted(by_day.get(day.weekday(), ())):
                moment = datetime.combine(day, start, zone).astimezone(UTC)
                if not first <= moment <= last or moment in taken_set or moment in child_set:
                    continue
                if per_week[week_key(moment, zone)] >= max_per_week:
                    continue
                result.append(moment)
        day += timedelta(days=1)
    return result


ChangeCheck = Literal["ok", "late", "started", "not_booked"]


def family_can_change(status: str, starts_at: datetime, now: datetime) -> ChangeCheck:
    """Move or cancel from the family side: free until 24 hours before. Later, they ask in their WhatsApp group."""
    if status != "booked":
        return "not_booked"
    left = as_utc(starts_at) - as_utc(now)
    if left <= timedelta(0):
        return "started"
    if left < timedelta(hours=FREE_CHANGE_HOURS):
        return "late"
    return "ok"


def family_can_say_mentor_absent(status: str, starts_at: datetime, now: datetime, time_zone: str) -> bool:
    """From 10 minutes after the start until the end of the next day (family time)."""
    if status != "booked":
        return False
    start, now = as_utc(starts_at), as_utc(now)
    if now < start + timedelta(minutes=NO_SHOW_WAIT_MINUTES):
        return False
    zone = ZoneInfo(time_zone)
    last_day = start.astimezone(zone).date() + timedelta(days=MENTOR_ABSENT_DAYS)
    return now.astimezone(zone).date() <= last_day


def mentor_outcome_allowed(status: str, outcome: Outcome, starts_at: datetime, now: datetime) -> bool:
    """The mentor says how it went. "The child didn't come" needs the 10 minute wait; the others need the start."""
    if status != "booked":
        return False
    start, now = as_utc(starts_at), as_utc(now)
    if outcome == "child_absent":
        return now >= start + timedelta(minutes=NO_SHOW_WAIT_MINUTES)
    return now >= start


def room_open(starts_at: datetime, minutes: int, now: datetime) -> bool:
    start, now = as_utc(starts_at), as_utc(now)
    return start - timedelta(minutes=ROOM_OPENS_MINUTES) <= now <= start + timedelta(minutes=minutes)


def report_due_at(starts_at: datetime, minutes: int) -> datetime:
    return as_utc(starts_at) + timedelta(minutes=minutes, hours=REPORT_DUE_HOURS)


def can_see_child(session_rows: Iterable[tuple[str, datetime]], now: datetime) -> bool:
    """A mentor sees a child while a session with them is coming up, and until 30 days after the last one."""
    now = as_utc(now)
    for status, starts_at in session_rows:
        if status == "booked":
            return True
        if status in ("taught", "child_absent") and as_utc(starts_at) + timedelta(days=SEE_CHILD_DAYS) >= now:
            return True
    return False


def first_name(display_name: str | None) -> str:
    """Mentors see a child's first name only."""
    parts = (display_name or "").split()
    return parts[0] if parts else "Student"


def rating_due(nth_with_mentor: int) -> bool:
    """Ask after the first session with a new mentor, then about every 4th (A107). Never forced: it can be skipped."""
    return nth_with_mentor == 1 or (nth_with_mentor > 0 and nth_with_mentor % 4 == 0)


def onboarding_steps(
    *, has_details: bool, profile_status: str | None, training: dict, agreement_version: str | None, has_slots: bool
) -> dict[str, bool]:
    return {
        "details": has_details,
        "profile": profile_status in ("pending", "approved"),
        "training": all(key in training for key in TRAINING_KEYS),
        "agreement": agreement_version == AGREEMENT_VERSION,
        "times": has_slots,
    }


def month_start(moment: datetime, time_zone: str) -> date:
    local = as_utc(moment).astimezone(ZoneInfo(time_zone))
    return date(local.year, local.month, 1)
