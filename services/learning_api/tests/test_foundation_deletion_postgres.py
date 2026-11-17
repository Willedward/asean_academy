"""Compatibility and fail-closed erasure across optional foundation migrations."""

from __future__ import annotations

import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from test_fake_payment_contracts import offer_source

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.admin_repository import BetaOperationsError
from learning_api.config import REQUIRED_SCHEMA_REVISION
from learning_api.identity import AuthenticatedLearner
from learning_api.payment_contracts import TestOffer
from learning_api.payment_repository import FakePaymentRepository

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


@pytest.fixture
def database(request):
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "foundation_deletion_" + uuid4().hex
    url = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        with psycopg.connect(url, autocommit=True) as connection:
            connection.execute(helper)
            for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                cutoff = {"previous": "202611040054", "floor": REQUIRED_SCHEMA_REVISION}.get(
                    request.param
                )
                if cutoff is not None and migration.name[:12] > cutoff:
                    break
                connection.execute(migration.read_text())
            people = [uuid4() for _ in range(3)]
            for index, person in enumerate(people):
                email = f"synthetic-{person}@example.test"
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)", (person, email)
                )
                connection.execute(
                    "insert into profiles(id,email,display_name,role) values(%s,%s,%s,%s)",
                    (person, email, "Synthetic", "academic_admin" if index == 2 else "student"),
                )
        yield url, people
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


@pytest.mark.parametrize("database", ["floor", "previous"], indirect=True)
def test_erasure_remains_compatible_before_optional_foundations(database):
    url, (learner, _, admin) = database
    repository = PostgresAccountDeletionRepository(url, "synthetic-erasure-secret-32-characters")
    preview = repository.preview(learner)
    assert preview["counts"]["gat_sessions"] == preview["counts"]["engagement_xp_events"] == 0
    assert preview["counts"]["payment_test_orders"] == 0
    result = repository.execute(
        AuthenticatedLearner(str(admin), "academic_admin"),
        learner,
        preview_token=preview["preview_token"],
        confirmation_email=preview["email"],
        reason="Synthetic erasure compatibility check.",
        request_id="old-schema-erasure",
    )
    assert result["deleted"]


@pytest.mark.parametrize("database", ["current"], indirect=True)
@pytest.mark.parametrize("target", [0, 1])
def test_test_payment_records_block_both_payer_and_learner_erasure_atomically(database, target):
    url, people = database
    payments = FakePaymentRepository(url, allow_development=True)
    payments.register_offer(TestOffer.model_validate(offer_source()))
    payments.create_order(
        str(people[0]), str(people[1]), offer_key="synthetic-pass-v1", idempotency_key="one-order"
    )
    repository = PostgresAccountDeletionRepository(url, "synthetic-erasure-secret-32-characters")
    preview = repository.preview(people[target])
    assert preview["counts"]["payment_test_payer_orders"] == (1 if target == 0 else 0)
    assert preview["counts"]["payment_test_orders"] == (1 if target == 1 else 0)
    with pytest.raises(BetaOperationsError) as blocked:
        repository.execute(
            AuthenticatedLearner(str(people[2]), "academic_admin"),
            people[target],
            preview_token=preview["preview_token"],
            confirmation_email=preview["email"],
            reason="Synthetic erasure blocked-record check.",
            request_id="blocked-erasure",
        )
    assert blocked.value.code == "deletion_payment_records_present"
    with psycopg.connect(url) as connection:
        assert connection.execute("select count(*) from auth.users").fetchone()[0] == 3
        assert connection.execute("select count(*) from payment_test_orders").fetchone()[0] == 1
        assert (
            connection.execute("select count(*) from account_deletion_records").fetchone()[0] == 0
        )
