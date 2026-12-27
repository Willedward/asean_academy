"""Study reminders: opting in, browser subscriptions, and one reminder a day at the chosen time."""

from __future__ import annotations

import os
from datetime import UTC, datetime
from uuid import uuid4

import psycopg
import pytest
from test_admin import request

from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app
from learning_api.study_reminders import send_due_reminders
from learning_api.web_push import PushResult, generate_vapid_keys

pytestmark = pytest.mark.postgres
PUBLIC, PRIVATE = generate_vapid_keys()
P256DH = "B" + "A" * 86
AUTH = "A" * 22


@pytest.fixture
def url():
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(value) as connection:
        connection.execute("delete from study_reminders where true")
        connection.execute("delete from push_subscriptions where true")
    return value


def _settings(url, **overrides):
    values = {"rate_limits_enabled": False, "web_push_enabled": True, "vapid_public_key": PUBLIC,
              "vapid_private_key": PRIVATE, "vapid_subject": "mailto:team@example.test", **overrides}
    return Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url, **values)


def _student(url):
    learner = str(uuid4())
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id,email) values(%s,%s)", (learner, f"{learner}@x.invalid"))
        connection.execute("insert into profiles(id,role,email) values(%s,'student',%s)", (learner, f"{learner}@x.invalid"))
        connection.execute(
            "insert into course_enrolments(student_id,course_id,course_version_id) select %s,c.id,v.id "
            "from courses c join course_versions v on v.course_id=c.id where c.course_key='g3-sec1-math' and v.is_current",
            (learner,))
    return learner


def _as(app, learner):
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(learner, "student", "k@x.invalid")


class FakeSender:
    def __init__(self, status=201):
        self.sent, self.status = [], status

    def send(self, endpoint, p256dh, auth, message):
        self.sent.append((endpoint, message["title"]))
        return PushResult(self.status, self.status in {404, 410})


def test_closed_without_the_switch_or_keys(url):
    for settings in (_settings(url, web_push_enabled=False), _settings(url, vapid_private_key=None)):
        app = create_app(settings)
        _as(app, _student(url))
        assert request(app, "GET", "/api/v1/push/config").json() == {"enabled": False, "public_key": None}
        assert request(app, "PUT", "/api/v1/me/study-reminder",
                       json={"enabled": True, "remind_at": "19:00"}).status_code == 404


def test_opt_in_and_subscriptions(url):
    app = create_app(_settings(url))
    learner = _student(url)
    _as(app, learner)
    assert request(app, "GET", "/api/v1/push/config").json() == {"enabled": True, "public_key": PUBLIC}
    assert request(app, "PUT", "/api/v1/me/study-reminder",
                   json={"enabled": True, "remind_at": "22:00"}).status_code == 422  # Quiet hours.
    assert request(app, "PUT", "/api/v1/me/study-reminder",
                   json={"enabled": True, "remind_at": "19:10"}).status_code == 422  # 15-minute steps.
    refused = request(app, "POST", "/api/v1/me/push-subscriptions",
                      json={"endpoint": "https://attacker.example/x", "keys": {"p256dh": P256DH, "auth": AUTH}})
    assert refused.status_code == 422
    for number in range(7):
        saved = request(app, "POST", "/api/v1/me/push-subscriptions",
                        json={"endpoint": f"https://fcm.googleapis.com/fcm/send/{number}",
                              "keys": {"p256dh": P256DH, "auth": AUTH}})
        assert saved.status_code == 200, saved.text
    assert saved.json()["devices"] == 5  # The oldest browsers are dropped.
    reminder = request(app, "PUT", "/api/v1/me/study-reminder", json={"enabled": True, "remind_at": "19:15"}).json()
    assert reminder["enabled"] and reminder["remind_at"] == "19:15" and reminder["timezone"] == "Asia/Jakarta"
    removed = request(app, "POST", "/api/v1/me/push-subscriptions/remove",
                      json={"endpoint": "https://fcm.googleapis.com/fcm/send/6"}).json()
    assert removed["devices"] == 4


def test_a_known_endpoint_moves_only_with_the_browsers_keys(url):
    """A shared phone moves its subscription to the next learner; an endpoint alone can't (review L2)."""
    app = create_app(_settings(url))
    first, second, third = _student(url), _student(url), _student(url)
    endpoint = "https://fcm.googleapis.com/fcm/send/shared-phone"
    _as(app, first)
    assert request(app, "POST", "/api/v1/me/push-subscriptions",
                   json={"endpoint": endpoint, "keys": {"p256dh": P256DH, "auth": AUTH}}).status_code == 200
    _as(app, second)
    taken = request(app, "POST", "/api/v1/me/push-subscriptions",
                    json={"endpoint": endpoint, "keys": {"p256dh": "B" + "C" * 86, "auth": "C" * 22}})
    assert taken.status_code == 409 and taken.json()["error"]["code"] == "push_endpoint_refused"
    with psycopg.connect(url) as connection:
        owner, key = connection.execute(
            "select student_id::text, p256dh from push_subscriptions where endpoint = %s", (endpoint,)
        ).fetchone()
    assert owner == first and key == P256DH
    _as(app, third)
    moved = request(app, "POST", "/api/v1/me/push-subscriptions",
                    json={"endpoint": endpoint, "keys": {"p256dh": P256DH, "auth": AUTH}})
    assert moved.status_code == 200
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select student_id::text from push_subscriptions where endpoint = %s", (endpoint,)
        ).fetchone()[0] == third


def test_one_reminder_a_day_at_the_chosen_time_on_study_days_only(url):
    settings = _settings(url)
    app = create_app(settings)
    learner = _student(url)
    _as(app, learner)
    request(app, "POST", "/api/v1/me/push-subscriptions",
            json={"endpoint": "https://fcm.googleapis.com/fcm/send/a", "keys": {"p256dh": P256DH, "auth": AUTH}})
    request(app, "PUT", "/api/v1/me/study-reminder", json={"enabled": True, "remind_at": "19:00"})
    sender = FakeSender()
    # Thursday 24 Dec 2026, Jakarta is UTC+7.
    assert send_due_reminders(settings, now=datetime(2026, 12, 24, 11, 50, tzinfo=UTC), sender=sender)["sent"] == 0
    assert send_due_reminders(settings, now=datetime(2026, 12, 24, 12, 5, tzinfo=UTC), sender=sender)["sent"] == 1
    assert send_due_reminders(settings, now=datetime(2026, 12, 24, 12, 20, tzinfo=UTC), sender=sender)["sent"] == 0
    # Quiet hours: a late run at 21:30 Jakarta sends nothing.
    assert send_due_reminders(settings, now=datetime(2026, 12, 25, 14, 30, tzinfo=UTC), sender=sender)["sent"] == 0
    # Not a study day (Saturday 26 Dec off).
    with psycopg.connect(url) as connection:
        connection.execute("insert into learner_preferences(student_id, study_days) values (%s, '1111100') "
                           "on conflict (student_id) do update set study_days = excluded.study_days", (learner,))
    assert send_due_reminders(settings, now=datetime(2026, 12, 26, 12, 5, tzinfo=UTC), sender=sender)["sent"] == 0
    assert send_due_reminders(settings, now=datetime(2026, 12, 28, 12, 5, tzinfo=UTC), sender=sender)["sent"] == 1
    assert [title for _endpoint, title in sender.sent] == ["Time for today's practice"] * 2


def test_a_gone_browser_is_forgotten(url):
    settings = _settings(url)
    app = create_app(settings)
    learner = _student(url)
    _as(app, learner)
    request(app, "POST", "/api/v1/me/push-subscriptions",
            json={"endpoint": "https://fcm.googleapis.com/fcm/send/b", "keys": {"p256dh": P256DH, "auth": AUTH}})
    request(app, "PUT", "/api/v1/me/study-reminder", json={"enabled": True, "remind_at": "07:00"})
    result = send_due_reminders(settings, now=datetime(2026, 12, 24, 3, 0, tzinfo=UTC), sender=FakeSender(410))
    assert result["removed"] == 1
    assert request(app, "GET", "/api/v1/me/study-reminder").json()["devices"] == 0
