import logging
from datetime import date

import pytest

from learning_api.ai_spend_alerts import AiSpendAlerts, SpendAlert, build_email, reached
from learning_api.ai_usage import academy_cap
from learning_api.config import Settings
from learning_api.email_sender import EmailError

DECEMBER = date(2026, 12, 1)
CAP = 600_000_000


class FakeConnection:
    """Only what ``record`` uses: an insert into ai_spend_alerts with ``on conflict do nothing``."""

    def __init__(self):
        self.rows: dict[tuple, tuple] = {}

    def execute(self, sql, params):
        assert "insert into ai_spend_alerts" in sql and "on conflict do nothing" in sql
        feature, month, percent, *_ = params
        key = (feature, month, percent)
        inserted = key not in self.rows
        self.rows.setdefault(key, params)
        return type("Result", (), {"fetchone": lambda self: {"feature": feature} if inserted else None})()


class Outbox:
    def __init__(self, error: Exception | None = None):
        self.sent, self.error = [], error

    def send(self, email):
        if self.error:
            raise self.error
        self.sent.append(email)


def alerts(sender=None, recipients=("founder@example.test",), percent=80):
    # Run the "background" send inline so the test can see it.
    return AiSpendAlerts(percent=percent, recipients=recipients, sender=sender, run=lambda task: task())


def test_threshold_is_inclusive_and_uses_integer_maths():
    assert not reached(479_999_999, CAP, 80)
    assert reached(480_000_000, CAP, 80)
    assert reached(700_000_000, CAP, 80)
    # 80% of S$0.000003 is a fraction of a micro; no rounding down to zero.
    assert not reached(2, 3, 80) and reached(3, 3, 80)


def test_alert_is_recorded_and_sent_only_on_the_first_crossing_of_a_month():
    outbox, connection = Outbox(), FakeConnection()
    spend = alerts(outbox)

    assert spend.record(connection, "tutor", DECEMBER, 479_000_000, CAP) is None
    assert connection.rows == {}

    first = spend.record(connection, "tutor", DECEMBER, 481_000_000, CAP)
    assert first == SpendAlert("tutor", DECEMBER, 80, 481_000_000, CAP)
    spend.send_later(first)
    assert [email.to for email in outbox.sent] == ["founder@example.test"]

    assert spend.record(connection, "tutor", DECEMBER, 590_000_000, CAP) is None
    # The other feature and the next month each get their own warning.
    assert spend.record(connection, "essay_feedback", DECEMBER, 450_000_000, 500_000_000)
    assert spend.record(connection, "tutor", date(2027, 1, 1), 500_000_000, CAP)
    assert len(connection.rows) == 3


def test_nothing_is_sent_without_email_or_addresses_but_the_row_is_kept():
    connection = FakeConnection()
    for spend in (alerts(sender=None), alerts(Outbox(), recipients=())):
        alert = spend.record(connection, "tutor", DECEMBER, CAP, CAP)
        spend.send_later(alert)
    assert len(connection.rows) == 1


def test_email_names_the_feature_amounts_and_setting_without_student_data():
    email = build_email(SpendAlert("tutor", DECEMBER, 80, 492_000_000, CAP), "founder@example.test")
    assert email.subject == "NextScholar: AI tutor spending at 80% of the monthly cap"
    assert "S$492.00 (82%)" in email.body and "Monthly cap: S$600.00" in email.body
    assert "pauses for all students until next month" in email.body
    assert "ASEAN_ACADEMY_TUTOR_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD on Render" in email.body
    essay = build_email(SpendAlert("essay_feedback", DECEMBER, 80, 400_000_000, 500_000_000), "a@b.test")
    assert "ASEAN_ACADEMY_ENGLISH_ESSAY_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD" in essay.body


@pytest.mark.parametrize("error", [EmailError("smtp_authentication_failed"), ValueError("boom")])
def test_send_failures_are_logged_by_kind_and_never_raised(error, caplog):
    spend = alerts(Outbox(error), recipients=("founder@example.test", "other@example.test"))
    with caplog.at_level(logging.WARNING, logger="learning_api.ai_spend_alerts"):
        spend.send_later(SpendAlert("tutor", DECEMBER, 80, CAP, CAP))
    assert len(caplog.records) == 2
    assert "example.test" not in caplog.text


def test_a_failure_to_start_the_background_send_is_swallowed():
    def broken(task):
        raise RuntimeError("no threads")

    spend = AiSpendAlerts(percent=80, recipients=("a@b.test",), sender=Outbox(), run=broken)
    spend.send_later(SpendAlert("tutor", DECEMBER, 80, CAP, CAP))


def test_admin_cap_status():
    assert academy_cap("tutor", DECEMBER, 100_000_000, CAP, 80).status == "ok"
    warning = academy_cap("tutor", DECEMBER, 492_000_000, CAP, 80)
    assert (warning.status, warning.percent_used) == ("warning", 82)
    assert academy_cap("tutor", DECEMBER, CAP, CAP, 80).status == "capped"


def test_alert_settings_default_and_validation(monkeypatch):
    monkeypatch.delenv("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS", raising=False)
    monkeypatch.delenv("ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT", raising=False)
    settings = Settings.from_environment()
    assert settings.ai_spend_alert_emails == () and settings.ai_spend_alert_percent == 80

    monkeypatch.setenv("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS", " a@example.test, ,b@example.test ")
    monkeypatch.setenv("ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT", "90")
    settings = Settings.from_environment()
    assert settings.ai_spend_alert_emails == ("a@example.test", "b@example.test")
    assert settings.ai_spend_alert_percent == 90

    monkeypatch.setenv("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS", "a@example.test,not-an-address")
    with pytest.raises(RuntimeError, match="ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS"):
        Settings.from_environment()
    monkeypatch.setenv("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS", "")
    for value in ("0", "100", "eighty"):
        monkeypatch.setenv("ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT", value)
        with pytest.raises(RuntimeError, match="ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT"):
            Settings.from_environment()
