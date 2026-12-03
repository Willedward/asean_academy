"""Populated restore, replay/worker restart and diagnostic privacy on disposable data."""

from __future__ import annotations

import json
import sys
from datetime import UTC
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from test_engagement_delivery_postgres import context as context
from test_engagement_delivery_postgres import maths
from test_engagement_delivery_postgres import source as source
from test_essay_fake_worker_postgres import enqueue
from test_foundation_journeys_postgres import (
    test_synthetic_paid_learning_worker_and_league_journey_preserves_release_boundaries as seed_journey,
)

from learning_api.engagement_delivery import EngagementDeliveryRepository
from learning_api.engagement_repository import EngagementRepository
from learning_api.english_essay_fake_worker import FAKE_MODEL, FAKE_PROVIDER, run_fake_batch
from learning_api.english_essay_provider_repository import (
    PostgresEnglishEssayProviderFeedbackRepository,
)
from learning_api.english_essay_repository import PostgresEnglishEssayRepository
from learning_api.fake_payment_gateway import FakePaymentGateway
from learning_api.gat_assessment import GatAssessmentRepository
from learning_api.payment_contracts import FakePaymentEvent
from learning_api.payment_repository import FakePaymentRepository
from learning_api.recovery_diagnostics import recovery_status

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
import backup_restore_drill as recovery  # noqa: E402

pytestmark = pytest.mark.postgres


@pytest.fixture
def restore_db(context):
    url = context[0]
    name = "recovery_target_" + uuid4().hex
    with psycopg.connect(url, autocommit=True) as connection:
        connection.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    target = make_conninfo(url, dbname=name)
    try:
        yield target
    finally:
        with psycopg.connect(url, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


def test_populated_restore_preserves_new_foundations_and_restart_semantics(
    context, restore_db, tmp_path
):
    seed_journey(context, tmp_path)
    url, people, _, _, catalogue = context
    learner = people[0]
    reward_learner = people[1]
    context[3].configure_account(reward_learner, enabled=True)
    maths(context, learner=reward_learner)  # A first completion remains pending at backup time.
    repository, attempt, essay_service, _, _ = enqueue(
        url
    )  # Separate synthetic learner and stranded lease.
    claimed = repository.claim_next(
        provider_name=FAKE_PROVIDER, model_name=FAKE_MODEL, worker_id="crashed-fixture"
    )
    assert claimed
    with psycopg.connect(url) as connection:
        connection.execute(
            "update english_essay_provider_feedback_attempts set lease_expires_at=clock_timestamp()-interval '1 second' where id=%s",
            (claimed["attempt_id"],),
        )
        connection.execute(
            "create table recovery_future_table(id bigserial primary key, body text)"
        )
        connection.execute(
            "insert into recovery_future_table(body) values('private@example.test | private essay 🐦')"
        )
        before_xp = connection.execute("select count(*) from engagement_xp_events").fetchone()[0]
    diagnostics = recovery_status(url, ROOT)
    assert diagnostics["read_only"] and diagnostics["status"] == "needs_attention"
    assert "private@example.test" not in json.dumps(diagnostics) and learner not in json.dumps(
        diagnostics
    )
    result = recovery.run_drill(url, restore_db)
    assert result["tables_verified"] > len(recovery.CRITICAL_TABLES)
    for table in (
        "english_objective_attempts",
        "english_essay_submissions",
        "english_essay_provider_feedback",
        "gat_responses",
        "engagement_memberships",
        "engagement_completion_outbox",
        "payment_test_events",
        "recovery_future_table",
    ):
        assert result["rows_verified"]["public." + table] > 0
    assert result["release_authorized"] is False
    assert "private@example.test" not in json.dumps(result)
    with psycopg.connect(restore_db) as connection:
        assert (
            connection.execute(
                "insert into recovery_future_table(body) values('after restore') returning id"
            ).fetchone()[0]
            == 2
        )
        session = connection.execute(
            "select id from gat_sessions where student_id=%s order by started_at desc limit 1",
            (learner,),
        ).fetchone()[0]
        assert not connection.execute(
            "select has_any_column_privilege('authenticated','english_diagnostic_attempts','SELECT')"
        ).fetchone()[0]
    gat = GatAssessmentRepository(restore_db, allow_draft_preview=True)
    assert gat.submit(learner, str(session))["score"] == 1
    assert not FakePaymentRepository(restore_db, allow_development=True).has_test_access(
        learner, "maths"
    )
    with psycopg.connect(restore_db) as connection:
        paid = connection.execute("""select jsonb_build_object('event_id',e.event_id,
            'order_id',e.order_id,'provider_reference',o.provider_reference,'amount_idr',o.amount_idr,
            'currency',o.currency,'state',e.reported_state,'occurred_at',e.occurred_at)
            from payment_test_events e join payment_test_orders o on o.id=e.order_id
            where e.event_id='journey-paid'""").fetchone()[0]
    gateway = FakePaymentGateway(b"synthetic-journey-secret" * 2)
    payments = FakePaymentRepository(restore_db, allow_development=True)
    paid = FakePaymentEvent.model_validate(paid)
    # The original synthetic notification used UTC; preserve its exact signed bytes.
    paid = paid.model_copy(update={"occurred_at": paid.occurred_at.astimezone(UTC)})
    assert payments.receive(gateway, *gateway.sign(paid))["replayed"]
    assert not payments.has_test_access(learner, "maths")  # A paid replay cannot undo the refund.
    assert (
        PostgresEnglishEssayRepository(restore_db).feedback_report(
            essay_service.learner_id, attempt["submission_id"]
        )["feedback"]
        is None
    )
    restarted = EngagementDeliveryRepository(restore_db, catalogue)
    # Application/worker rollback pauses processing, preserving the persisted queue.
    restarted.configure_account(reward_learner, enabled=False)
    assert restarted.drain()["delivered"] == 0
    restarted.configure_account(reward_learner, enabled=True)
    assert restarted.drain()["delivered"] == 1
    assert restarted.drain()["delivered"] == 0
    with psycopg.connect(restore_db) as connection:
        assert (
            connection.execute("select count(*) from engagement_xp_events").fetchone()[0]
            == before_xp + 1
        )
    worker = PostgresEnglishEssayProviderFeedbackRepository(restore_db)
    assert run_fake_batch(worker)["recovered"] == 1
    assert run_fake_batch(worker)["claimed"] == 0
    assert EngagementRepository(restore_db).progress(learner)["total_xp"] >= 20
    restored_context = (restore_db, people, context[2], restarted, catalogue)
    _, repeat_session = maths(restored_context, learner=reward_learner)
    with psycopg.connect(restore_db) as connection:
        assert (
            connection.execute(
                "select status from engagement_completion_outbox where source_id=%s",
                (repeat_session["session_id"],),
            ).fetchone()[0]
            == "pending"
        )
    # Capture runs after restore, but the canonical lesson reward already exists.
    assert restarted.drain()["replayed"] == 1
    assert restarted.drain()["delivered"] == 0
    with psycopg.connect(restore_db) as connection:
        assert (
            connection.execute("select count(*) from engagement_xp_events").fetchone()[0]
            == before_xp + 1
        )


def test_snapshot_is_consistent_when_source_rows_change_after_export(
    context, restore_db, monkeypatch
):
    url = context[0]
    with psycopg.connect(url) as connection:
        connection.execute("create table recovery_snapshot_fixture(body text)")
        connection.execute("insert into recovery_snapshot_fixture values('snapshot row')")
    original = recovery._run

    def during_dump(command, **kwargs):
        if command[0] == "pg_dump":
            with psycopg.connect(url) as connection:
                connection.execute("insert into recovery_snapshot_fixture values('later row')")
        return original(command, **kwargs)

    monkeypatch.setattr(recovery, "_run", during_dump)
    result = recovery.run_drill(url, restore_db)
    assert result["rows_verified"]["public.recovery_snapshot_fixture"] == 1
    with psycopg.connect(url) as connection:
        assert (
            connection.execute("select count(*) from recovery_snapshot_fixture").fetchone()[0] == 2
        )


def test_nonempty_target_is_rejected_before_any_dump(context, restore_db, monkeypatch):
    with psycopg.connect(restore_db) as connection:
        connection.execute("create view existing_target_view as select 1 as value")
    monkeypatch.setattr(recovery, "_run", lambda *_args, **_kwargs: pytest.fail("No dump allowed"))
    with pytest.raises(RuntimeError, match="empty disposable"):
        recovery.run_drill(context[0], restore_db)


@pytest.mark.parametrize("drift", ["data", "column_acl", "sequence"])
def test_restore_corruption_or_permission_drift_cannot_pass(
    context, restore_db, monkeypatch, drift
):
    with psycopg.connect(context[0]) as connection:
        connection.execute(
            "create table recovery_drift_fixture(id bigserial primary key, body text)"
        )
        connection.execute("insert into recovery_drift_fixture(body) values('private fixture')")
    original = recovery._run

    def corrupt(command, **kwargs):
        original(command, **kwargs)
        if command[0] == "pg_restore":
            with psycopg.connect(restore_db) as connection:
                if drift == "data":
                    connection.execute("update recovery_drift_fixture set body='changed'")
                elif drift == "column_acl":
                    connection.execute(
                        "grant select(body) on recovery_drift_fixture to authenticated"
                    )
                else:
                    connection.execute("select nextval('recovery_drift_fixture_id_seq')")

    monkeypatch.setattr(recovery, "_run", corrupt)
    with pytest.raises(RuntimeError, match="Restored"):
        recovery.run_drill(context[0], restore_db)


def test_missing_table_diagnostics_are_sanitized_and_other_sections_survive(context):
    with psycopg.connect(context[0]) as connection:
        connection.execute("alter table engagement_completion_outbox rename to unavailable_outbox")
    result = recovery_status(context[0], ROOT)
    checks = {c["id"]: c for c in result["checks"]}
    assert result["status"] == "blocked" and result["automatic_actions"] is False
    assert checks["completion_delivery"]["error_type"] == "UndefinedTable"
    assert checks["essay_queue"]["status"] == "pass"
