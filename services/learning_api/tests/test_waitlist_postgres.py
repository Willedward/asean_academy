"""The public waiting list: honeypot, duplicates, limits, consent and withdrawal."""

from __future__ import annotations

import os
from uuid import uuid4

import psycopg
import pytest
from test_admin import request as admin_request

from learning_api.config import Settings
from learning_api.main import create_app


def _app(url, **overrides):
    values = {"rate_limits_enabled": False, "waitlist_enabled": True, "waitlist_early_capacity": 1, **overrides}
    settings = Settings(environment="test", cors_origins=(), log_level="INFO", database_url=url, **values)
    return create_app(settings)


def _join(app, **changes):
    body = {"who": "parent", "name": "  Ibu   Sari ", "whatsapp": "+62 812-3456-7890", "grade": "smp7", "early": True,
            "consentVersion": "2026-12-05", "consentAt": "2026-12-05T09:00:00Z", "lang": "id", "website": "", **changes}
    return admin_request(app, "POST", "/api/v1/waitlist", None, json=body)


@pytest.mark.postgres
def test_sign_up_rules():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(url) as connection:
        connection.execute("truncate waitlist_entries cascade")
    app = _app(url)
    assert admin_request(_app(url, waitlist_enabled=False), "POST", "/api/v1/waitlist", None,
                         json={}).status_code in {404, 422}
    assert _join(app).json() == {"status": "joined"}
    assert _join(app, whatsapp="+6281234567890").json() == {"status": "already"}
    assert _join(app, whatsapp="+6281200000001").json() == {"status": "full"}  # Early capacity is 1.
    assert _join(app, whatsapp="+6281200000002", website="spam").json() == {"status": "joined"}
    assert _join(app, whatsapp="+6281200000003", consentVersion="1999-01-01").status_code == 409
    assert _join(app, whatsapp="0812").status_code == 422
    with psycopg.connect(url) as connection:
        rows = connection.execute(
            "select parent_name, whatsapp_e164, (select count(*) from waitlist_consent_events c where c.entry_id = e.id) "
            "from waitlist_entries e order by created_at").fetchall()
    assert rows == [("Ibu Sari", "+6281234567890", 1), ("Ibu Sari", "+6281200000001", 1)]


@pytest.mark.postgres
def test_withdrawal_erases_contact_details_and_frees_the_number():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(url) as connection:
        connection.execute("truncate waitlist_entries cascade")
    app = _app(url)
    number = f"+6281{uuid4().int % 10**9:09d}"
    assert _join(app, whatsapp=number).json()["status"] == "joined"
    with psycopg.connect(url) as connection:
        entry = connection.execute("select id from waitlist_entries").fetchone()[0]
        connection.execute("update waitlist_entries set status = 'withdrawn', whatsapp_e164 = null, parent_name = null")
        assert connection.execute(
            "select whatsapp_e164, parent_name from waitlist_entries where id = %s", (entry,)).fetchone() == (None, None)
    with psycopg.connect(url) as connection, pytest.raises(psycopg.errors.CheckViolation):
        connection.execute("update waitlist_entries set status = 'queued'")  # Details can't come back.
    assert _join(app, whatsapp=number).json()["status"] == "joined"


@pytest.mark.postgres
def test_details_are_erased_after_twelve_months():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable database")
    with psycopg.connect(url) as connection:
        connection.execute("truncate waitlist_entries cascade")
    app = _app(url)
    assert _join(app, early=False, whatsapp="+6281200000010").json()["status"] == "joined"
    assert _join(app, early=False, whatsapp="+6281200000011").json()["status"] == "joined"
    with psycopg.connect(url) as connection:
        connection.execute("update waitlist_entries set created_at = now() - interval '366 days' "
                           "where whatsapp_e164 = '+6281200000010'")
    assert _join(app, early=False, whatsapp="+6281200000012").json()["status"] == "joined"  # Any sign-up tidies the list.
    with psycopg.connect(url) as connection:
        rows = dict(connection.execute("select whatsapp_sha256, status from waitlist_entries "
                                       "where parent_name is null").fetchall())
    assert list(rows.values()) == ["withdrawn"]
