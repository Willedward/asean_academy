"""Database-backed actors, protected previews and CLI-only reporting access boundaries."""

import copy
import csv
import io
import json
import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from psycopg.types.json import Jsonb
from test_admin import request
from test_ai_cost_report_postgres import tutor_session
from test_essay_fake_worker_postgres import enqueue
from test_launch_readiness_postgres import catalogue as catalogue
from test_launch_readiness_postgres import clean_template as clean_template
from test_launch_readiness_postgres import database as database

from learning_api.ai_cost_report import extract_report, facts_csv
from learning_api.config import Settings
from learning_api.content_review import catalogue_review_items
from learning_api.english_essay_fake_worker import run_fake_batch
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app
from learning_api.tutor_repository import PostgresTutorRepository, TutorLimits, UsageActual

pytestmark = pytest.mark.postgres
ROOT = Path(__file__).resolve().parents[3]
KINDS = ("english_assessment_form", "english_essay_prompt", "english_essay_rubric")
PRIVATE = "PRIVATE-REVIEW-REPORT-CANARY"


def application(url, catalogue):
    actors = {
        role: str(uuid4()) for role in ("student", "content_admin", "academic_admin", "no_profile")
    }
    with psycopg.connect(url) as connection:
        for role, actor in actors.items():
            connection.execute(
                "insert into auth.users(id,email) values(%s,%s)",
                (actor, f"{PRIVATE.lower()}-{role}@example.test"),
            )
            if role != "no_profile":
                connection.execute(
                    "insert into profiles(id,email,display_name,role) values(%s,%s,%s,%s)",
                    (actor, f"{PRIVATE.lower()}-{role}@example.test", PRIVATE, role),
                )
    # Token claims deliberately disagree with the database profile.
    verifier = StaticTokenVerifier(
        {
            role: AuthenticatedLearner(
                actor, "student" if role == "academic_admin" else "academic_admin"
            )
            for role, actor in actors.items()
        }
    )
    app = create_app(
        Settings(
            environment="test",
            cors_origins=(),
            log_level="ERROR",
            database_url=url,
            allow_draft_content=False,
            rate_limits_enabled=False,
        ),
        token_verifier=verifier,
    )
    app.state.course_catalogue = catalogue
    return app, actors


def keys(value):
    if isinstance(value, dict):
        return set(value).union(*(keys(child) for child in value.values()))
    if isinstance(value, list):
        return set().union(*(keys(child) for child in value))
    return set()


@pytest.mark.parametrize("kind", KINDS)
def test_new_review_kinds_enforce_database_roles_for_single_bulk_and_lifecycle(
    database, catalogue, kind
):
    clone = copy.copy(catalogue)
    clone.english_review_report = copy.deepcopy(catalogue.english_review_report)
    # A changed source is a new snapshot; do not inherit derived review items.
    clone.__dict__.pop("review_items", None)
    clone.english_review_report.exam_profile.source_refs = [PRIVATE]
    for form in clone.english_review_report.forms:
        form.source_refs = [PRIVATE]
    for model in [
        *clone.english_review_report.essay_prompts,
        *clone.english_review_report.essay_rubrics,
    ]:
        model.provenance.review_notes = PRIVATE
    app, actors = application(database, clone)
    item = next(i for i in catalogue_review_items(clone) if i.kind == kind)
    identity = dict(
        source_revision=item.revision,
        source_content_sha256=item.source_hash,
        review_fingerprint=item.fingerprint,
    )
    selection = dict(
        scope="unit",
        scope_key=item.unit_key,
        targets=[dict(content_kind=kind, stable_key=item.stable_key, **identity)],
    )
    decision = dict(
        **identity,
        dimension="editorial",
        decision="changes_requested",
        notes="Synthetic corrections-only security test.",
    )
    bulk = dict(
        **selection,
        dimension="editorial",
        decision="changes_requested",
        notes=decision["notes"],
        confirmed=True,
    )
    base = f"/api/v1/admin/content/{kind}/{item.stable_key}"
    endpoints = [
        ("GET", f"/api/v1/admin/content?kind={kind}", None),
        ("GET", f"/api/v1/admin/content/corrections?kind={kind}", None),
        ("GET", base + "/preview", None),
        ("GET", base + "/review-preview", None),
        ("POST", "/api/v1/admin/content/bulk-review-preview", selection),
        ("POST", base + "/reviews", decision),
        ("POST", "/api/v1/admin/content/bulk-reviews", bulk),
        (
            "POST",
            base + "/lifecycle-requests",
            dict(**identity, action="publish", reason=decision["notes"]),
        ),
    ]
    for actor, status in (
        (None, 401),
        ("invalid-token", 401),
        ("student", 403),
        ("no_profile", 403),
    ):
        for method, path, body in endpoints:
            result = request(app, method, path, actor, **({"json": body} if body else {}))
            assert result.status_code == status, (kind, method, path, actor, result.text)
            assert PRIVATE not in result.text
            assert result.headers["cache-control"] == "private, no-store"
    with psycopg.connect(database) as connection:
        assert connection.execute("select count(*) from content_review_records").fetchone()[0] == 0
        assert (
            connection.execute("select count(*) from content_lifecycle_requests").fetchone()[0] == 0
        )
    for actor in ("content_admin", "academic_admin"):
        for method, path, body in endpoints[:5]:
            result = request(app, method, path, actor, **({"json": body} if body else {}))
            assert result.status_code == 200, result.text
        protected = request(app, "GET", base + "/review-preview", actor).json()["review_content"]
        assert PRIVATE in json.dumps(protected) and protected["review_dependencies"]
        public = request(app, "GET", base + "/preview", actor).json()["public_content"]
        assert PRIVATE not in json.dumps(public)
        assert not keys(public) & {
            "provenance",
            "source_refs",
            "review_dependencies",
            "question_keys",
            "correct_key",
            "correct_keys",
            "answer",
            "answers",
            "accepted_answers",
            "checker",
            "rationale",
        }
        for dimension in ("editorial", "english"):
            expected = 403 if actor == "content_admin" and dimension == "english" else 201
            for path, body in (
                (base + "/reviews", {**decision, "dimension": dimension}),
                ("/api/v1/admin/content/bulk-reviews", {**bulk, "dimension": dimension}),
            ):
                result = request(app, "POST", path, actor, json=body)
                assert result.status_code == expected, result.text
        lifecycle = request(
            app,
            "POST",
            base + "/lifecycle-requests",
            actor,
            json=dict(**identity, action="publish", reason=decision["notes"]),
        )
        assert lifecycle.status_code == (403 if actor == "content_admin" else 409)
    # Revoking the database role denies the still-valid token on its very next call.
    with psycopg.connect(database) as connection:
        connection.execute(
            "update profiles set role='student' where id=%s", (actors["academic_admin"],)
        )
        before = connection.execute("select count(*) from content_review_records").fetchone()[0]
    for method, path, body in endpoints:
        result = request(app, method, path, "academic_admin", **({"json": body} if body else {}))
        assert result.status_code == 403
    with psycopg.connect(database) as connection:
        assert (
            connection.execute("select count(*) from content_review_records").fetchone()[0]
            == before
        )
        assert (
            connection.execute(
                "select count(*) from content_review_records where decision='approved'"
            ).fetchone()[0]
            == 0
        )
        assert (
            connection.execute("select count(*) from content_lifecycle_requests").fetchone()[0] == 0
        )


def test_raw_review_tables_have_no_browser_grants_even_for_staff_profile_claims(database):
    with psycopg.connect(database) as connection:
        for role in ("anon", "authenticated"):
            for table in ("content_review_records", "content_lifecycle_requests"):
                for privilege in ("SELECT", "INSERT", "UPDATE", "DELETE"):
                    assert not connection.execute(
                        "select has_table_privilege(%s,%s,%s)", (role, table, privilege)
                    ).fetchone()[0]
                with connection.transaction():
                    connection.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
                    connection.execute(
                        "select set_config('request.jwt.claim.role','academic_admin',true)"
                    )
                    with pytest.raises(psycopg.errors.InsufficientPrivilege):
                        with connection.transaction():
                            connection.execute(
                                sql.SQL("select * from {} limit 1").format(sql.Identifier(table))
                            )


def test_reporting_omits_contact_content_and_raw_receipts_and_denies_browser_database_roles(
    database, tmp_path
):
    learner, session = tutor_session(database)
    tutor = PostgresTutorRepository(database)
    limits = TutorLimits(20, 100000, 1000000, 10000000, 5000, 500, 10000)
    reservation = tutor.reserve(learner, session, limits, request_id="privacy-reserve")
    tutor.reconcile(reservation, UsageActual(20, 10, 100), limits, request_id="privacy-settle")
    tutor.append_message(
        session,
        role="assistant",
        mode="socratic_prompt",
        content={"blocks": [{"type": "text", "text": PRIVATE}]},
        model_name="synthetic",
        prompt_version="fixture-v1",
    )
    essays, _, _, _, _ = enqueue(database)
    assert run_fake_batch(essays)["succeeded"] == 1
    with psycopg.connect(database) as connection:
        connection.execute(
            "update tutor_sessions set model_policy_version=%s where id=%s", ("＝1+1", session)
        )
        connection.execute(
            "update auth.users set email=%s where id=%s", (f"{PRIVATE}@example.test", learner)
        )
        connection.execute(
            """insert into tutor_usage_events(reservation_id,student_id,tutor_session_id,event_type,request_id,usage)
                              values(%s,%s,%s,'reconciled','privacy-raw-receipt',%s)""",
            (
                reservation.reservation_id,
                learner,
                session,
                Jsonb(
                    {
                        "cost_micros_sgd": 100,
                        "raw_provider_response": PRIVATE,
                        "authorization": PRIVATE,
                    }
                ),
            ),
        )
    from datetime import datetime
    from zoneinfo import ZoneInfo

    month = datetime.now(ZoneInfo("Asia/Jakarta")).strftime("%Y-%m")
    result = extract_report(
        database, namespace="privacy-disposable-v1", environment="test", month=month
    )
    assert len(result["facts"]) == 2
    encoded = json.dumps(result)
    assert PRIVATE not in encoded and "private test data" not in encoded
    assert not keys(result) & {
        "email",
        "body",
        "content",
        "raw_provider_response",
        "authorization",
        "password",
        "request_id",
    }
    assert PRIVATE not in facts_csv(result)
    exported = list(csv.DictReader(io.StringIO(facts_csv(result))))
    assert next(row for row in exported if row["feature"] == "tutor")["policy_version"] == "'＝1+1"
    assert (
        next(row for row in result["facts"] if row["feature"] == "tutor")["policy_version"]
        == "＝1+1"
    )
    # Reports intentionally retain internal learner IDs inside private artifacts only.
    assert learner in encoded
    for role in ("anon", "authenticated"):
        target = make_conninfo(database, options=f"-c role={role}")
        output = tmp_path / role
        process = subprocess.run(
            [
                sys.executable,
                str(ROOT / "services/learning_api/scripts/ai_cost_report.py"),
                "--test-mode",
                "--database-env",
                "PRIVATE_REPORT_DATABASE",
                "--source-namespace",
                "privacy-fixture",
                "--environment",
                "test",
                "--month",
                month,
                "--output-dir",
                str(output),
            ],
            cwd=ROOT,
            env={**os.environ, "PRIVATE_REPORT_DATABASE": target},
            capture_output=True,
            text=True,
        )
        assert process.returncode == 2 and json.loads(process.stdout)["status"] == "blocked"
        assert (
            PRIVATE not in process.stdout + process.stderr
            and learner not in process.stdout + process.stderr
        )
        assert not output.exists()
