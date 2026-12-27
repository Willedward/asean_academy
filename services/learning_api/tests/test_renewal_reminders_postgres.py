"""Plans ending soon: the admin list (works with email off) and the parent reminder emails (off by default)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from test_admin import request
from test_manual_payments_postgres import (  # noqa: F401 - fixture
    form,
    payment_id,
    submit,
    world,
)

from learning_api import renewal_reminders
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


def approved(world, plan, *, parent_email="parent@example.test", ends_in=timedelta(days=3)):  # noqa: F811
    app, url = world["app"], world["url"]
    kid = f"kid.{uuid4().hex[:8]}@example.test"
    pid = payment_id(url, submit(app, form(plan, kid, parent_email=parent_email)))
    assert request(app, "POST", f"/api/v1/admin/payments/{pid}/approve").status_code == 200
    with psycopg.connect(url) as connection:
        connection.execute(
            "update payment_access_grants set starts_at = now() - interval '25 days', ends_at = %s "
            "where payment_request_id = %s", (datetime.now(UTC) + ends_in, pid))
    return pid, kid


def listed(app, days=14):
    response = request(app, "GET", f"/api/v1/admin/plans-ending?days={days}")
    assert response.status_code == 200, response.text
    return {family["payment_id"]: family for family in response.json()["families"]}


@pytest.fixture
def mail(world, monkeypatch):  # noqa: F811
    def make(outbox, *, on=True):
        monkeypatch.setattr(renewal_reminders, "email_sender_for", lambda settings: outbox)
        app = world["app_with"](email_enabled=on, renewal_emails_enabled=on, smtp_host="smtp.example.test",
                                email_from="NextScholar <nextscholar@example.test>", public_web_url=WEB)
        world["as_user"](app, "staff")
        return app
    return make


def test_list_works_with_email_off_and_shows_only_families_without_later_access(world):  # noqa: F811
    app, url = world["app"], world["url"]
    due, _ = approved(world, world["monthly"])
    no_email, _ = approved(world, world["monthly"], parent_email=None)
    until, _ = approved(world, world["until"])
    later, _ = approved(world, world["monthly"], ends_in=timedelta(days=30))
    ended, _ = approved(world, world["monthly"], ends_in=timedelta(days=-2))
    renewed, renewed_kid = approved(world, world["monthly"])
    # The renewed child paid again: their next month starts when this one ends.
    next_month = payment_id(url, submit(app, form(world["monthly"], renewed_kid)))
    assert request(app, "POST", f"/api/v1/admin/payments/{next_month}/approve").status_code == 200

    families = listed(app)
    assert set(families) == {due, no_email, until, ended}
    family = families[due]
    assert family["days_left"] in (2, 3) and family["parent_email"] == "parent@example.test"
    assert family["can_email"] is False and family["email_blocked_reason"] == "Reminder emails are switched off."
    assert family["whatsapp_message"].startswith("Halo Ibu Rahma, ini NextScholar.")
    assert families[no_email]["email_blocked_reason"].startswith("No parent email")
    assert families[until]["email_blocked_reason"].startswith("Until-the-test plans")
    assert families[ended]["days_left"] < 0 and families[ended]["email_blocked_reason"].startswith("Access has ended")
    assert later in listed(app, days=31)

    off = request(app, "POST", "/api/v1/admin/plans-ending/remind")
    assert off.status_code == 409 and off.json()["error"]["code"] == "renewal_emails_off"


def test_remind_all_emails_each_due_parent_once(world, mail):  # noqa: F811
    outbox = Outbox()
    app = mail(outbox)
    due, kid = approved(world, world["monthly"])
    not_yet, _ = approved(world, world["monthly"], ends_in=timedelta(days=12))
    approved(world, world["until"])

    result = request(app, "POST", "/api/v1/admin/plans-ending/remind")
    assert result.status_code == 200, result.text
    assert result.json()["sent"] == 1
    [email] = outbox.sent
    assert email.to == "parent@example.test" and kid in email.body and email.html
    assert f"{WEB}/pay" in email.body
    families = {f["payment_id"]: f for f in result.json()["families"]}
    assert families[due]["reminder_status"] == "sent" and families[due]["can_email"] is False
    assert families[not_yet]["email_blocked_reason"] == "Reminders open in the last 7 days."

    again = request(app, "POST", f"/api/v1/admin/plans-ending/{due}/remind").json()
    assert again["sent"] == 0 and again["skipped"] == 1 and len(outbox.sent) == 1


def test_a_failed_send_is_recorded_and_can_be_tried_again(world, mail):  # noqa: F811
    failing = Outbox(fail=True)
    app = mail(failing)
    due, _ = approved(world, world["monthly"])
    result = request(app, "POST", f"/api/v1/admin/plans-ending/{due}/remind").json()
    assert result["failed"] == 1 and listed(app)[due]["reminder_status"] == "failed"
    assert listed(app)[due]["can_email"] is True

    working = Outbox()
    app = mail(working)
    assert request(app, "POST", f"/api/v1/admin/plans-ending/{due}/remind").json()["sent"] == 1
    assert len(working.sent) == 1


def test_only_full_administrators_see_or_send(world, mail):  # noqa: F811
    app = mail(Outbox())
    due, _ = approved(world, world["monthly"])
    world["as_user"](app, "content")
    assert request(app, "GET", "/api/v1/admin/plans-ending").status_code == 403
    assert request(app, "POST", f"/api/v1/admin/plans-ending/{due}/remind").status_code == 403
