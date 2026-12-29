"""Payment emails after approval and rejection: sent after commit, never breaking the decision."""

from __future__ import annotations

from uuid import uuid4

import psycopg
import pytest
from test_admin import request
from test_manual_payments_postgres import (  # noqa: F401 - fixture
    form,
    payment_id,
    status,
    submit,
    world,
)

from learning_api import manual_payments
from learning_api.email_sender import EmailError

pytestmark = pytest.mark.postgres
WEB = "https://app.example.test"


class Outbox:
    def __init__(self, fail: bool = False):
        self.sent, self.fail = [], fail

    def send(self, email):
        if self.fail:
            raise EmailError("smtp_SMTPServerDisconnected")
        self.sent.append(email)


@pytest.fixture
def email_app(world, monkeypatch):  # noqa: F811
    def make(outbox, *, enabled=True):
        monkeypatch.setattr(manual_payments, "email_sender_for", lambda settings: outbox if settings.email_enabled else None)
        app = world["app_with"](email_enabled=enabled, smtp_host="smtp.example.test",
                                email_from="NextScholar <nextscholar@example.test>", public_web_url=WEB)
        world["as_user"](app, "staff")
        return app
    return make


def email_columns(url, pid):
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select status, email_status, email_kind from payment_requests where id = %s", (pid,)
        ).fetchone()


def test_approval_emails_the_parent_with_plan_end_date_and_signup_link(world, email_app):  # noqa: F811
    outbox = Outbox()
    app, url = email_app(outbox), world["url"]
    kid = f"kid.{uuid4().hex[:8]}@example.test"
    token = submit(app, form(world["monthly"], kid, parent_email="Parent@Example.test"))
    pid = payment_id(url, token)

    approved = request(app, "POST", f"/api/v1/admin/payments/{pid}/approve")
    assert approved.status_code == 200
    assert approved.json()["parent_email"] == "parent@example.test"
    [email] = outbox.sent
    assert email.to == "parent@example.test"
    assert "Plan: Monthly" in email.body and "Access until:" in email.body
    code = status(app, token).json()["onboarding_code"]
    assert f"{WEB}/onboarding?code={code}" in email.body
    assert email_columns(url, pid) == ("approved", "sent", "approved")
    listed = request(app, "GET", "/api/v1/admin/payments").json()["payments"]
    assert next(p for p in listed if p["payment_id"] == pid)["email_status"] == "sent"


def test_rejection_emails_the_reason_and_a_working_status_link(world, email_app):  # noqa: F811
    outbox = Outbox()
    app, url = email_app(outbox), world["url"]
    token = submit(app, form(world["monthly"], f"kid.{uuid4().hex[:8]}@example.test", parent_email="p@example.test"))
    pid = payment_id(url, token)

    rejected = request(app, "POST", f"/api/v1/admin/payments/{pid}/reject", json={"reason": "The amount is wrong"})
    assert rejected.status_code == 200
    [email] = outbox.sent
    assert "Reason: The amount is wrong" in email.body
    link = f"{WEB}/pay/status#t={token}"
    assert link in email.body
    assert email_columns(url, pid) == ("rejected", "sent", "rejected")


def test_smtp_failure_does_not_break_approval(world, email_app):  # noqa: F811
    app, url = email_app(Outbox(fail=True)), world["url"]
    token = submit(app, form(world["monthly"], f"kid.{uuid4().hex[:8]}@example.test", parent_email="p@example.test"))
    pid = payment_id(url, token)

    response = request(app, "POST", f"/api/v1/admin/payments/{pid}/approve")
    assert response.status_code == 200
    assert status(app, token).json()["status"] == "approved"
    assert email_columns(url, pid) == ("approved", "failed", "approved")


def test_no_email_when_disabled_or_without_a_parent_email(world, email_app):  # noqa: F811
    outbox = Outbox()
    disabled = email_app(outbox, enabled=False)
    url = world["url"]
    token = submit(disabled, form(world["monthly"], f"kid.{uuid4().hex[:8]}@example.test", parent_email="p@example.test"))
    pid = payment_id(url, token)
    assert request(disabled, "POST", f"/api/v1/admin/payments/{pid}/approve").status_code == 200
    assert email_columns(url, pid) == ("approved", None, None)

    enabled = email_app(outbox)
    token = submit(enabled, form(world["monthly"], f"kid.{uuid4().hex[:8]}@example.test"))
    pid = payment_id(url, token)
    assert request(enabled, "POST", f"/api/v1/admin/payments/{pid}/approve").status_code == 200
    assert email_columns(url, pid) == ("approved", None, None)
    assert outbox.sent == []
