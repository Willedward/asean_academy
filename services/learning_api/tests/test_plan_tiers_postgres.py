"""Plan tiers: what each tier opens with the paywall on, that nothing changes with it off, and upgrades."""

from __future__ import annotations

import hashlib
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import psycopg
import pytest
from psycopg.rows import dict_row
from test_admin import request
from test_manual_payments_postgres import (  # noqa: F401
    PNG,
    access,
    form,
    image,
    payment_id,
    status,
    submit,
    world,
)

from learning_api.dependencies import plan_allows
from learning_api.identity import AuthenticatedLearner
from learning_api.paid_access import learner_access

pytestmark = pytest.mark.postgres

TUTOR_SESSION = {"practice_session_id": str(uuid4()), "question_key": "n1-q-001", "question_revision": 1}


def add_plans(app, fixture):
    """The four plans William set (16 Dec 2026), in place of the fixture's two."""
    for old in (fixture["monthly"], fixture["until"]):
        request(app, "PUT", f"/api/v1/admin/payment-plans/{old}", json={"active": False})
    test_day = fixture["test_day"]
    made = {}
    for kind, tier, price in [("monthly", "practice", 250_000), ("monthly", "practice_tutor", 500_000),
                              ("until_test", "practice", 800_000), ("until_test", "practice_tutor", 1_700_000)]:
        body = {"kind": kind, "tier": tier, "label": f"{tier} {kind}", "price_idr": price}
        if kind == "until_test":
            body["test_date"] = test_day.isoformat()
        plans = request(app, "POST", "/api/v1/admin/payment-plans", json=body).json()["plans"]
        made[(kind, tier)] = next(p["plan_id"] for p in plans if p["label"] == body["label"])
    return made


def approve(app, url, token):
    response = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/approve")
    assert response.status_code == 200, response.text
    return response.json()


def tutor_code(app):
    return request(app, "POST", "/api/v1/tutor/sessions", json=TUTOR_SESSION).json()["error"]["code"]


def lesson_chat_code(app):
    """"Ask about this lesson" (made-up lesson key, so a reached tutor fails later, never with 201)."""
    response = request(app, "POST", "/api/v1/tutor/lesson-sessions", json={"lesson_key": "no-such-lesson"})
    return response.json()["error"]["code"]


def test_plan_tier_is_kept_on_plans_payments_and_grants(world):  # noqa: F811
    app, url = world["app"], world["url"]
    plans = add_plans(app, world)
    options = request(app, "GET", "/api/v1/payments/options").json()["plans"]
    assert {(p["kind"], p["tier"]) for p in options} >= set(plans)
    assert request(app, "POST", "/api/v1/admin/payment-plans",
                   json={"kind": "monthly", "label": "No tier", "price_idr": 250_000}).status_code == 422
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"]))
    assert status(app, token).json()["plan_tier"] == "practice"
    approved = approve(app, url, token)
    assert approved["plan_tier"] == "practice" and approved["upgrade_of_reference"] is None
    with psycopg.connect(url) as connection:
        tier = connection.execute("select tier from payment_access_grants where payment_request_id = %s",
                                  (payment_id(url, token),)).fetchone()[0]
    assert tier == "practice"
    assert access(url, world["users"]["child"][0]).plan == "practice"


def test_gating_per_tier_with_the_paywall_on_and_nothing_with_it_off(world):  # noqa: F811
    url, as_user, child = world["url"], world["as_user"], world["users"]["child"][0]
    staff_app = world["app"]
    plans = add_plans(staff_app, world)
    settings = {"tutor_enabled": True, "tutor_provider": "synthetic", "tutor_audience": "everyone"}
    off = world["app_with"](**settings)
    on = world["app_with"](paid_access_enabled=True, **settings)
    as_user(off, "child")
    as_user(on, "child")

    # No grant. Off: the tutor is reached (it fails later, on the made-up practice session). On: the free plan,
    # which has no tutor.
    assert tutor_code(off) != "tutor_plan_required"
    assert request(off, "GET", "/api/v1/me").json()["access"] is None
    assert tutor_code(on) == "tutor_plan_required"
    assert lesson_chat_code(on) == "tutor_plan_required"
    assert lesson_chat_code(off) != "tutor_plan_required"
    assert request(on, "GET", "/api/v1/me").json()["access"]["plan"] == "free"

    # Practice: the course opens, the tutor does not.
    token = submit(staff_app, form(plans[("monthly", "practice")], world["child_email"]))
    approve(staff_app, url, token)
    assert request(on, "GET", "/api/v1/progress").status_code == 200
    assert request(on, "GET", "/api/v1/me").json()["access"]["plan"] == "practice"
    assert tutor_code(on) == "tutor_plan_required"
    assert lesson_chat_code(on) == "tutor_plan_required"
    assert tutor_code(off) != "tutor_plan_required"  # Off: still nothing changes.

    learner = AuthenticatedLearner(str(child), "student", world["child_email"])
    on_request = SimpleNamespace(app=on, state=SimpleNamespace())
    off_request = SimpleNamespace(app=off, state=SimpleNamespace())
    for feature in ("tutor", "lesson_chat", "essay_feedback"):
        assert not plan_allows(on_request, learner, feature)
        assert plan_allows(off_request, learner, feature)

    # Practice + AI Tutor: everything.
    upgrade = request(staff_app, "POST", "/api/v1/payments/upgrade", json={
        "token": token, "plan_id": plans[("monthly", "practice_tutor")], "agreed_tutor": True, "screenshot": image(PNG + b"u"),
    })
    assert upgrade.status_code == 201, upgrade.text
    approve(staff_app, url, upgrade.json()["status_token"])
    assert request(on, "GET", "/api/v1/me").json()["access"]["plan"] == "practice_tutor"
    assert tutor_code(on) != "tutor_plan_required"
    assert lesson_chat_code(on) != "tutor_plan_required"
    for feature in ("tutor", "lesson_chat", "essay_feedback"):
        assert plan_allows(SimpleNamespace(app=on, state=SimpleNamespace()), learner, feature)


def test_staff_and_free_beta_keep_every_feature(world):  # noqa: F811
    url, child = world["url"], world["users"]["child"][0]
    on = world["app_with"](paid_access_enabled=True)
    staff = AuthenticatedLearner(str(world["users"]["staff"][0]), "academic_admin", "staff@example.test")
    assert learner_access(url, staff.learner_id, "academic_admin", "Asia/Jakarta").plan == "practice_tutor"
    with psycopg.connect(url) as connection:
        version = connection.execute(
            "select course_version_id from course_enrolments where student_id = %s", (child,)).fetchone()[0]
        invitation = connection.execute(
            """insert into beta_invitations (token_sha256, email, course_version_id, expires_at, participant)
               values (md5(random()::text) || md5(random()::text), %s, %s, now() + interval '1 day', 'adult')
               returning id""", (world["child_email"], version)).fetchone()[0]
        connection.execute("update course_enrolments set accepted_invitation_id = %s where student_id = %s",
                           (invitation, child))
    state = access(url, child)
    assert state.source == "free_beta" and state.plan == "practice_tutor"
    learner = AuthenticatedLearner(str(child), "student", world["child_email"])
    assert plan_allows(SimpleNamespace(app=on, state=SimpleNamespace()), learner, "tutor")


def test_upgrade_quotes_keep_the_end_date_and_refuse_downgrades(world):  # noqa: F811
    app, url = world["app"], world["url"]
    plans = add_plans(app, world)
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"]))
    # Not approved yet: nothing to upgrade.
    early = request(app, "POST", "/api/v1/payments/upgrade-options", json={"token": token}).json()
    assert early["offers"] == [] and early["reason"]
    first = approve(app, url, token)
    options = request(app, "POST", "/api/v1/payments/upgrade-options", json={"token": token}).json()
    offers = {(o["kind"], o["tier"]): o for o in options["offers"]}
    assert options["current_tier"] == "practice" and options["current_kind"] == "monthly"
    assert set(offers) == {("monthly", "practice_tutor"), ("until_test", "practice"), ("until_test", "practice_tutor")}
    assert offers[("monthly", "practice_tutor")]["amount_idr"] == 250_000
    assert offers[("monthly", "practice_tutor")]["access_ends_at"] == first["access_ends_at"]
    assert offers[("until_test", "practice")]["amount_idr"] == 550_000
    assert offers[("until_test", "practice_tutor")]["amount_idr"] == 1_450_000

    # A tutor upgrade needs the AI tutor agreement; a made-up plan is refused.
    body = {"token": token, "plan_id": plans[("monthly", "practice_tutor")], "screenshot": image(PNG + b"x")}
    assert request(app, "POST", "/api/v1/payments/upgrade", json=body).status_code == 422
    assert request(app, "POST", "/api/v1/payments/upgrade",
                   json={**body, "agreed_tutor": True, "plan_id": str(uuid4())}).status_code == 409
    made = request(app, "POST", "/api/v1/payments/upgrade", json={**body, "agreed_tutor": True})
    assert made.status_code == 201
    view = status(app, made.json()["status_token"]).json()
    assert view["amount_idr"] == 250_000 and view["upgrade_of_reference"] == first["reference"]
    # One upgrade at a time.
    again = request(app, "POST", "/api/v1/payments/upgrade", json={**body, "agreed_tutor": True,
                                                                     "screenshot": image(PNG + b"y")})
    assert again.status_code == 409 and again.json()["error"]["code"] == "upgrade_pending"
    approved = approve(app, url, made.json()["status_token"])
    assert approved["access_ends_at"] == first["access_ends_at"]  # Same end date.
    assert approved["plan_tier"] == "practice_tutor" and approved["upgrade_of_reference"] == first["reference"]
    assert approved["invitation_status"] is None

    # Now on monthly tutor: the only upgrade left is the tutor bundle, for its price minus 500.000.
    after = request(app, "POST", "/api/v1/payments/upgrade-options",
                    json={"token": made.json()["status_token"]}).json()
    assert [(o["kind"], o["tier"], o["amount_idr"]) for o in after["offers"]] == [
        ("until_test", "practice_tutor", 1_200_000)]
    downgrade = request(app, "POST", "/api/v1/payments/upgrade", json={
        "token": token, "plan_id": plans[("until_test", "practice")], "screenshot": image(PNG + b"z")})
    assert downgrade.status_code == 409 and downgrade.json()["error"]["code"] == "upgrade_is_downgrade"


def test_bundle_tier_upgrade_and_monthly_to_bundle(world):  # noqa: F811
    app, url = world["app"], world["url"]
    plans = add_plans(app, world)
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"]))
    approve(app, url, token)
    to_bundle = request(app, "POST", "/api/v1/payments/upgrade", json={
        "token": token, "plan_id": plans[("until_test", "practice")], "screenshot": image(PNG + b"b")})
    assert to_bundle.status_code == 201
    bundle = approve(app, url, to_bundle.json()["status_token"])
    with psycopg.connect(url, row_factory=dict_row) as connection:
        test_end = connection.execute("select max(ends_at) as e from payment_access_grants").fetchone()["e"]
    assert datetime.fromisoformat(bundle["access_ends_at"]) == test_end
    # Paid 250.000 + 550.000 = 800.000. The test is about 60 days away: two or three part months at 226.000.
    options = request(app, "POST", "/api/v1/payments/upgrade-options", json={"token": token}).json()
    assert options["current_kind"] == "until_test"
    [offer] = options["offers"]
    assert (offer["kind"], offer["tier"]) == ("until_test", "practice_tutor")
    assert offer["amount_idr"] == offer["months_left"] * 226_000 and offer["months_left"] in (2, 3)
    assert datetime.fromisoformat(offer["access_ends_at"]) == test_end


def test_an_upgrade_of_a_refunded_plan_cannot_be_approved(world):  # noqa: F811
    app, url = world["app"], world["url"]
    plans = add_plans(app, world)
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"]))
    approve(app, url, token)
    made = request(app, "POST", "/api/v1/payments/upgrade", json={
        "token": token, "plan_id": plans[("monthly", "practice_tutor")], "agreed_tutor": True,
        "screenshot": image(PNG + b"r")}).json()
    request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, token)}/refund", json={})
    refused = request(app, "POST", f"/api/v1/admin/payments/{payment_id(url, made['status_token'])}/approve")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "upgrade_plan_ended"
    assert access(url, world["users"]["child"][0], now=datetime.now(UTC) + timedelta(minutes=1)).plan == "free"


def test_only_tutor_plans_need_the_tutor_box(world):  # noqa: F811
    app = world["app"]
    plans = add_plans(app, world)
    unticked = form(plans[("monthly", "practice_tutor")], world["child_email"], agreed_tutor=False)
    refused = request(app, "POST", "/api/v1/payments", json=unticked)
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "tutor_agreement_required"
    # Practice has no AI tutor, so a parent can pay for it without agreeing to the tutor.
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"], agreed_tutor=False))
    assert status(app, token).json()["plan_tier"] == "practice"
    # The tick is stored, so linking a parent later knows no tutor consent was given.
    with psycopg.connect(world["url"]) as connection:
        assert connection.execute(
            "select agreed_tutor from payment_requests where status_token_sha256 = %s",
            (hashlib.sha256(token.encode()).hexdigest(),),
        ).fetchone()[0] is False
