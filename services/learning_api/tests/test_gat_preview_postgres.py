"""Actual HTTP + PostgreSQL ownership, replay, expiry and fixture-integrity journeys."""

import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter
from test_admin_analytics import request
from test_gat_preview import BASE, LEARNER, OTHER, application

from learning_api.gat_test_fixture import synthetic_source

pytestmark = pytest.mark.postgres
ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture
def database():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires a disposable PostgreSQL server")
    name = "gat_preview_test_" + uuid4().hex
    url = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        with psycopg.connect(url, autocommit=True) as connection:
            connection.execute(helper)
            connection.execute(
                (
                    ROOT / "supabase/migrations/202611160055_gat_assessment_foundation.sql"
                ).read_text()
            )
            connection.execute("insert into auth.users(id) values(%s),(%s)", (LEARNER, OTHER))
            GatImporter(connection).import_all(GatCatalogue.model_validate(synthetic_source()))
        yield url, application(url)
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


def start(app, purpose="baseline"):
    response = request(
        app,
        "POST",
        BASE + "/sessions",
        "learner",
        json={"form_key": f"gat-form-{purpose}"},
        headers={"Idempotency-Key": "start"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def save(app, sid, choice="B", revision=0, key="save", token="learner"):
    return request(
        app,
        "PUT",
        BASE + f"/sessions/{sid}/responses/1",
        token,
        json={"choice": choice, "expected_revision": revision},
        headers={"Idempotency-Key": key},
    )


def test_http_resume_replay_conflicts_isolation_and_result(database):
    _, app = database
    assert request(app, "GET", BASE + "/forms", "learner").status_code == 200
    initial = start(app)
    sid = initial["session_id"]
    assert start(app)["session_id"] == sid
    for field in ("correct_choice", "explanation", "provenance"):
        assert field not in str(initial)
    for method, suffix in [("GET", ""), ("POST", "/submit")]:
        assert request(app, method, BASE + f"/sessions/{sid}" + suffix, "other").status_code == 404
    assert save(app, sid, token="other").status_code == 404
    assert request(app, "GET", BASE + "/progress", "other").json()["sessions"] == []
    receipt = save(app, sid)
    assert receipt.status_code == 200 and save(app, sid).json() == receipt.json()
    assert save(app, sid, choice="A").json()["error"]["code"] == "gat_idempotency_conflict"
    assert save(app, sid, key="stale").json()["error"]["code"] == "gat_response_conflict"
    assert save(app, sid, revision=1, choice="Z", key="invalid").status_code == 422
    resumed = request(app, "GET", BASE + f"/sessions/{sid}", "learner").json()
    assert resumed["response_revision"] == 1 and resumed["items"][0]["saved_choice"] == "B"
    result = request(app, "POST", BASE + f"/sessions/{sid}/submit", "learner")
    assert result.status_code == 200 and result.json()["score"] == 1
    assert result.json()["unanswered"] == 1
    assert request(app, "POST", BASE + f"/sessions/{sid}/submit", "learner").json() == result.json()
    assert save(app, sid).json() == receipt.json()
    assert (
        save(app, sid, revision=1, key="after").json()["error"]["code"] == "gat_session_submitted"
    )


def test_expired_session_can_resume_and_submit_only_prior_saves(database):
    url, app = database
    sid = start(app)["session_id"]
    assert save(app, sid).status_code == 200
    with psycopg.connect(url) as connection:
        connection.execute(
            "update gat_sessions set started_at=now()-interval '20 minutes', deadline_at=now()-interval '1 minute' where id=%s",
            (sid,),
        )
    assert request(app, "GET", BASE + f"/sessions/{sid}", "learner").json()["expired"]
    assert save(app, sid, revision=1, key="late").json()["error"]["code"] == "gat_session_expired"
    result = request(app, "POST", BASE + f"/sessions/{sid}/submit", "learner").json()
    assert result["timed_out"] and result["score"] == 1


@pytest.mark.parametrize(
    "mutation",
    [
        "update gat_question_versions set payload=jsonb_set(payload,'{prompt}', '\"Unreviewed real content\"')",
        "update gat_question_versions set is_current=false",
        "delete from gat_form_items where position=1",
        "alter table gat_save_keys rename to gat_save_keys_missing",
    ],
)
def test_inventory_and_schema_drift_fail_closed(database, mutation):
    url, app = database
    with psycopg.connect(url) as connection:
        # Simulate privileged corruption; ordinary writes remain protected by immutable triggers.
        connection.execute("set local session_replication_role = replica")
        connection.execute(mutation)
    response = request(app, "GET", BASE + "/forms", "learner")
    assert response.status_code == 503 and "Unreviewed" not in response.text


def test_empty_inventory_is_unavailable_not_a_released_empty_list(database):
    url, app = database
    with psycopg.connect(url) as connection:
        connection.execute(
            "truncate gat_form_items, gat_form_versions, gat_question_versions cascade"
        )
    assert request(app, "GET", BASE + "/forms", "learner").status_code == 503
