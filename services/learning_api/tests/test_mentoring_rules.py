"""Mentoring rules with no database: free times across time zones, family changes, who sees a child."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta

from learning_api import mentoring_rules as rules

NOW = datetime(2027, 1, 4, 2, 0, tzinfo=UTC)  # Monday 10:00 in Singapore, 09:00 in Jakarta.


def test_free_times_start_a_day_ahead_and_stop_at_three_weeks():
    free = rules.free_starts(slots=[(d, time(17)) for d in range(7)], away=[], time_zone="Asia/Singapore",
                             taken=[], now=NOW, max_per_week=30)
    assert free[0] == datetime(2027, 1, 5, 9, 0, tzinfo=UTC)  # Tue 17:00 SGT; Mon 17:00 is under 24 hours away.
    assert free[-1] <= NOW + timedelta(days=21)
    assert len(free) == 20


def test_away_days_taken_times_and_the_weekly_limit():
    taken = [datetime(2027, 1, 5, 9, 0, tzinfo=UTC)]
    free = rules.free_starts(slots=[(d, time(17)) for d in range(7)], away=[date(2027, 1, 6)],
                             time_zone="Asia/Singapore", taken=taken, now=NOW, max_per_week=1)
    first_week = [t for t in free if t < datetime(2027, 1, 11, tzinfo=UTC)]
    assert datetime(2027, 1, 5, 9, 0, tzinfo=UTC) not in free  # Taken.
    assert datetime(2027, 1, 6, 9, 0, tzinfo=UTC) not in free  # Away.
    assert first_week == []  # The week already has one booking and the limit is one.
    assert datetime(2027, 1, 11, 9, 0, tzinfo=UTC) in free  # The next week is open again.
    child_busy = rules.free_starts(slots=[(1, time(17))], away=[], time_zone="Asia/Singapore", taken=[], now=NOW,
                                   max_per_week=6, student_taken=[datetime(2027, 1, 5, 9, 0, tzinfo=UTC)])
    assert datetime(2027, 1, 5, 9, 0, tzinfo=UTC) not in child_busy


def test_family_changes_need_a_day():
    start = NOW + timedelta(hours=30)
    assert rules.family_can_change("booked", start, NOW) == "ok"
    assert rules.family_can_change("booked", start, start - timedelta(hours=5)) == "late"
    assert rules.family_can_change("booked", start, start + timedelta(minutes=1)) == "started"
    assert rules.family_can_change("taught", start, NOW) == "not_booked"


def test_mentor_absent_window_and_mentor_outcomes():
    start = datetime(2027, 1, 5, 9, 0, tzinfo=UTC)  # 16:00 Jakarta.
    assert not rules.family_can_say_mentor_absent("booked", start, start + timedelta(minutes=5), "Asia/Jakarta")
    assert rules.family_can_say_mentor_absent("booked", start, start + timedelta(minutes=11), "Asia/Jakarta")
    assert rules.family_can_say_mentor_absent("booked", start, datetime(2027, 1, 6, 16, 59, tzinfo=UTC),
                                              "Asia/Jakarta")  # 23:59 the next day in Jakarta.
    assert not rules.family_can_say_mentor_absent("booked", start, datetime(2027, 1, 6, 17, 1, tzinfo=UTC),
                                                  "Asia/Jakarta")
    assert not rules.mentor_outcome_allowed("booked", "taught", start, start - timedelta(minutes=1))
    assert rules.mentor_outcome_allowed("booked", "taught", start, start)
    assert not rules.mentor_outcome_allowed("booked", "child_absent", start, start + timedelta(minutes=9))
    assert rules.mentor_outcome_allowed("booked", "child_absent", start, start + timedelta(minutes=10))


def test_a_mentor_sees_a_child_while_teaching_and_30_days_after():
    last = NOW - timedelta(days=29)
    assert rules.can_see_child([("taught", last)], NOW)
    assert not rules.can_see_child([("taught", NOW - timedelta(days=31))], NOW)
    assert rules.can_see_child([("taught", NOW - timedelta(days=90)), ("booked", NOW + timedelta(days=3))], NOW)
    assert not rules.can_see_child([("cancelled", NOW + timedelta(days=3))], NOW)
    assert not rules.can_see_child([], NOW)


def test_packs_ratings_and_names():
    assert rules.pack_status(4, date(2027, 2, 1), 3, date(2027, 1, 10)).left == 1
    ended = rules.pack_status(4, date(2027, 2, 1), 1, date(2027, 2, 1))
    assert ended.ended and ended.left == 0
    assert rules.pack_end("pack8", date(2027, 1, 1)) == date(2027, 3, 3)
    assert [n for n in range(1, 10) if rules.rating_due(n)] == [1, 4, 8]
    assert rules.first_name("Dimas Pratama") == "Dimas" and rules.first_name(None) == "Student"
    assert rules.room_open(NOW, 60, NOW - timedelta(minutes=10)) and not rules.room_open(NOW, 60, NOW - timedelta(
        minutes=11))
