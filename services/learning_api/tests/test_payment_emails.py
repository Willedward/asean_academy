"""Parent payment emails: templates, the SMTP sender and the email settings. No network calls."""

from __future__ import annotations

import smtplib
from datetime import UTC, datetime

import pytest

from learning_api.config import Settings
from learning_api.email_sender import EmailError, OutgoingEmail, SmtpEmailSender, email_sender_for
from learning_api.manual_payments import ParentDetails, status_token
from learning_api.payment_emails import (
    approved_email,
    last_access_day,
    rejected_email,
    send_payment_email,
    signup_link,
    status_link,
)

WEB = "https://app.example.test"


def test_approved_email_has_plan_end_date_and_sign_in_steps():
    subject, body = approved_email(
        reference="NSP-ABC234",
        plan_label="Monthly",
        # Access ends at midnight Jakarta time, so the last day is the 14th.
        access_ends_at=datetime(2027, 1, 14, 17, 0, tzinfo=UTC),
        timezone="Asia/Jakarta",
        child_email="kid@example.test",
        signup_url=signup_link(WEB, "code/with+chars"),
        web_url=WEB,
    )
    assert subject == "Payment approved: NSP-ABC234"
    assert "Plan: Monthly" in body
    assert "Access until: 14 January 2027" in body
    assert f"{WEB}/onboarding?code=code%2Fwith%2Bchars" in body
    assert "sign in with kid@example.test" in body
    assert body.isascii()


def test_approved_email_without_an_invitation_points_to_the_app():
    _, body = approved_email(
        reference="NSP-ABC234", plan_label="Until the test", access_ends_at=None, timezone="Asia/Jakarta",
        child_email="kid@example.test", signup_url=None, web_url=WEB,
    )
    assert "Access until" not in body and "onboarding" not in body
    assert f"Open NextScholar at {WEB}." in body


def test_rejected_email_has_reason_and_status_link():
    subject, body = rejected_email(
        reference="NSP-ABC234", reason="The amount is wrong", status_url=status_link(WEB, "tok-en_1")
    )
    assert subject == "Payment not approved yet: NSP-ABC234"
    assert "Reason: The amount is wrong" in body
    assert f"{WEB}/pay/status#t=tok-en_1" in body
    _, without = rejected_email(reference="NSP-ABC234", reason="Unreadable", status_url=None)
    assert "status link you saved" in without


def test_last_access_day_uses_the_learner_timezone():
    assert last_access_day(datetime(2027, 3, 1, 17, 0, tzinfo=UTC), "Asia/Jakarta") == "1 March 2027"
    assert last_access_day(datetime(2027, 3, 2, 3, 0, tzinfo=UTC), "Asia/Jakarta") == "2 March 2027"


def test_status_token_is_stable_per_payment_and_secret():
    first = status_token("s" * 40, "00000000-0000-4000-8000-000000000001")
    assert first == status_token("s" * 40, "00000000-0000-4000-8000-000000000001")
    assert first != status_token("t" * 40, "00000000-0000-4000-8000-000000000001")
    assert len(first) >= 40


def test_parent_email_is_optional_and_normalised():
    base = {
        "plan_id": "00000000-0000-4000-8000-000000000001",
        "child_email": "kid@example.test",
        "child_email_confirm": "kid@example.test",
        "parent_name": "Ibu Rahma",
        "parent_whatsapp": "+6281234567890",
        "parent_agreement": {"birth_month": "2012-05", "agreed_on": "2026-12-01"},
    }
    assert ParentDetails.model_validate(base).parent_email is None
    assert ParentDetails.model_validate({**base, "parent_email": "  "}).parent_email is None
    assert ParentDetails.model_validate({**base, "parent_email": " Ibu@Example.TEST "}).parent_email == "ibu@example.test"
    with pytest.raises(ValueError):
        ParentDetails.model_validate({**base, "parent_email": "not-an-email"})


class FakeSmtp:
    instances: list[FakeSmtp] = []

    def __init__(self, host, port, timeout):
        self.host, self.port, self.timeout = host, port, timeout
        self.calls, self.sent = [], []
        FakeSmtp.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.calls.append("quit")

    def ehlo(self):
        self.calls.append("ehlo")

    def starttls(self, context):
        self.calls.append("starttls")

    def login(self, username, password):
        self.calls.append(("login", username, password))

    def send_message(self, message):
        self.sent.append(message)


def sender(**overrides):
    options = {
        "host": "smtp.gmail.com", "port": 587, "sender": "NextScholar <nextscholar.id@example.test>",
        "username": "nextscholar.id@example.test", "password": "app-password", "reply_to": "help@example.test",
        "smtp_factory": FakeSmtp,
    }
    options.update(overrides)
    return SmtpEmailSender(**options)


def test_smtp_sender_uses_starttls_then_login_and_sends_plain_text():
    FakeSmtp.instances.clear()
    sender().send(OutgoingEmail("parent@example.test", "Payment approved: NSP-ABC234", "Hello\n"))
    client = FakeSmtp.instances[-1]
    assert (client.host, client.port) == ("smtp.gmail.com", 587)
    assert client.calls[:4] == ["ehlo", "starttls", "ehlo", ("login", "nextscholar.id@example.test", "app-password")]
    message = client.sent[0]
    assert message["To"] == "parent@example.test"
    assert message["From"] == "NextScholar <nextscholar.id@example.test>"
    assert message["Reply-To"] == "help@example.test"
    assert message.get_content_type() == "text/plain"
    assert message.get_content() == "Hello\n"


def test_smtp_failures_become_safe_email_errors():
    class Refusing(FakeSmtp):
        def login(self, username, password):
            raise smtplib.SMTPAuthenticationError(535, b"secret detail")

    with pytest.raises(EmailError) as error:
        sender(smtp_factory=Refusing).send(OutgoingEmail("parent@example.test", "Subject", "Body"))
    assert str(error.value) == "smtp_authentication_failed"

    def unreachable(*args, **kwargs):
        raise OSError("connection refused to smtp.example")

    with pytest.raises(EmailError) as error:
        sender(smtp_factory=unreachable).send(OutgoingEmail("parent@example.test", "Subject", "Body"))
    assert "smtp.example" not in str(error.value)
    with pytest.raises(EmailError):
        sender().send(OutgoingEmail("parent@example.test", "Injected\nBcc: x@example.test", "Body"))


def test_email_is_off_by_default_and_needs_host_and_sender(monkeypatch):
    for name in ("ASEAN_ACADEMY_EMAIL_ENABLED", "SMTP_HOST", "ASEAN_ACADEMY_EMAIL_FROM", "SMTP_USERNAME",
                 "SMTP_PASSWORD"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings.from_environment()
    assert settings.email_enabled is False and email_sender_for(settings) is None
    monkeypatch.setenv("ASEAN_ACADEMY_EMAIL_ENABLED", "true")
    with pytest.raises(RuntimeError, match="SMTP_HOST"):
        Settings.from_environment()
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("ASEAN_ACADEMY_EMAIL_FROM", "NextScholar <nextscholar.id@example.test>")
    monkeypatch.setenv("SMTP_USERNAME", "nextscholar.id@example.test")
    with pytest.raises(RuntimeError, match="together"):
        Settings.from_environment()
    monkeypatch.setenv("SMTP_PASSWORD", "abcd efgh ijkl mnop")
    settings = Settings.from_environment()
    assert settings.smtp_port == 587 and settings.smtp_password == "abcdefghijklmnop"
    assert email_sender_for(settings).host == "smtp.gmail.com"


def test_send_payment_email_records_failure_and_never_raises():
    class Repository:
        recorded = []

        def email_for(self, payment_id, kind, web_url):
            return OutgoingEmail("parent@example.test", "Subject", "Body")

        def record_email(self, payment_id, kind, outcome):
            self.recorded.append(outcome)

    class Failing:
        def send(self, email):
            raise EmailError("smtp_SMTPServerDisconnected")

    repository = Repository()
    assert send_payment_email(repository, Failing(), "id", "approved", WEB) == "failed"
    assert repository.recorded == ["failed"]

    class Broken(Repository):
        def email_for(self, payment_id, kind, web_url):
            raise RuntimeError("database down")

    assert send_payment_email(Broken(), Failing(), "id", "approved", WEB) is None
