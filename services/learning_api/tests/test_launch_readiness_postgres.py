"""Actual read-only snapshots, permission drift, review gaps and candidate imports."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.catalogue_repository import CatalogueImporter
from question_bank.course_repository import CourseImporter
from question_bank.diagnostic_plan import validate_diagnostic_plan
from question_bank.diagnostic_repository import DiagnosticFormImporter
from question_bank.english_repository import EnglishObjectiveImporter

from learning_api.course_catalogue import CourseCatalogue
from learning_api.launch_readiness_adapters import collect_database

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


@pytest.fixture(scope="module")
def catalogue():
    return CourseCatalogue(ROOT, allow_drafts=True)


@pytest.fixture(scope="module")
def clean_template(catalogue):
    """Other integration modules deliberately mutate TEST_DATABASE_URL's imports."""
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires a fully imported disposable PostgreSQL database")
    name = "readiness_template_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        subprocess.run(
            ["bash", "scripts/validate_migrations.sh"],
            cwd=ROOT,
            env={**os.environ, "DATABASE_URL": target},
            check=True,
            capture_output=True,
        )
        with psycopg.connect(target) as connection:
            report = catalogue.review_catalogue_report
            CatalogueImporter(connection).import_all(
                report.syllabus,
                [(bank.blueprint, bank.questions) for bank in report.banks if bank.blueprint],
            )
            for report in catalogue.reports.values():
                CourseImporter(connection).import_all(report.course, report.lessons, report.pools)
            EnglishObjectiveImporter(connection).import_all(catalogue.english_learner_report)
        yield parent, name
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


@pytest.fixture
def database(clean_template):
    parent, template = clean_template
    name = "readiness_test_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(
            sql.SQL("create database {} template {}").format(
                sql.Identifier(name), sql.Identifier(template)
            )
        )
    try:
        yield target
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


def observe(database, catalogue):
    checks, snapshot = collect_database(database, catalogue)
    assert snapshot["read_only"] is True
    return {item["id"]: item for item in checks}


def test_imported_drafts_match_hashes_but_never_count_as_approved(database, catalogue):
    with psycopg.connect(database) as connection:
        before = connection.execute("select count(*) from content_review_records").fetchone()[0]
        lifecycle = connection.execute(
            "select count(*) from content_lifecycle_requests"
        ).fetchone()[0]
    result = observe(database, catalogue)
    for key in (
        "database.schema",
        "database.imported_content",
        "database.current_revisions",
        "database.protected_access",
        "maths.database.all_question_hashes",
        "english.database.assessment_isolation",
    ):
        assert result[key]["status"] == "pass", result[key]
    for key in (
        "maths.database.human_approvals",
        "english.database.human_approvals",
        "english.database.review_coverage",
        "maths.database.diagnostic_isolation",
        "maths.database.diagnostic_plan",
    ):
        assert result[key]["status"] == "blocked", key
    assert (
        result["english.database.review_coverage"]["details"]["unsupported_or_uncovered_items"] > 0
    )
    with psycopg.connect(database) as connection:
        assert connection.execute("select count(*) from content_review_records").fetchone() == (
            before,
        )
        assert connection.execute("select count(*) from content_lifecycle_requests").fetchone() == (
            lifecycle,
        )


@pytest.mark.parametrize(
    "drift",
    ["hash", "current", "bank_role", "pool", "column_grant", "schema_missing", "schema_extra"],
)
def test_known_identity_or_permission_drift_blocks_the_named_check(database, catalogue, drift):
    with psycopg.connect(database) as connection:
        if drift == "hash":
            connection.execute(
                "update math_question_versions set content_sha256=%s where is_current and question_id=(select id from math_questions where stable_key='n1-l1-01')",
                ("0" * 64,),
            )
            key = "database.imported_content"
        elif drift == "current":
            connection.execute("update course_versions set is_current=false")
            connection.execute(
                "update math_question_versions set is_current=false where question_id=(select id from math_questions where stable_key='n1-l1-01')"
            )
            key = "maths.database.all_question_hashes"
        elif drift == "bank_role":
            connection.execute(
                "update math_question_banks set bank_role='learning' where bank_key='g3-sec1-n1-v2'"
            )
            key = "maths.database.all_question_hashes"
        elif drift == "pool":
            connection.execute(
                "update english_objective_questions set exposure_pool='full_mock' where stable_key='ev-l1-001'"
            )
            key = "english.database.assessment_isolation"
        elif drift == "column_grant":
            connection.execute(
                "grant select(correct_parts) on english_diagnostic_attempts to authenticated"
            )
            key = "database.protected_access"
        elif drift == "schema_missing":
            connection.execute(
                "delete from supabase_migrations.schema_migrations where version='202611180060'"
            )
            key = "database.schema"
        else:
            connection.execute(
                "insert into supabase_migrations.schema_migrations(version,name) values('209901010099','unexpected_test_migration')"
            )
            key = "database.schema"
    result = observe(database, catalogue)
    assert result[key]["status"] == "blocked", result[key]
    if drift == "current":
        assert result["database.current_revisions"]["status"] == "blocked"


def test_savepoint_isolates_missing_optional_tables_and_does_not_hide_other_checks(
    database, catalogue
):
    with psycopg.connect(database) as connection:
        connection.execute("alter table engagement_completion_outbox rename to unavailable_outbox")
    result = observe(database, catalogue)
    assert result["leagues.database.delivery_integrity"]["status"] == "blocked"
    assert (
        result["leagues.database.delivery_integrity"]["details"]["error_type"] == "UndefinedTable"
    )
    assert result["database.imported_content"]["status"] == "pass"
    assert result["english.database.review_coverage"]["status"] == "blocked"


def test_database_approval_adapter_rejects_silent_write_attempt(database, catalogue, monkeypatch):
    from learning_api import launch_readiness_adapters as adapters

    def forbidden(connection, *_args, **_kwargs):
        connection.execute("insert into content_review_records default values")

    monkeypatch.setattr(adapters, "verify_release_workflow", forbidden)
    result = observe(database, catalogue)
    assert result["maths.database.human_approvals"]["status"] == "blocked"
    assert (
        result["maths.database.human_approvals"]["details"]["error_type"]
        == "ReadOnlySqlTransaction"
    )
    assert result["english.database.assessment_isolation"]["status"] == "pass"


def test_exact_diagnostic_mapping_detects_changes_even_when_38_item_isolation_passes(
    database, catalogue, monkeypatch
):
    from learning_api import launch_readiness_adapters as adapters

    plan, issues = validate_diagnostic_plan(
        ROOT / "backend_resources/diagnostics/g3_math/secondary_1_2/v1/plan.json",
        ROOT / "backend_resources/syllabi/g3_math/v1/catalogue.json",
    )
    plan = plan.model_copy(update={"status": "published"})
    keys = [item.stable_key for form in plan.forms for item in form.items]
    # Disposable fixture-only publication; neither source nor review records are changed.
    with psycopg.connect(database) as connection:
        connection.execute(
            "update math_questions set status='published' where stable_key=any(%s)", (keys,)
        )
        connection.execute(
            "update math_question_versions set reviewed_at=now() where question_id in "
            "(select id from math_questions where stable_key=any(%s))",
            (keys,),
        )
        assert DiagnosticFormImporter(connection).import_plan(plan)["status"] == "published"
    monkeypatch.setattr(adapters, "validate_diagnostic_plan", lambda *_: (plan, issues))
    result = observe(database, catalogue)
    assert result["maths.database.diagnostic_isolation"]["status"] == "pass"
    assert result["maths.database.diagnostic_plan"]["status"] == "pass", result[
        "maths.database.diagnostic_plan"
    ]
    with psycopg.connect(database) as connection:
        connection.execute(
            "update diagnostic_form_items set weight=2 where id=(select i.id from diagnostic_form_items i "
            "join diagnostic_forms f on f.id=i.form_id where f.status='published' and f.is_current limit 1)"
        )
    result = observe(database, catalogue)
    assert result["maths.database.diagnostic_isolation"]["status"] == "pass"
    assert result["maths.database.diagnostic_plan"]["status"] == "blocked"
