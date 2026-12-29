"""Cloudflare Turnstile on the public forms: off by default, refuses bad tokens when on."""

from __future__ import annotations

import json
from dataclasses import replace
from urllib.error import URLError
from urllib.parse import parse_qs

import pytest
from fastapi import HTTPException

from learning_api.config import Settings
from learning_api.turnstile import require_human

BASE = Settings(environment="test", cors_origins=(), log_level="INFO")
# Cloudflare's published test secret that always passes; not a real key.
ON = replace(BASE, turnstile_secret_key="1x0000000000000000000000000000000AA")


def answer(payload):
    def transport(body, timeout):
        answer.sent = parse_qs(body.decode())
        return json.dumps(payload).encode()
    return transport


def test_off_by_default_and_nothing_is_sent():
    def transport(*args):
        raise AssertionError("Cloudflare was contacted")

    assert BASE.turnstile_secret_key is None
    require_human(BASE, None, "1.2.3.4", transport=transport)


def test_a_good_token_passes_and_the_address_is_sent():
    require_human(ON, "token-from-page", "1.2.3.4", transport=answer({"success": True}))
    assert answer.sent == {"secret": [ON.turnstile_secret_key], "response": ["token-from-page"],
                           "remoteip": ["1.2.3.4"]}


@pytest.mark.parametrize("token", [None, ""])
def test_no_token_is_refused_without_asking_cloudflare(token):
    with pytest.raises(HTTPException) as caught:
        require_human(ON, token, None, transport=lambda *a: (_ for _ in ()).throw(AssertionError("asked")))
    assert caught.value.status_code == 403


@pytest.mark.parametrize("codes", [["invalid-input-response"], ["timeout-or-duplicate"], ["invalid-input-secret"]])
def test_a_bad_or_reused_token_is_refused(codes):
    with pytest.raises(HTTPException) as caught:
        require_human(ON, "t", None, transport=answer({"success": False, "error-codes": codes}))
    assert caught.value.status_code == 403
    assert caught.value.detail["code"] == "bot_check_failed"


def test_cloudflare_down_lets_people_through_by_default():
    def transport(*args):
        raise URLError("offline")

    require_human(ON, "t", None, transport=transport)
    require_human(ON, "t", None, transport=answer({"success": False, "error-codes": ["internal-error"]}))


def test_cloudflare_down_can_pause_sign_ups_instead():
    def transport(*args):
        raise TimeoutError()

    with pytest.raises(HTTPException) as caught:
        require_human(replace(ON, turnstile_when_down="block"), "t", None, transport=transport)
    assert caught.value.status_code == 503


def test_the_payment_form_needs_a_token_when_the_check_is_on(monkeypatch):
    from test_admin import request

    from learning_api import turnstile
    from learning_api.main import create_app

    monkeypatch.setattr(turnstile, "_default_transport", answer({"success": False, "error-codes": ["x"]}))
    app = create_app(replace(ON, abuse_hash_secret="synthetic-payment-secret-with-32-characters"))
    body = {"plan_id": "00000000-0000-0000-0000-000000000000", "child_email": "kid@example.com",
            "child_email_confirm": "kid@example.com", "parent_name": "Ibu", "parent_whatsapp": "+6281234567890",
            "parent_agreement": {"birth_month": "2012-05", "agreed_on": "2026-12-01"}, "agreed_privacy": True,
            "agreed_tutor": True, "screenshot": {"media_type": "image/png", "data_base64": "iVBORw0KGgo="}}
    assert request(app, "POST", "/api/v1/payments", json=body).status_code == 403
    assert request(app, "POST", "/api/v1/payments", json={**body, "turnstile_token": "t"}).status_code == 403


def test_the_waiting_list_needs_a_token_when_the_check_is_on():
    from test_admin import request

    from learning_api.main import create_app

    app = create_app(replace(ON, waitlist_enabled=True, rate_limits_enabled=False,
                             abuse_hash_secret="synthetic-payment-secret-with-32-characters"))
    body = {"who": "parent", "name": "Ibu Sari", "whatsapp": "+6281234567890", "grade": "sd6", "early": False,
            "consentVersion": "2026-12-05", "lang": "id"}
    response = request(app, "POST", "/api/v1/waitlist", json=body)
    assert response.status_code == 403, response.text
