"""Manual QRIS payments: public submission, founder approval through invitations, access and the paywall."""

from __future__ import annotations

import base64
import hashlib
import os
from datetime import UTC, date, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from image_fixtures import jpeg, png
from psycopg.rows import dict_row
from test_admin import request

from learning_api import manual_payments
from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app
from learning_api.manual_payments import ManualPaymentRepository
from learning_api.paid_access import access_for

pytestmark = pytest.mark.postgres

SECRET = "synthetic-payment-secret-with-32-characters"
PNG = png(b"synthetic-screenshot")
TODAY = datetime.now(UTC).date()


def image(data: bytes = PNG, media_type: str = "image/png") -> dict:
    return {"media_type": media_type, "data_base64": base64.b64encode(data).decode()}


def form(plan_id: str, email: str, **overrides) -> dict:
    body = {
        "plan_id": plan_id,
        "child_email": email,
        "child_email_confirm": email,
        "parent_name": "Ibu Rahma",
        "parent_whatsapp": "+62 812 3456 7890",
        "parent_agreement": {"birth_month": "2012-05", "agreed_on": TODAY.isoformat()},
        "agreed_privacy": True,
        "agreed_tutor": True,
        "screenshot": image(),
    }
    return {**body, **overrides}


@pytest.fixture
def world():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    staff, child, other_staff = uuid4(), uuid4(), uuid4()
    with psycopg.connect(url) as connection:
        # Each test starts with no plans, payments or settings of its own.
        connection.execute("delete from payment_screenshots")
        connection.execute("delete from payment_access_grants")
        connection.execute("update payment_admin_events set payment_request_id = null, plan_id = null")
        # Invitations earlier runs made for the fixed test emails.
        invitations = [row[0] for row in connection.execute(
            "select invitation_id from payment_requests where invitation_id is not null")]
        connection.execute("delete from payment_requests")
        connection.execute("""update beta_invitations set email = 'old-' || id::text, revoked_at = coalesce(revoked_at, now())
                              where id = any(%s)""", (invitations,))
        connection.execute("delete from payment_plans")
        connection.execute("""update payment_settings set qris_image = null, qris_media_type = null,
                              qris_sha256 = null, beta_ends_on = null, overseas_enabled = false,
                              overseas_details = null, payment_method = 'qris', bank_name = null,
                              bank_account_number = null, bank_account_holder = null, bank_note = null""")
        for user, role in ((staff, "academic_admin"), (child, "student"), (other_staff, "content_admin")):
            connection.execute("insert into auth.users(id, email) values (%s, %s)", (user, f"{user}@example.test"))
            connection.execute("insert into profiles(id, email, role, display_name) values (%s, %s, %s, 'Dimas')",
                               (user, f"{user}@example.test", role))
        course = connection.execute("select course_id, id from course_versions where is_current limit 1").fetchone()
        connection.execute("insert into course_enrolments(student_id, course_id, course_version_id) values (%s,%s,%s)",
                           (child, course[0], course[1]))

    def app_with(**settings):
        return create_app(Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url,
                                   rate_limits_enabled=False, abuse_hash_secret=SECRET, **settings))

    app = app_with()
    users = {"staff": (staff, "academic_admin"), "child": (child, "student"), "content": (other_staff, "content_admin")}

    def as_user(target, name):
        user, role = users[name]
        target.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
            str(user), role, f"{user}@example.test")

    as_user(app, "staff")
    request(app, "PUT", "/api/v1/admin/payment-settings/qris-image", json=image())
    plans = request(app, "POST", "/api/v1/admin/payment-plans",
                    json={"kind": "monthly", "tier": "practice_tutor", "label": "Monthly", "price_idr": 299000}).json()["plans"]
    monthly = plans[0]["plan_id"]
    test_day = TODAY + timedelta(days=60)
    plans = request(app, "POST", "/api/v1/admin/payment-plans", json={
        "kind": "until_test", "tier": "practice_tutor", "label": "Until the test", "price_idr": 750000, "test_date": test_day.isoformat()
    }).json()["plans"]
    until = next(plan["plan_id"] for plan in plans if plan["kind"] == "until_test")
    return {"url": url, "app": app, "app_with": app_with, "as_user": as_user, "users": users,
            "monthly": monthly, "until": until, "test_day": test_day,
            "child_email": f"{child}@example.test"}


def submit(app, body) -> str:
    response = request(app, "POST", "/api/v1/payments", json=body)
    assert response.status_code == 201, response.text
    return response.json()["status_token"]


def status(app, token):
    return request(app, "POST", "/api/v1/payments/status", json={"token": token})


def payment_id(url, token) -> str:
    with psycopg.connect(url) as connection:
        return str(connection.execute("select id from payment_requests where status_token_sha256 = %s",
                                      (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()[0])


def access(url, student_id, now=None):
    with psycopg.connect(url, row_factory=dict_row) as connection:
        return access_for(connection, str(student_id), "Asia/Jakarta", now=now)


def test_new_child_is_invited_through_the_existing_invitation_path(world):
    app, url = world["app"], world["url"]
    kid_email = f"new.kid.{uuid4().hex[:8]}@example.test"
    options = request(app, "GET", "/api/v1/payments/options").json()
    assert options["payments_open"] and {p["kind"] for p in options["plans"]} == {"monthly", "until_test"}
    assert request(app, "GET", "/api/v1/payments/qris-image").content == PNG

    mismatch = request(app, "POST", "/api/v1/payments",
                       json=form(world["monthly"], "kid@example.test", child_email_confirm="kld@example.test"))
    assert mismatch.status_code == 422
    token = submit(app, form(world["monthly"], f"  {kid_email.upper()} "))
    view = status(app, token).json()
    assert view["status"] == "awaiting_approval" and view["child_email"] == kid_email
    assert view["amount_idr"] == 299000 and view["onboarding_code"] is None

    approved = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/approve").json()
    assert approved["status"] == "approved" and approved["has_account"] is False
    assert approved["invitation_status"] == "waiting"
    code = status(app, token).json()["onboarding_code"]
    assert code == approved["onboarding_code"]
    with psycopg.connect(url, row_factory=dict_row) as connection:
        invitation = connection.execute("select * from beta_invitations where email = %s", (kid_email,)).fetchone()
        grant = connection.execute("select * from payment_access_grants where child_email = %s", (kid_email,)).fetchone()
    assert invitation["token_sha256"] == hashlib.sha256(code.encode()).hexdigest()
    assert invitation["free_beta"] is False and invitation["participant"] == "student"
    assert str(invitation["birth_month"]) == "2012-05-01" and grant["student_id"] is None

    # The child signs up with the usual onboarding link; the grant follows their email.
    kid = uuid4()
    with psycopg.connect(url) as connection:
        connection.execute("insert into auth.users(id, email) values (%s, %s)", (kid, kid_email))
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
        str(kid), "authenticated", kid_email)
    accepted = request(app, "POST", "/api/v1/onboarding/accept-invitation",
                       json={"invitation_code": code, "display_name": "Kid"})
    assert accepted.status_code == 200, accepted.text
    state = access(url, kid)
    assert state.allowed and state.source == "paid"
    assert status(app, token).json()["onboarding_code"] is None  # Used.


def test_existing_child_gets_access_at_once_and_monthly_extends(world):
    app, url, email = world["app"], world["url"], world["child_email"]
    child = world["users"]["child"][0]
    first = submit(app, form(world["monthly"], email))
    second = submit(app, form(world["monthly"], email, screenshot=image(png(b"2"))))
    listed = request(app, "GET", "/api/v1/admin/payments?status=awaiting_approval").json()["payments"]
    assert all(item["other_pending_for_email"] and item["has_account"] for item in listed)
    one = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, first)}/approve").json()
    assert one["invitation_status"] is None and one["onboarding_code"] is None
    two = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, second)}/approve").json()
    start, end = (datetime.fromisoformat(two[key]) for key in ("access_starts_at", "access_ends_at"))
    assert start == datetime.fromisoformat(one["access_ends_at"])
    assert (end - datetime.fromisoformat(one["access_starts_at"])).days in range(59, 63)
    state = access(url, child)
    assert state.allowed and state.ends_at == end and not state.renewal_due
    assert access(url, child, now=end - timedelta(days=3)).renewal_due
    lapsed = access(url, child, now=end + timedelta(seconds=1))
    assert lapsed.source == "none" and lapsed.plan == "free"  # Back on the free plan.
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from beta_invitations where email = %s", (email,)).fetchone()[0] == 0


def test_until_test_plan_ends_after_the_test_date(world):
    app, url = world["app"], world["url"]
    token = submit(app, form(world["until"], world["child_email"]))
    approved = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/approve").json()
    ends = datetime.fromisoformat(approved["access_ends_at"])
    # Midnight after the test date in Jakarta.
    assert ends == datetime.combine(world["test_day"] + timedelta(days=1), datetime.min.time(),
                                    tzinfo=__import__("zoneinfo").ZoneInfo("Asia/Jakarta"))


def test_status_transitions(world):
    app, url = world["app"], world["url"]
    token = submit(app, form(world["monthly"], "flow@example.test"))
    pid = payment_id(url, token)
    base = f"/api/v1/admin/payments/{pid}"
    assert request(app, "POST", f"{base}/refund", json={}).status_code == 409
    rejected = request(app, "POST", f"{base}/reject", json={"reason": "The amount is wrong."}).json()
    assert rejected["status"] == "rejected"
    assert request(app, "POST", f"{base}/approve").status_code == 409
    view = status(app, token).json()
    assert view["status"] == "rejected" and view["rejection_reason"] == "The amount is wrong."
    again = request(app, "POST", "/api/v1/payments/status/screenshot",
                    json={"token": token, "screenshot": image(png(b"retry"))}).json()
    assert again["status"] == "awaiting_approval" and again["rejection_reason"] is None
    assert request(app, "POST", f"{base}/approve").json()["status"] == "approved"
    assert request(app, "POST", f"{base}/approve").status_code == 409
    approved_at = request(app, "GET", "/api/v1/admin/payments?status=approved").json()["payments"][0]["decided_at"]
    refunded = request(app, "POST", f"{base}/refund", json={"note": "Paid twice."}).json()
    assert refunded["status"] == "refunded" and refunded["access_revoked_at"]
    assert refunded["invitation_status"] == "revoked"
    # The refund is now the decision; who approved it, and when, is still shown.
    staff_email = f"{world['users']['staff'][0]}@example.test"
    kept = datetime.fromisoformat(refunded["approved_at"])
    assert abs(kept - datetime.fromisoformat(approved_at)) < timedelta(seconds=5)
    assert refunded["approved_by_email"] == staff_email
    assert datetime.fromisoformat(refunded["decided_at"]) >= kept
    with psycopg.connect(url) as connection:
        invitation = connection.execute("select invitation_id from payment_requests where id = %s", (pid,)).fetchone()[0]
        assert connection.execute(
            "select count(*) from beta_audit_events where event_type = 'invitation_revoked' and invitation_id = %s",
            (invitation,),
        ).fetchone()[0] == 1
    history = request(app, "GET", "/api/v1/admin/audit-events?limit=100").json()["events"]
    refund_event = next(event for event in history if event["event_type"] == "payment_refund")
    assert refund_event["metadata"]["payment_reference"] == refunded["reference"]
    assert refund_event["metadata"]["note"] == "Paid twice."
    # Content admins no longer see the audit history at all (security audit M1, Jan 2027).
    world["as_user"](app, "content")
    content_history = request(app, "GET", "/api/v1/admin/audit-events?limit=200")
    assert content_history.status_code == 403
    world["as_user"](app, "staff")
    assert request(app, "POST", "/api/v1/payments/status/screenshot",
                   json={"token": token, "screenshot": image()}).status_code == 409

    # Mark paid without a screenshot, from a rejection.
    other = payment_id(url, submit(app, form(world["monthly"], "manual@example.test")))
    request(app, "POST", f"/api/v1/admin/payments/{other}/reject", json={"reason": "Unreadable."})
    paid = request(app, "POST", f"/api/v1/admin/payments/{other}/mark-paid", json={"note": "Seen in BCA app."}).json()
    assert paid["status"] == "approved" and paid["admin_note"] == "Seen in BCA app."

    # A rejection nobody answers expires after 30 days.
    stale = payment_id(url, submit(app, form(world["monthly"], "stale@example.test")))
    request(app, "POST", f"/api/v1/admin/payments/{stale}/reject", json={"reason": "No screenshot."})
    repository = ManualPaymentRepository(url, SECRET, "Asia/Jakarta")
    assert repository.purge(datetime.now(UTC) + timedelta(days=31))["expired_requests"] >= 1
    with psycopg.connect(url) as connection:
        assert connection.execute("select status from payment_requests where id = %s", (stale,)).fetchone()[0] == "expired"
        events = [row[0] for row in connection.execute(
            "select action from payment_admin_events where payment_request_id = %s order by id", (pid,))]
    assert events == ["reject", "approve", "refund"]


def test_status_links_stop_working_a_month_after_the_payment_closes(world):
    """Security audit L3 (Jan 2027): the link shows the child's email and onboarding code."""
    app, url = world["app"], world["url"]
    token = submit(app, form(world["monthly"], "old-link@example.test"))
    pid = payment_id(url, token)
    request(app, "POST", f"/api/v1/admin/payments/{pid}/approve")
    assert status(app, token).status_code == 200
    with psycopg.connect(url) as connection:
        # Access it bought still running: the link works, so the parent can still upgrade.
        connection.execute("update payment_requests set decided_at = now() - interval '90 days' where id = %s", (pid,))
        connection.execute("""update payment_access_grants set starts_at = now() - interval '90 days',
                              ends_at = now() + interval '1 day' where payment_request_id = %s""", (pid,))
    assert status(app, token).status_code == 200
    with psycopg.connect(url) as connection:
        connection.execute("""update payment_access_grants set ends_at = now() - interval '31 days'
                              where payment_request_id = %s""", (pid,))
    gone = status(app, token)
    assert gone.status_code == 404 and gone.json()["error"]["code"] == "payment_not_found"
    assert request(app, "POST", "/api/v1/payments/status/screenshot",
                   json={"token": token, "screenshot": image(png(b"late"))}).status_code == 404

    # A rejection that is still open keeps working, so the parent can send a new screenshot.
    open_token = submit(app, form(world["monthly"], "open-link@example.test"))
    open_id = payment_id(url, open_token)
    request(app, "POST", f"/api/v1/admin/payments/{open_id}/reject", json={"reason": "Blurry."})
    assert status(app, open_token).status_code == 200


def test_manual_payment_and_email_correction(world):
    app, url = world["app"], world["url"]
    agreement = {"birth_month": "2012-05", "agreed_on": TODAY.isoformat()}
    made = request(app, "POST", "/api/v1/admin/payments/manual", json={
        "plan_id": world["monthly"], "child_email": "typo@example.test", "child_email_confirm": "typo@example.test",
        "parent_name": "Pak Budi", "parent_whatsapp": "+6281200000000", "parent_agreement": agreement,
        "note": "Bank transfer.",
    })
    assert made.status_code == 201, made.text
    payment = made.json()["payment"]
    assert payment["status"] == "approved" and payment["screenshot_count"] == 0
    first_code = payment["onboarding_code"]
    corrected = request(app, "PUT", f"/api/v1/admin/payments/{payment['payment_id']}/child-email",
                        json={"child_email": "right@example.test", "child_email_confirm": "right@example.test"}).json()
    assert corrected["child_email"] == "right@example.test" and corrected["invitation_status"] == "waiting"
    assert corrected["onboarding_code"] != first_code
    with psycopg.connect(url, row_factory=dict_row) as connection:
        old = connection.execute("select revoked_at from beta_invitations where email = 'typo@example.test'").fetchone()
        grant = connection.execute("select child_email from payment_access_grants where payment_request_id = %s",
                                   (payment["payment_id"],)).fetchone()
    assert old["revoked_at"] is not None and grant["child_email"] == "right@example.test"
    # Correcting to an existing student's email grants straight to the account, with no invitation.
    to_child = request(app, "PUT", f"/api/v1/admin/payments/{payment['payment_id']}/child-email",
                       json={"child_email": world["child_email"], "child_email_confirm": world["child_email"]}).json()
    assert to_child["has_account"] and to_child["invitation_status"] is None
    assert access(url, world["users"]["child"][0]).source == "paid"


def test_flags_limits_and_admin_only_screenshots(world):
    app, url, as_user = world["app"], world["url"], world["as_user"]
    a = submit(app, form(world["monthly"], "one@example.test"))
    submit(app, form(world["monthly"], "two@example.test"))  # Same screenshot bytes.
    listed = {item["child_email"]: item for item in request(app, "GET", "/api/v1/admin/payments").json()["payments"]}
    assert listed["one@example.test"]["duplicate_screenshot"] and listed["two@example.test"]["duplicate_screenshot"]
    assert not listed["one@example.test"]["other_pending_for_email"]
    assert listed["one@example.test"]["parent_whatsapp"] == "+6281234567890"

    too_big = png(b"0" * (2 * 1024 * 1024))
    big = request(app, "POST", "/api/v1/payments", json=form(world["monthly"], "big@example.test",
                                                            screenshot=image(too_big)))
    assert big.status_code == 413
    gif = request(app, "POST", "/api/v1/payments", json=form(world["monthly"], "gif@example.test",
                                                            screenshot=image(b"GIF89a....", "image/png")))
    assert gif.status_code == 415
    bad_type = request(app, "POST", "/api/v1/payments",
                       json=form(world["monthly"], "gif@example.test", screenshot=image(PNG, "image/gif")))
    assert bad_type.status_code == 422
    garbage = request(app, "POST", "/api/v1/payments", json=form(
        world["monthly"], "gif@example.test", screenshot={"media_type": "image/png", "data_base64": "%%%%"}))
    assert garbage.status_code == 422

    pid = payment_id(url, a)
    shot = request(app, "GET", f"/api/v1/admin/payments/{pid}/screenshot")
    assert shot.status_code == 200 and shot.content == PNG and shot.headers["x-content-type-options"] == "nosniff"
    as_user(app, "content")  # Content admins review questions; payments are for full admins only.
    routes = [(method, route.path.replace("{payment_id}", pid).replace("{plan_id}", world["monthly"]))
              for route in manual_payments.router.routes if route.path.startswith("/api/v1/admin/payment")
              for method in route.methods]
    assert len(routes) >= 14
    for method, path in routes:
        refused = request(app, method, path, json={})
        assert refused.status_code == 403, (method, path, refused.text)
        assert refused.json()["error"]["code"] == "academic_administrator_required"
    as_user(app, "child")
    assert request(app, "GET", f"/api/v1/admin/payments/{pid}/screenshot").status_code == 403
    assert request(app, "GET", "/api/v1/admin/payments").status_code == 403
    assert request(app, "POST", f"/api/v1/admin/payments/{pid}/approve").status_code == 403
    # A status link only shows its own payment, and a made-up token shows nothing.
    assert status(app, a).json()["child_email"] == "one@example.test"
    missing = status(app, "x" * 43)
    assert missing.status_code == 404 and "one@example.test" not in missing.text


def test_honeypot_and_closed_payments(world):
    app, url = world["app"], world["url"]
    fake = request(app, "POST", "/api/v1/payments", json=form(world["monthly"], "bot@example.test", website="x"))
    assert fake.status_code == 201 and status(app, fake.json()["status_token"]).status_code == 404
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from payment_requests").fetchone()[0] == 0
        connection.execute("update payment_settings set qris_image = null, qris_media_type = null, qris_sha256 = null")
    assert request(app, "GET", "/api/v1/payments/options").json()["payments_open"] is False
    assert request(app, "GET", "/api/v1/payments/qris-image").status_code == 404
    assert request(app, "POST", "/api/v1/payments", json=form(world["monthly"], "x@example.test")).status_code == 409


def test_plans_are_managed_by_admins(world):
    app = world["app"]
    assert request(app, "POST", "/api/v1/admin/payment-plans",
                   json={"kind": "until_test", "tier": "practice", "label": "No date", "price_idr": 1000}).status_code == 422
    updated = request(app, "PUT", f"/api/v1/admin/payment-plans/{world['until']}",
                      json={"price_idr": 800000, "active": False}).json()
    plan = next(p for p in updated["plans"] if p["plan_id"] == world["until"])
    assert plan["price_idr"] == 800000 and plan["active"] is False
    assert [p["kind"] for p in request(app, "GET", "/api/v1/payments/options").json()["plans"]] == ["monthly"]
    gone = request(app, "POST", "/api/v1/payments", json=form(world["until"], "late@example.test"))
    assert gone.status_code == 409
    assert request(app, "PUT", "/api/v1/admin/payment-settings",
                   json={"beta_ends_on": "2027-03-31"}).json()["beta_ends_on"] == "2027-03-31"


def test_paywall_flag_off_changes_nothing_and_on_puts_students_on_the_free_plan(world):
    url, as_user, child = world["url"], world["as_user"], world["users"]["child"][0]
    off = world["app_with"]()
    as_user(off, "child")
    assert request(off, "GET", "/api/v1/progress").status_code == 200
    assert request(off, "GET", "/api/v1/me").json()["access"] is None

    on = world["app_with"](paid_access_enabled=True)
    as_user(on, "child")
    # No grant: the free plan. The student is let in, limited to the free plan's parts of the course.
    assert request(on, "GET", "/api/v1/progress").status_code == 200
    for path in ("/api/v1/progress/practice-days", "/api/v1/english/essay-feedback/allowance"):
        let_in = request(on, "GET", path)
        assert let_in.status_code < 300, (path, let_in.status_code, let_in.text)
    locked = request(on, "POST", "/api/v1/practice-sessions", json={"lesson_key": "n1-lesson-02"},
                     headers={"Idempotency-Key": str(uuid4())})
    assert locked.status_code == 403 and locked.json()["error"]["code"] == "plan_upgrade_required"
    me = request(on, "GET", "/api/v1/me").json()
    reset = me["access"].pop("worked_solutions_reset_at")
    assert me["access"] == {"allowed": True, "source": "none", "ends_at": None, "renewal_due": False, "plan": "free",
                            "worked_solutions_left": 5}
    assert datetime.fromisoformat(reset) > datetime.now(UTC)

    # Free beta: the child's enrolment came from a free beta invitation.
    with psycopg.connect(url) as connection:
        version = connection.execute(
            "select course_version_id from course_enrolments where student_id = %s", (child,)).fetchone()[0]
        invitation = connection.execute(
            """insert into beta_invitations (token_sha256, email, course_version_id, expires_at, participant)
               values (%s, %s, %s, now() + interval '1 day', 'adult') returning id""",
            (hashlib.sha256(uuid4().bytes).hexdigest(), world["child_email"], version)).fetchone()[0]
        connection.execute("update course_enrolments set accepted_invitation_id = %s where student_id = %s",
                           (invitation, child))
    assert request(on, "GET", "/api/v1/progress").status_code == 200
    assert request(on, "GET", "/api/v1/me").json()["access"]["source"] == "free_beta"
    as_user(on, "staff")
    request(on, "PUT", "/api/v1/admin/payment-settings", json={"beta_ends_on": (TODAY + timedelta(days=3)).isoformat()})
    as_user(on, "child")
    assert request(on, "GET", "/api/v1/me").json()["access"]["renewal_due"] is True
    as_user(on, "staff")
    request(on, "PUT", "/api/v1/admin/payment-settings", json={"beta_ends_on": (TODAY - timedelta(days=2)).isoformat()})
    as_user(on, "child")
    # The beta ended: back on the free plan.
    assert request(on, "GET", "/api/v1/me").json()["access"]["plan"] == "free"
    assert request(on, "GET", "/api/v1/lessons/n1-lesson-02").status_code == 403
    # Paying brings access back.
    token = submit(on, form(world["monthly"], world["child_email"]))
    as_user(on, "staff")
    request(on, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/approve")
    as_user(on, "child")
    assert request(on, "GET", "/api/v1/progress").status_code == 200
    assert request(on, "GET", "/api/v1/me").json()["access"]["source"] == "paid"


def test_screenshots_are_deleted_ninety_days_after_a_decision(world):
    app, url = world["app"], world["url"]
    decided = payment_id(url, (token := submit(app, form(world["monthly"], "old@example.test"))))
    waiting = payment_id(url, submit(app, form(world["monthly"], "wait@example.test", screenshot=image(png(b"w")))))
    request(app, "POST", f"/api/v1/admin/payments/{decided}/approve")
    repository = ManualPaymentRepository(url, SECRET, "Asia/Jakarta")
    assert repository.purge(datetime.now(UTC) + timedelta(days=89))["deleted_screenshots"] == 0
    assert repository.purge(datetime.now(UTC) + timedelta(days=91))["deleted_screenshots"] == 1
    with psycopg.connect(url) as connection:
        counts = dict(connection.execute(
            "select payment_request_id::text, count(*) from payment_screenshots group by 1").fetchall())
    assert decided not in counts and counts[waiting] == 1
    assert status(app, token).json()["status"] == "approved"  # The record stays.


def test_erasing_the_child_removes_their_payment_data(world):
    app, url, email = world["app"], world["url"], world["child_email"]
    child, staff = world["users"]["child"][0], world["users"]["staff"][0]
    token = submit(app, form(world["monthly"], email))
    request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/approve")
    repository = PostgresAccountDeletionRepository(url, SECRET)
    preview = repository.preview(child)
    assert preview["counts"]["payment_requests"] == 1 and preview["counts"]["payment_access_grants"] == 1
    assert preview["counts"]["payment_screenshots"] == 1
    repository.execute(AuthenticatedLearner(str(staff), "academic_admin"), child,
                       preview_token=preview["preview_token"], confirmation_email=preview["email"],
                       reason="Synthetic payment erasure check.", request_id="payment-erasure")
    with psycopg.connect(url, row_factory=dict_row) as connection:
        row = connection.execute("select * from payment_requests where status_token_sha256 = %s",
                                 (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()
        grants = connection.execute("select count(*) as n from payment_access_grants where child_email = %s",
                                    (email,)).fetchone()["n"]
        shots = connection.execute("select count(*) as n from payment_screenshots where payment_request_id = %s",
                                   (row["id"],)).fetchone()["n"]
    assert row["child_email"].startswith("deleted-") and row["birth_month"] is None and row["student_id"] is None
    assert grants == 0 and shots == 0 and row["status"] == "approved"


def test_csv_export_escapes_formulas(world):
    app = world["app"]
    submit(app, form(world["monthly"], "csv@example.test", parent_name="=HYPERLINK(1)"))
    response = request(app, "GET", "/api/v1/admin/payments/export")
    assert response.status_code == 200 and response.headers["content-type"].startswith("text/csv")
    assert "'=HYPERLINK(1)" in response.text and "csv@example.test" in response.text
    assert date.today().isoformat() in response.headers["content-disposition"]


def test_overseas_payment_details_and_method(world):
    app, url = world["app"], world["url"]
    details = "Wise: NextScholar\nAccount 12345678\n<script>alert(1)</script>"
    assert request(app, "GET", "/api/v1/payments/options").json()["overseas_details"] is None
    refused = request(app, "POST", "/api/v1/payments",
                      json=form(world["monthly"], "abroad@example.test", payment_method="overseas_transfer"))
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "overseas_unavailable"

    saved = request(app, "PUT", "/api/v1/admin/payment-settings", json={"overseas_details": f"  {details}\r\n"}).json()
    assert saved["overseas_details"] == details and saved["overseas_enabled"] is False
    assert request(app, "GET", "/api/v1/payments/options").json()["overseas_details"] is None  # Still switched off.
    request(app, "PUT", "/api/v1/admin/payment-settings", json={"beta_ends_on": "2027-03-31"})
    on = request(app, "PUT", "/api/v1/admin/payment-settings", json={"overseas_enabled": True}).json()
    assert on["overseas_enabled"] and on["overseas_details"] == details and on["beta_ends_on"] == "2027-03-31"
    # Returned as stored text; the page renders it as text, never as HTML.
    assert request(app, "GET", "/api/v1/payments/options").json()["overseas_details"] == details

    receipt = jpeg(b"wise-receipt")
    submit(app, form(world["monthly"], "abroad@example.test", payment_method="overseas_transfer",
                     screenshot=image(receipt, "image/jpeg")))
    submit(app, form(world["monthly"], "home@example.test"))
    methods = {item["child_email"]: item["payment_method"]
               for item in request(app, "GET", "/api/v1/admin/payments").json()["payments"]}
    assert methods == {"abroad@example.test": "overseas_transfer", "home@example.test": "qris"}
    rows = request(app, "GET", "/api/v1/admin/payments/export").text.splitlines()
    header = rows[0].split(",")
    assert "payment_method" in header
    column = header.index("payment_method")
    exported = {row.split(",")[header.index("child_email")]: row.split(",")[column] for row in rows[1:]}
    assert exported == {"abroad@example.test": "overseas_transfer", "home@example.test": "qris"}
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from payment_admin_events where action = 'settings_update'"
                                  ).fetchone()[0] >= 3
    off = request(app, "PUT", "/api/v1/admin/payment-settings", json={"overseas_enabled": False, "overseas_details": None})
    assert off.json()["overseas_details"] is None
