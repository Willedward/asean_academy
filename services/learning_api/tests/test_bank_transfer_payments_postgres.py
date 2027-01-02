"""Bank transfer as the way to pay, and the unique 3-digit code in every amount."""

from __future__ import annotations

import logging

import psycopg
import pytest
from image_fixtures import png
from psycopg.rows import dict_row
from test_admin import request
from test_manual_payments_postgres import (  # noqa: F401
    PNG,
    SECRET,
    form,
    image,
    payment_id,
    status,
    submit,
    world,
)
from test_plan_tiers_postgres import add_plans, approve

from learning_api import manual_payments
from learning_api.abuse import (
    CLIENT_ADDRESS_HEADER,
    CLIENT_ADDRESS_SIGNATURE_HEADER,
    client_address_signature,
    opaque_subject,
)
from learning_api.identity import AuthenticatedLearner

pytestmark = pytest.mark.postgres

BANK = {"bank_name": "BCA", "bank_account_number": "123 456-7890", "bank_account_holder": "William Sugiharto",
        "bank_note": "Account in the name of William, NextScholar co-founder"}


def settings(app, **body):
    return request(app, "PUT", "/api/v1/admin/payment-settings", json=body)


def options(app):
    return request(app, "GET", "/api/v1/payments/options").json()


def from_address(address):
    """The headers the web proxy adds for a parent at this address."""
    return {CLIENT_ADDRESS_HEADER: address,
            CLIENT_ADDRESS_SIGNATURE_HEADER: client_address_signature(SECRET, address)}


def ask(app, plan_id, address=None, **extra):
    return request(app, "POST", "/api/v1/payments/amount", json={"plan_id": plan_id, **extra},
                   headers=from_address(address) if address else {})


def hold(app, plan_id, address=None, **extra):
    response = ask(app, plan_id, address, **extra)
    assert response.status_code == 200, response.text
    return response.json()


def test_bank_transfer_opens_payments_only_when_complete_and_audits_masked(world, caplog):  # noqa: F811
    app, url = world["app"], world["url"]
    refused = settings(app, payment_method="bank_transfer")
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "bank_details_incomplete"
    assert settings(app, bank_account_number="12ab").status_code == 422

    saved = settings(app, **BANK).json()
    assert saved["bank_account_number"] == "1234567890" and saved["payment_method"] == "qris"
    assert options(app)["bank"] is None  # Saved, but QRIS is still the way to pay.

    with caplog.at_level(logging.INFO, logger="learning_api.manual_payments"):
        on = settings(app, payment_method="bank_transfer").json()
    assert on["payments_open"] and on["payment_method"] == "bank_transfer"
    public = options(app)
    assert public["payments_open"] and public["payment_method"] == "bank_transfer"
    assert public["qris_version"] is None
    assert public["bank"] == {"bank_name": "BCA", "account_number": "1234567890",
                              "account_holder": "William Sugiharto", "note": BANK["bank_note"]}
    logged = [record for record in caplog.records if record.getMessage() == "payment_settings_updated"]
    assert logged and logged[-1].bank_account == "******7890"
    assert all("1234567890" not in str(record.__dict__) for record in caplog.records)

    # Bank details cannot be emptied while bank transfer is on.
    cleared = settings(app, bank_name="")
    assert cleared.status_code == 422 and cleared.json()["error"]["code"] == "bank_details_incomplete"
    settings(app, bank_account_number="9876543210")
    with psycopg.connect(url, row_factory=dict_row) as connection:
        events = connection.execute(
            "select actor_id, details from payment_admin_events where action = 'settings_update' order by id desc limit 3"
        ).fetchall()
        assert not connection.execute(
            """select 1 from payment_admin_events where details::text like '%%1234567890%%'
               or details::text like '%%9876543210%%'"""
        ).fetchone()
    assert events[0]["details"] == {"bank_account_number": {"from": "******7890", "to": "******3210"}}
    assert events[1]["details"] == {"payment_method": {"from": "qris", "to": "bank_transfer"}}
    assert str(events[0]["actor_id"]) == str(world["users"]["staff"][0])

    # Only staff change settings.
    world["as_user"](app, "child")
    assert settings(app, payment_method="qris").status_code == 403
    world["as_user"](app, "staff")

    # A bank-transfer payment is recorded as one; no plan on sale closes payments.
    token = submit(app, form(world["monthly"], "bank@example.test", payment_method="bank_transfer"))
    listed = request(app, "GET", "/api/v1/admin/payments").json()["payments"]
    assert [item["payment_method"] for item in listed if item["child_email"] == "bank@example.test"] == ["bank_transfer"]
    assert status(app, token).status_code == 200
    for plan in (world["monthly"], world["until"]):
        request(app, "PUT", f"/api/v1/admin/payment-plans/{plan}", json={"active": False})
    assert not options(app)["payments_open"]
    assert settings(app, payment_method="qris").json()["payment_method"] == "qris"


def test_qris_without_an_image_stays_closed(world):  # noqa: F811
    app, url = world["app"], world["url"]
    with psycopg.connect(url) as connection:
        connection.execute("update payment_settings set qris_image = null, qris_media_type = null, qris_sha256 = null")
    assert not options(app)["payments_open"]
    assert request(app, "POST", "/api/v1/payments/amount", json={"plan_id": world["monthly"]}).status_code == 409
    settings(app, **BANK, payment_method="bank_transfer")
    assert options(app)["payments_open"]
    refused = settings(app, payment_method="qris")
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "qris_missing"


def test_each_payment_gets_a_unique_amount_that_is_stored_and_shown(world):  # noqa: F811
    app, url, monthly = world["app"], world["url"], world["monthly"]
    first = hold(app, monthly)
    assert 1 <= first["amount_code"] <= 999 and first["base_amount_idr"] == 299000
    assert first["amount_idr"] == 299000 + first["amount_code"]
    # A reload keeps the same amount.
    again = hold(app, monthly, hold_token=first["hold_token"])
    assert (again["hold_token"], again["amount_code"]) == (first["hold_token"], first["amount_code"])
    second = hold(app, monthly, address="203.0.113.2")  # Another family.
    assert second["amount_code"] != first["amount_code"]
    # Another plan's hold is not reused.
    other = hold(app, world["until"], hold_token=first["hold_token"])
    assert other["hold_token"] != first["hold_token"] and other["base_amount_idr"] == 750000

    wrong = request(app, "POST", "/api/v1/payments",
                    json=form(world["until"], "a@example.test", amount_hold_token=first["hold_token"]))
    assert wrong.status_code == 409 and wrong.json()["error"]["code"] == "amount_hold_invalid"
    token = submit(app, form(monthly, "a@example.test", amount_hold_token=first["hold_token"]))
    assert status(app, token).json()["amount_idr"] == first["amount_idr"]
    used = request(app, "POST", "/api/v1/payments",
                   json=form(monthly, "b@example.test", amount_hold_token=first["hold_token"],
                             screenshot=image(png(b"b"))))
    assert used.status_code == 409 and used.json()["error"]["code"] == "amount_hold_invalid"
    # A pending payment keeps its code: a new hold never repeats it.
    with psycopg.connect(url) as connection:
        connection.execute("delete from payment_amount_holds where hold_token_sha256 <> 'x'")
    assert all(hold(app, monthly)["amount_code"] != first["amount_code"] for _ in range(20))

    listed = {item["child_email"]: item for item in request(app, "GET", "/api/v1/admin/payments").json()["payments"]}
    assert listed["a@example.test"]["amount_code"] == first["amount_code"]
    assert listed["a@example.test"]["amount_idr"] == first["amount_idr"]
    assert listed["a@example.test"]["duplicate_amount"] is False
    rows = request(app, "GET", "/api/v1/admin/payments/export").text.splitlines()
    assert "amount_code" in rows[0].split(",")

    # A page from before codes still works, at the plain price and with no code.
    plain = submit(app, form(monthly, "c@example.test", screenshot=image(png(b"c"))))
    assert status(app, plain).json()["amount_idr"] == 299000


def test_codes_never_collide_and_run_out_safely(world, monkeypatch):  # noqa: F811
    app, url, monthly = world["app"], world["url"], world["monthly"]
    with psycopg.connect(url) as connection:
        # Every code but 999 is held for this plan.
        connection.execute(
            """insert into payment_amount_holds (hold_token_sha256, plan_id, amount_code, amount_idr, expires_at)
               select md5(g::text) || md5((g + 5000)::text), %s, g, 299000 + g, now() + interval '1 day'
               from generate_series(1, 998) g""",
            (monthly,),
        )
    last = hold(app, monthly)
    assert last["amount_code"] == 999
    busy = ask(app, monthly, address="203.0.113.2")
    assert busy.status_code == 503 and busy.json()["error"]["code"] == "amount_codes_busy"
    # Another plan has its own codes.
    assert hold(app, world["until"])["base_amount_idr"] == 750000

    # A hold that ran out is still used for a late submission, and Admin flags a repeated amount.
    with psycopg.connect(url) as connection:
        connection.execute("update payment_amount_holds set expires_at = now() - interval '1 minute'")
    monkeypatch.setattr(manual_payments, "pick_amount_code", lambda base, codes, amounts: max(
        code for code in range(1, 1000) if code not in codes and base + code not in amounts))
    fresh = hold(app, monthly)
    assert fresh["amount_code"] == 999  # Free again only because the first hold had run out.
    late = submit(app, form(monthly, "late@example.test", amount_hold_token=last["hold_token"]))
    assert status(app, late).json()["amount_idr"] == 299999
    submit(app, form(monthly, "fresh@example.test", amount_hold_token=fresh["hold_token"],
                     screenshot=image(png(b"f"))))
    flagged = [item for item in request(app, "GET", "/api/v1/admin/payments").json()["payments"]
               if item["amount_idr"] == 299999]
    assert len(flagged) == 2 and all(item["duplicate_amount"] for item in flagged)
    # While the late payment waits, no new hold gets its amount.
    assert hold(app, monthly)["amount_code"] == 998


def test_upgrades_get_a_code_too(world):  # noqa: F811
    app, url = world["app"], world["url"]
    plans = add_plans(app, world)
    token = submit(app, form(plans[("monthly", "practice")], world["child_email"]))
    first = approve(app, url, token)
    target = plans[("monthly", "practice_tutor")]
    quote = hold(app, target, upgrade_token=token)
    assert quote["base_amount_idr"] == 250_000 and quote["amount_idr"] == 250_000 + quote["amount_code"]
    # A first-payment hold does not pay for an upgrade.
    plain_hold = hold(app, target)
    body = {"token": token, "plan_id": target, "agreed_tutor": True, "screenshot": image(png(b"u"))}
    wrong = request(app, "POST", "/api/v1/payments/upgrade", json={**body, "amount_hold_token": plain_hold["hold_token"]})
    assert wrong.status_code == 409 and wrong.json()["error"]["code"] == "amount_hold_invalid"
    made = request(app, "POST", "/api/v1/payments/upgrade", json={**body, "amount_hold_token": quote["hold_token"]})
    assert made.status_code == 201, made.text
    view = status(app, made.json()["status_token"]).json()
    assert view["amount_idr"] == quote["amount_idr"] and view["upgrade_of_reference"] == first["reference"]
    approved = approve(app, url, made.json()["status_token"])
    assert approved["amount_code"] == quote["amount_code"]
    # The code is not counted as money paid towards the plan: the next upgrade still costs the plain difference.
    options = request(app, "POST", "/api/v1/payments/upgrade-options", json={"token": token}).json()
    offers = {(o["kind"], o["tier"]): o["amount_idr"] for o in options["offers"]}
    assert offers[("until_test", "practice_tutor")] == 1_700_000 - 500_000


def test_asking_again_reuses_the_hold_and_holders_are_capped(world):  # noqa: F811
    app, url, monthly, until = world["app"], world["url"], world["monthly"], world["until"]
    first = hold(app, monthly, address="203.0.113.9")
    again = hold(app, monthly, address="203.0.113.9")  # A new tab, with no saved hold.
    assert again["amount_code"] == first["amount_code"] and again["hold_token"] != first["hold_token"]
    # Every address in an IPv6 /64 is one household.
    v6 = hold(app, monthly, address="2001:db8:1:2::1")
    assert hold(app, monthly, address="2001:db8:1:2:ffff::9")["amount_code"] == v6["amount_code"]
    # The newest token pays; the replaced one no longer does.
    stale = request(app, "POST", "/api/v1/payments",
                    json=form(monthly, "a@example.test", amount_hold_token=first["hold_token"]))
    assert stale.status_code == 409 and stale.json()["error"]["code"] == "amount_hold_invalid"
    token = submit(app, form(monthly, "a@example.test", amount_hold_token=again["hold_token"]))
    assert status(app, token).json()["amount_idr"] == first["amount_idr"]

    holder = opaque_subject(SECRET, "payment-hold-network", "198.51.100.4")
    with psycopg.connect(url) as connection:
        connection.execute(
            """insert into payment_amount_holds (hold_token_sha256, plan_id, amount_code, amount_idr, expires_at,
                   holder_sha256)
               select md5(g::text) || md5((g + 7000)::text), %s, g, 750000 + g, now() + interval '1 day', %s
               from generate_series(1, 3) g""",
            (until, holder),
        )
    capped = ask(app, monthly, address="198.51.100.4")
    assert capped.status_code == 429 and capped.json()["error"]["code"] == "too_many_amount_holds"
    assert ask(app, monthly, address="198.51.100.5").status_code == 200
    with psycopg.connect(url) as connection:
        stored = connection.execute("select holder_sha256 from payment_amount_holds").fetchall()
    assert all("198.51.100" not in str(row[0]) for row in stored)


def test_signed_in_accounts_hold_by_account_and_sign_in_can_be_required(world):  # noqa: F811
    monthly = world["monthly"]
    strict = world["app_with"](payment_hold_requires_sign_in=True)
    refused = ask(strict, monthly, address="203.0.113.20")
    assert refused.status_code == 401 and refused.json()["error"]["code"] == "authentication_required"
    # Plans and prices stay public.
    assert request(strict, "GET", "/api/v1/payments/options").status_code == 200

    child = str(world["users"]["child"][0])
    strict.dependency_overrides[manual_payments._optional_learner] = lambda: AuthenticatedLearner(
        child, "student", f"{child}@example.test")
    mine = hold(strict, monthly, address="203.0.113.20")
    # The same account on another network reuses its hold.
    assert hold(strict, monthly, address="203.0.113.21")["amount_code"] == mine["amount_code"]

