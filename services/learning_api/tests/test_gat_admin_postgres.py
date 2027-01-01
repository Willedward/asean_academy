"""Real inventory, ownership, private-data omission and exact GAT erasure snapshots."""

import copy
import json
from uuid import uuid4

import psycopg
import pytest
from psycopg.conninfo import make_conninfo
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter
from test_foundation_deletion_postgres import database as database
from test_gat_assessment import synthetic_source

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.admin_analytics_repository import PostgresAdminAnalyticsRepository
from learning_api.admin_repository import BetaOperationsError
from learning_api.gat_assessment import GatAssessmentRepository
from learning_api.identity import AuthenticatedLearner

pytestmark = pytest.mark.postgres
SECRET = "gat-admin-synthetic-deletion-secret-32-characters"


def seed(database):
    url, (learner, other, admin) = database
    with psycopg.connect(url) as connection:
        GatImporter(connection).import_all(GatCatalogue.model_validate(synthetic_source()))
    return (
        url,
        str(learner),
        str(other),
        str(admin),
        GatAssessmentRepository(url, allow_draft_preview=True),
    )


@pytest.mark.parametrize("database", ["current"], indirect=True)
def test_inventory_and_progress_are_read_only_private_and_owner_scoped(database):
    url, learner, other, _, gat = seed(database)
    first = gat.create_session(learner, "gat-form-baseline", "start")
    gat.save(
        learner,
        first["session_id"],
        position=1,
        choice="B",
        expected_revision=0,
        idempotency_key="save",
    )
    gat.submit(learner, first["session_id"])
    gat.create_session(learner, "gat-form-practice", "practice")
    gat.create_session(other, "gat-form-endline", "other")
    with psycopg.connect(url) as connection:
        connection.execute(
            "update gat_sessions set deadline_at=started_at+interval '1 second' where student_id=%s and purpose='practice'",
            (learner,),
        )
        connection.execute(
            "update gat_sessions set started_at=started_at-interval '2 seconds',deadline_at=deadline_at-interval '2 seconds' where student_id=%s and purpose='practice'",
            (learner,),
        )
    repository = PostgresAdminAnalyticsRepository(
        make_conninfo(url, options="-c default_transaction_read_only=on")
    )
    inventory = repository.gat_inventory()
    assert (
        inventory["available"] and inventory["draft_only"] and not inventory["release_authorized"]
    )
    assert len(inventory["inventory_fingerprint"]) == 64
    assert all(
        row["current_questions"] == 2
        and row["current_forms"] == 1
        and row["current_form_items"] == 2
        for row in inventory["purposes"]
    )
    assert repository.gat_inventory() == inventory
    progress = repository.gat_progress(learner)
    rows = {r["purpose"]: r for r in progress["purposes"]}
    assert set(rows) == {"practice", "baseline"}
    assert rows["baseline"]["sessions_submitted"] == rows["baseline"]["saved_responses"] == 1
    assert rows["practice"]["expired_unsubmitted"] == 1
    assert [r["purpose"] for r in repository.gat_progress(other)["purposes"]] == ["endline"]
    encoded = json.dumps([inventory, progress], default=str)
    for private in (
        "correct_choice",
        "Private synthetic explanation",
        "Synthetic baseline item",
        "choice_key",
        "result",
        "idempotency",
        "source_reference",
    ):
        assert private not in encoded
    assert "form_key" not in encoded  # Protected exposure metadata is unnecessary here.
    with pytest.raises(BetaOperationsError) as missing:
        repository.gat_progress(uuid4())
    assert missing.value.status == 404


@pytest.mark.parametrize("database", ["current"], indirect=True)
def test_inventory_fingerprint_tracks_current_and_historical_revision_identity(database):
    url, _, _, _, _ = seed(database)
    repo = PostgresAdminAnalyticsRepository(url)
    before = repo.gat_inventory()
    source = copy.deepcopy(synthetic_source())
    source["questions"][0]["revision"] = 2
    source["questions"][0]["prompt"] = "Changed synthetic practice item."
    source["forms"][0]["revision"] = 2
    source["forms"][0]["items"][0]["question_revision"] = 2
    with psycopg.connect(url) as connection:
        GatImporter(connection).import_all(GatCatalogue.model_validate(source))
    after = repo.gat_inventory()
    assert before["inventory_fingerprint"] != after["inventory_fingerprint"]
    practice = next(r for r in after["purposes"] if r["purpose"] == "practice")
    assert practice == {
        "purpose": "practice",
        "current_questions": 2,
        "question_revisions": 3,
        "current_forms": 1,
        "form_revisions": 2,
        "current_form_items": 2,
    }


@pytest.mark.parametrize("database", ["current"], indirect=True)
@pytest.mark.parametrize("mutation", ["save_same_count", "submit", "other_learner"])
def test_signed_deletion_snapshot_tracks_same_count_gat_changes(database, mutation):
    url, learner, other, admin, gat = seed(database)
    session = gat.create_session(learner, "gat-form-baseline", "start")
    gat.save(
        learner,
        session["session_id"],
        position=1,
        choice="A",
        expected_revision=0,
        idempotency_key="first",
    )
    deletions = PostgresAccountDeletionRepository(url, SECRET)
    preview = deletions.preview(learner)
    assert {
        k: preview["counts"][k]
        for k in ("gat_sessions", "gat_session_keys", "gat_responses", "gat_save_keys")
    } == {"gat_sessions": 1, "gat_session_keys": 1, "gat_responses": 1, "gat_save_keys": 1}
    if mutation == "save_same_count":
        # Direct update isolates the old count-only blind spot; normal saves additionally add replay rows.
        with psycopg.connect(url) as connection:
            connection.execute(
                "update gat_responses set choice_key='B' where session_id=%s",
                (session["session_id"],),
            )
    elif mutation == "submit":
        gat.submit(learner, session["session_id"])
    else:
        gat.create_session(other, "gat-form-baseline", "other-start")
    arguments = dict(
        preview_token=preview["preview_token"],
        confirmation_email=preview["email"],
        reason="Synthetic GAT erasure regression.",
        request_id="gat-erasure",
    )
    actor = AuthenticatedLearner(admin, "academic_admin")
    if mutation != "other_learner":
        with pytest.raises(BetaOperationsError) as stale:
            deletions.execute(actor, learner, **arguments)
        assert stale.value.code == "deletion_preview_stale"
        fresh = deletions.preview(learner)
        arguments["preview_token"] = fresh["preview_token"]
    assert deletions.execute(actor, learner, **arguments)["deleted"]
    with psycopg.connect(url) as connection:
        assert (
            connection.execute(
                "select count(*) from gat_sessions where student_id=%s", (learner,)
            ).fetchone()[0]
            == 0
        )
        assert connection.execute("select count(*) from gat_responses").fetchone()[0] == 0
        assert connection.execute("select count(*) from gat_save_keys").fetchone()[0] == 0
        assert connection.execute("select count(*) from gat_form_versions").fetchone()[0] == 3
        assert connection.execute("select count(*) from gat_question_versions").fetchone()[0] == 6
        assert (
            connection.execute("select count(*) from auth.users where id=%s", (other,)).fetchone()[
                0
            ]
            == 1
        )


@pytest.mark.parametrize("database", ["previous"], indirect=True)
def test_pre_gat_host_reports_unavailable_and_deletion_still_works(database):
    url, (learner, _, _) = database
    repo = PostgresAdminAnalyticsRepository(url)
    assert repo.gat_inventory()["available"] is False
    assert repo.gat_progress(learner)["available"] is False
    assert (
        PostgresAccountDeletionRepository(url, SECRET).preview(learner)["counts"]["gat_sessions"]
        == 0
    )


@pytest.mark.parametrize("database", ["current"], indirect=True)
def test_filtered_snapshot_and_client_table_access_are_denied(database):
    url, learner, _, _, gat = seed(database)
    gat.create_session(learner, "gat-form-baseline", "start")
    with psycopg.connect(url) as connection:
        connection.execute(
            "grant select on gat_question_versions,gat_form_versions,gat_form_items,gat_sessions,gat_session_keys,gat_responses,gat_save_keys to authenticated"
        )
    repo = PostgresAdminAnalyticsRepository(make_conninfo(url, options="-c role=authenticated"))
    with pytest.raises(BetaOperationsError) as filtered:
        repo.gat_inventory()
    assert filtered.value.code == "gat_snapshot_filtered"
    with psycopg.connect(url) as connection:
        connection.execute("set local role anon")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute("select * from gat_question_versions")


@pytest.mark.parametrize("database", ["current"], indirect=True)
def test_real_profile_roles_gate_inventory_activity_and_erasure_preview(database):
    from pathlib import Path

    from test_admin_analytics import request

    from learning_api.config import Settings
    from learning_api.identity import StaticTokenVerifier
    from learning_api.main import create_app

    url, learner, other, academic, gat = seed(database)
    content = str(uuid4())
    with psycopg.connect(url) as connection:
        connection.execute(
            "insert into auth.users(id,email) values(%s,'content@example.test')", (content,)
        )
        connection.execute(
            "insert into profiles(id,email,role) values(%s,'content@example.test','content_admin')",
            (content,),
        )
    gat.create_session(learner, "gat-form-baseline", "start")
    app = create_app(
        Settings(
            environment="test",
            log_level="INFO",
            repository_root=Path(__file__).resolve().parents[3],
            database_url=url,
            cors_origins=("http://localhost:3000",),
            allow_draft_content=True,
            development_learner_id=None,
            rate_limits_enabled=False,
            abuse_hash_secret=SECRET,
        ),
        token_verifier=StaticTokenVerifier(
            {
                "content": AuthenticatedLearner(content, "authenticated"),
                "academic": AuthenticatedLearner(academic, "authenticated"),
                "forged": AuthenticatedLearner(other, "academic_admin"),
            }
        ),
    )
    progress_path = f"/api/v1/admin/students/{learner}/gat-progress"
    # A student's GAT activity is for academic admins only (security audit M1, Jan 2027).
    assert request(app, "GET", progress_path, "content").status_code == 403
    for path in ("/api/v1/admin/gat/inventory", progress_path):
        for token in ("content", "academic") if path != progress_path else ("academic",):
            response = request(app, "GET", path, token)
            assert response.status_code == 200, response.text
            assert response.headers["cache-control"] == "private, no-store"
            assert "correct_choice" not in response.text and "explanation" not in response.text
        assert request(app, "GET", path, "forged").status_code == 403
    preview_path = f"/api/v1/admin/students/{learner}/deletion/preview"
    assert request(app, "POST", preview_path, "content").status_code == 403
    assert request(app, "POST", preview_path, "forged").status_code == 403
    preview = request(app, "POST", preview_path, "academic")
    assert preview.status_code == 200, preview.text
    assert preview.json()["counts"]["gat_sessions"] == 1
    assert preview.headers["cache-control"] == "private, no-store"
    with psycopg.connect(url) as connection:
        connection.execute("update profiles set role='student' where id=%s", (content,))
    assert request(app, "GET", "/api/v1/admin/gat/inventory", "content").status_code == 403


@pytest.mark.parametrize("database", ["current"], indirect=True)
def test_partial_gat_schema_blocks_inventory_and_signed_deletion_preview(database):
    url, (learner, _, _) = database
    with psycopg.connect(url) as connection:
        connection.execute("alter table gat_save_keys rename to synthetic_missing_gat_save_keys")
    for action in (
        lambda: PostgresAdminAnalyticsRepository(url).gat_inventory(),
        lambda: PostgresAccountDeletionRepository(url, SECRET).preview(learner),
    ):
        with pytest.raises(BetaOperationsError) as incomplete:
            action()
        assert incomplete.value.code == "gat_schema_incomplete"
