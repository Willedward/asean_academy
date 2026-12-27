"""The parent page shows each linked child's access and latest payment, and nothing for other children."""

from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from test_admin import request
from test_parent_accounts_postgres import _link, family  # noqa: F401 - fixture

pytestmark = pytest.mark.postgres


def payment(url, *, email, student=None, status="approved", days_left=None, label="Monthly", age_days=0,
            agreed_tutor=True):
    now = datetime.now(UTC)
    with psycopg.connect(url) as connection:
        plan = connection.execute(
            "insert into payment_plans (kind, tier, label, price_idr) values ('monthly', 'practice_tutor', %s, 299000) returning id", (label,)
        ).fetchone()[0]
        decided = None if status == "awaiting_approval" else now - timedelta(days=age_days)
        reference = "NSP-" + "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
        request_id = connection.execute(
            """insert into payment_requests (status_token_sha256, reference, child_email, parent_name, parent_whatsapp,
                   parent_agreed_on, parent_notice_version, plan_id, plan_kind, plan_tier, plan_label, amount_idr, status,
                   rejection_reason, decided_at, submitted_at, student_id, agreed_tutor)
               values (%s, %s, %s, 'Ibu Rahma', '+6281234567890', current_date, 'v1', %s, 'monthly', 'practice_tutor', %s, 299000, %s,
                       %s, %s, %s, %s, %s) returning id""",
            (hashlib.sha256(secrets.token_bytes(16)).hexdigest(), reference, email, plan, label, status,
             "Unreadable" if status == "rejected" else None, decided, now - timedelta(days=age_days), student,
             agreed_tutor),
        ).fetchone()[0]
        if days_left is not None:
            connection.execute(
                """insert into payment_access_grants (student_id, child_email, payment_request_id, starts_at, ends_at, tier)
                   values (%s, %s, %s, %s, %s, 'practice_tutor')""",
                (student, email, request_id, now - timedelta(days=20), now + timedelta(days=days_left)),
            )
    return reference


def linked_children(app, users, as_user):
    as_user("child")
    code = request(app, "POST", "/api/v1/me/parent-link-code").json()["code"]
    as_user("parent")
    response = _link(app, code)
    assert response.status_code == 200, response.text
    return response.json()["children"]


def test_child_without_payments_shows_no_access(family):  # noqa: F811
    app, users, as_user, url = family
    (child,) = linked_children(app, users, as_user)
    assert child["access"] == {
        "active": False, "source": "none", "plan_label": None, "ends_at": None, "renewal_due": False,
        "latest_payment_status": None, "latest_payment_reference": None, "latest_payment_at": None,
    }


def test_active_plan_end_date_renewal_flag_and_latest_payment(family):  # noqa: F811
    app, users, as_user, url = family
    email = f"{users['child']}@example.test"
    payment(url, email=email, student=users["child"], days_left=5, label="Monthly", age_days=20)
    (child,) = linked_children(app, users, as_user)
    access = child["access"]
    assert access["active"] and access["source"] == "paid"
    assert access["plan_label"] == "Monthly" and access["renewal_due"] is True
    assert access["latest_payment_status"] == "approved"

    # A newer renewal waiting for approval becomes the latest payment; access is unchanged.
    reference = payment(url, email=email, status="awaiting_approval")
    access = request(app, "GET", "/api/v1/parent/children").json()["children"][0]["access"]
    assert access["latest_payment_status"] == "awaiting_approval"
    assert access["latest_payment_reference"] == reference
    assert access["plan_label"] == "Monthly" and access["active"]


def test_access_far_from_its_end_is_not_due_for_renewal(family):  # noqa: F811
    app, users, as_user, url = family
    payment(url, email=f"{users['child']}@example.test", days_left=25, label="Until the test")
    (child,) = linked_children(app, users, as_user)
    assert child["access"]["renewal_due"] is False
    assert child["access"]["plan_label"] == "Until the test"


def test_a_parent_sees_only_linked_children(family):  # noqa: F811
    app, users, as_user, url = family
    payment(url, email=f"{users['child']}@example.test", student=users["child"], days_left=10)
    linked_children(app, users, as_user)
    as_user("other")
    assert request(app, "GET", "/api/v1/parent/children").json()["children"] == []


def test_linking_keeps_the_ai_tutor_a_paying_parent_agreed_to(family):  # noqa: F811
    """A parent who ticked the AI tutor box on the pay form agreed to it, so linking must not turn it off."""
    app, users, as_user, url = family
    payment(url, email=f"{users['child']}@example.test", student=users["child"], days_left=10)
    (child,) = linked_children(app, users, as_user)
    assert child["consents"]["aiTutor"] is True


def test_a_payment_without_the_tutor_tick_records_no_tutor_consent(family):  # noqa: F811
    """Practice-only payments need no tutor tick; linking after one must not invent tutor consent."""
    app, users, as_user, url = family
    payment(url, email=f"{users['child']}@example.test", student=users["child"], days_left=10,
            agreed_tutor=False)
    (child,) = linked_children(app, users, as_user)
    assert child["consents"]["aiTutor"] is False
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select count(*) from guardian_consent_events where student_id = %s and consent_key = 'aiTutor'",
            (users["child"],),
        ).fetchone()[0] == 0


def test_linking_without_an_approved_parent_payment_leaves_the_ai_tutor_off(family):  # noqa: F811
    app, users, as_user, url = family
    payment(url, email=f"{users['child']}@example.test", status="awaiting_approval")
    (child,) = linked_children(app, users, as_user)
    assert child["consents"]["aiTutor"] is False
