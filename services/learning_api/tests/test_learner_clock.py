"""The server-assigned learner day: boundaries, fallbacks and the API contract."""

from datetime import UTC, date, datetime
from pathlib import Path

import pytest
from test_identity import application, request

from learning_api.config import Settings
from learning_api.learner_clock import (
    DEFAULT_LEARNER_TIMEZONE,
    SystemLearnerClock,
    build_clock,
    clock_from_connection,
    valid_timezone,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


class _Result:
    def __init__(self, row):
        self.row = row

    def fetchone(self):
        return self.row


class _Connection:
    """Stands in for a dictionary-row connection; records the bound parameters."""

    def __init__(self, row):
        self.row, self.parameters = row, None

    def execute(self, _query, parameters):
        self.parameters = parameters
        return _Result(self.row)


def test_jakarta_day_starts_at_local_midnight_which_is_17_00_utc():
    before = build_clock(datetime(2026, 12, 2, 16, 59, 59, tzinfo=UTC), "Asia/Jakarta")
    after = build_clock(datetime(2026, 12, 2, 17, 0, 0, tzinfo=UTC), "Asia/Jakarta")

    assert before["local_date"] == date(2026, 12, 2)
    assert after["local_date"] == date(2026, 12, 3)
    assert after["server_time"] == datetime(2026, 12, 2, 17, 0, tzinfo=UTC)
    assert after["timezone"] == "Asia/Jakarta"
    assert after["policy_key"] is None


def test_week_starts_on_the_local_monday():
    # Sunday 6 December 2026 in Jakarta, then Monday 7 December one second later.
    sunday = build_clock(datetime(2026, 12, 6, 16, 59, 59, tzinfo=UTC), "Asia/Jakarta")
    monday = build_clock(datetime(2026, 12, 6, 17, 0, 0, tzinfo=UTC), "Asia/Jakarta")

    assert sunday["week_start"] == date(2026, 11, 30)
    assert monday["week_start"] == date(2026, 12, 7)


def test_a_naive_timestamp_is_refused():
    with pytest.raises(ValueError):
        build_clock(datetime(2026, 12, 2, 17, 0, 0), "Asia/Jakarta")


def test_a_learner_without_an_engagement_account_uses_the_pilot_default():
    now = datetime(2026, 12, 2, 18, 0, tzinfo=UTC)
    connection = _Connection({"now": now, "policy_key": None, "timezone": None})

    clock = clock_from_connection(
        connection, "00000000-0000-4000-8000-000000000001", "Asia/Jakarta"
    )

    assert clock["timezone"] == "Asia/Jakarta"
    assert clock["policy_key"] is None
    assert clock["local_date"] == date(2026, 12, 3)


def test_an_engagement_account_pins_its_policy_timezone():
    now = datetime(2026, 12, 2, 18, 0, tzinfo=UTC)
    connection = _Connection(
        {"now": now, "policy_key": "pilot-policy-v1", "timezone": "Asia/Jayapura"}
    )

    clock = clock_from_connection(
        connection, "00000000-0000-4000-8000-000000000001", "Asia/Jakarta"
    )

    assert clock["timezone"] == "Asia/Jayapura"
    assert clock["policy_key"] == "pilot-policy-v1"


def test_a_corrupt_policy_timezone_falls_back_to_the_default():
    now = datetime(2026, 12, 2, 18, 0, tzinfo=UTC)
    connection = _Connection({"now": now, "policy_key": "broken", "timezone": "Mars/Olympus"})

    clock = clock_from_connection(
        connection, "00000000-0000-4000-8000-000000000001", "Asia/Jakarta"
    )

    assert (clock["timezone"], clock["policy_key"]) == ("Asia/Jakarta", None)


def test_the_local_development_learner_has_no_engagement_account():
    now = datetime(2026, 12, 2, 18, 0, tzinfo=UTC)
    connection = _Connection({"now": now, "policy_key": None, "timezone": None})

    clock_from_connection(connection, "development-learner", "Asia/Jakarta")

    assert connection.parameters == (None,)


def test_timezone_setting_defaults_to_the_proposed_pilot_zone_and_is_validated(monkeypatch):
    assert DEFAULT_LEARNER_TIMEZONE == "Asia/Jakarta"
    monkeypatch.delenv("ASEAN_ACADEMY_LEARNER_TIMEZONE", raising=False)
    assert Settings.from_environment().learner_timezone == "Asia/Jakarta"
    monkeypatch.setenv("ASEAN_ACADEMY_LEARNER_TIMEZONE", "Asia/Makassar")
    assert Settings.from_environment().learner_timezone == "Asia/Makassar"
    monkeypatch.setenv("ASEAN_ACADEMY_LEARNER_TIMEZONE", "Not/AZone")
    with pytest.raises(RuntimeError, match="ASEAN_ACADEMY_LEARNER_TIMEZONE"):
        Settings.from_environment()
    with pytest.raises(ValueError):
        valid_timezone("")


def test_learning_home_carries_the_server_clock_without_postgresql(tmp_path):
    app = application(tmp_path)
    app.state.learner_clock = SystemLearnerClock("Asia/Jakarta")

    response = request(app, "GET", "/api/v1/learning-home", "token-a")

    assert response.status_code == 200, response.text
    clock = response.json()["clock"]
    assert set(clock) == {"server_time", "timezone", "local_date", "week_start", "policy_key"}
    assert clock["timezone"] == "Asia/Jakarta"
    assert clock["policy_key"] is None
    assert date.fromisoformat(clock["week_start"]).weekday() == 0
    assert date.fromisoformat(clock["week_start"]) <= date.fromisoformat(clock["local_date"])
    assert datetime.fromisoformat(clock["server_time"]).utcoffset().total_seconds() == 0
