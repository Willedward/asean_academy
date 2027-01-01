"""Negative security cases using real roles, persisted ownership and asset delivery."""

from __future__ import annotations

import asyncio
import os
from dataclasses import replace
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from question_bank.repository import content_hash

from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

ROOT = Path(__file__).resolve().parents[3]
MIGRATION = ROOT / "supabase/migrations/202611170059_protected_evidence_api_only.sql"
pytestmark = pytest.mark.postgres


@pytest.fixture
def security_db():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires an imported disposable database with CREATE DATABASE permission")
    name = "security_test_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(
            sql.SQL("create database {} template {}").format(
                sql.Identifier(name),
                sql.Identifier(conninfo_to_dict(parent)["dbname"]),
            )
        )
    try:
        with psycopg.connect(target) as connection:
            connection.execute(MIGRATION.read_text())
        yield target
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


@pytest.fixture(scope="module")
def catalogue():
    return CourseCatalogue(ROOT, allow_drafts=False)


def request(app, path, token="owner"):
    async def send():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, raise_app_exceptions=False),
            base_url="http://test",
        ) as client:
            return await client.get(
                path, headers={"Authorization": f"Bearer {token}"} if token else {}
            )

    return asyncio.run(send())


def application(url, catalogue):
    owner, other, reviewer = (str(uuid4()) for _ in range(3))
    with psycopg.connect(url) as connection:
        for learner, role in ((owner, "student"), (other, "student"), (reviewer, "content_admin")):
            connection.execute("insert into auth.users(id) values(%s)", (learner,))
            connection.execute(
                "insert into profiles(id,role,email,display_name) values(%s,%s,%s,'Security fixture')",
                (learner, role, f"{learner}@example.invalid"),
            )
            connection.execute(
                "insert into course_enrolments(student_id,course_id,course_version_id) "
                "select %s,c.id,v.id from courses c join course_versions v on v.course_id=c.id "
                "where c.course_key='g3-sec2-math' and v.is_current",
                (learner,),
            )
    app = create_app(
        Settings(
            environment="test",
            cors_origins=(),
            log_level="INFO",
            repository_root=ROOT,
            database_url=url,
            rate_limits_enabled=False,
        ),
        token_verifier=StaticTokenVerifier(
            {
                "owner": AuthenticatedLearner(owner, "authenticated"),
                "other": AuthenticatedLearner(
                    other, "academic_admin"
                ),  # Forged token role is ignored.
                "reviewer": AuthenticatedLearner(reviewer, "authenticated"),
            }
        ),
    )
    app.state.course_catalogue = catalogue
    return app, owner, other, reviewer


def test_browser_roles_cannot_read_protected_scores_answers_or_unreleased_feedback(security_db):
    protected = (
        "attempts",
        "diagnostic_responses",
        "math_answer_specs",
        "math_solution_steps",
        "english_checkpoint_session_questions",
        "english_checkpoint_attempts",
        "english_diagnostic_session_questions",
        "english_diagnostic_attempts",
        "english_essay_provider_feedback",
        "english_essay_provider_feedback_attempts",
        "gat_question_versions",
        "gat_responses",
        "engagement_xp_events",
    )
    with psycopg.connect(security_db) as connection:
        for table in protected:
            for role in ("anon", "authenticated"):
                for privilege in ("select", "insert", "update", "delete"):
                    assert connection.execute(
                        "select has_table_privilege(%s,%s,%s)",
                        (role, table, privilege),
                    ).fetchone() == (False,), (role, table, privilege)
                with connection.transaction():
                    connection.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
                    with pytest.raises(psycopg.errors.InsufficientPrivilege):
                        with connection.transaction():
                            connection.execute(
                                sql.SQL("select * from {} limit 1").format(sql.Identifier(table))
                            )


def test_readiness_refuses_restored_legacy_browser_grants(security_db, catalogue):
    app, *_ = application(security_db, catalogue)
    response = request(app, "/api/v1/ready")
    assert response.status_code == 200, response.text
    with psycopg.connect(security_db) as connection:
        connection.execute("grant select on english_diagnostic_attempts to authenticated")
    response = request(app, "/api/v1/ready")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_schema_outdated"
    with psycopg.connect(security_db) as connection:
        connection.execute(MIGRATION.read_text())
    assert request(app, "/api/v1/ready").status_code == 200
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "grant select(correct_parts) on english_diagnostic_attempts to authenticated"
        )
    response = request(app, "/api/v1/ready")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "database_schema_outdated"


def test_question_diagram_requires_publication_owned_assignment_and_matching_revision(
    security_db, catalogue
):
    app, owner, other, reviewer = application(security_db, catalogue)
    key, asset_key = "g2-l1-501", "g2-l1-501-diagram"
    path = f"/api/v1/content-assets/question/{key}/{asset_key}"
    # The real question is published; this proves a draft stays hidden until it is.
    with psycopg.connect(security_db) as connection:
        connection.execute("update math_questions set status='draft' where stable_key=%s", (key,))
    assert request(app, path, None).status_code == 401
    assert request(app, path).status_code == 404
    assert request(app, path, "reviewer").status_code == 200
    assert request(app, path, "other").status_code == 404
    with psycopg.connect(security_db) as connection:
        bank, version = connection.execute(
            "select q.bank_id,v.id from math_questions q join math_question_versions v "
            "on v.question_id=q.id where q.stable_key=%s and v.is_current",
            (key,),
        ).fetchone()
        session = connection.execute(
            "insert into practice_sessions(student_id,bank_id,requested_question_count,scope) "
            'values(%s,%s,1,\'{"lesson_key":"g2-lesson-01"}\') returning id',
            (owner, bank),
        ).fetchone()[0]
        connection.execute(
            "insert into session_questions(practice_session_id,question_version_id,position,selection_reason) "
            "values(%s,%s,1,'unseen')",
            (session, version),
        )
    assert request(app, path).status_code == 404  # Assignment cannot publish a draft.
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update math_questions set status='published' where stable_key=%s", (key,)
        )
    response = request(app, path)
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "private, no-store"
    assert "<svg" in response.text
    assert request(app, path, "other").status_code == 404

    # Even an owned assignment cannot reveal an image used only in a locked solution.
    model = catalogue.asset_model("question", key)
    reference = next(block for block in model.stem if block.type == "asset_ref")
    part = model.parts[0]
    private_model = model.model_copy(
        update={
            "stem": [],
            "parts": [
                part.model_copy(
                    update={
                        "solution": [part.solution[0].model_copy(update={"content": [reference]})],
                        "hints": part.hints,
                    }
                )
            ],
        }
    )

    class ChangedCatalogue:
        def asset_model(self, kind, stable_key):
            return private_model

        def content_asset(self, *args):
            return catalogue.content_asset(*args)

    app.state.course_catalogue = ChangedCatalogue()
    assert request(app, path).status_code == 404
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update math_question_versions set content_sha256=%s where id=%s",
            (content_hash(private_model), version),
        )
    assert request(app, path).status_code == 404  # Matching snapshot, still locked.
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update session_questions set status='gave_up',resolved_at=now() "
            "where practice_session_id=%s",
            (session,),
        )
    assert request(app, path).status_code == 200

    private_model = model.model_copy(
        update={
            "stem": [],
            "parts": [
                part.model_copy(
                    update={
                        "solution": [],
                        "hints": (part.hints[0], part.hints[1].model_copy(update={"content": [reference]})),
                    }
                )
            ],
        }
    )
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update math_question_versions set content_sha256=%s where id=%s",
            (content_hash(private_model), version),
        )
        connection.execute(
            "update session_questions set status='pending',resolved_at=null,highest_hint_stage=1 "
            "where practice_session_id=%s",
            (session,),
        )
    assert request(app, path).status_code == 404
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update session_questions set highest_hint_stage=2 where practice_session_id=%s",
            (session,),
        )
    assert request(app, path).status_code == 200

    class NewRevisionCatalogue:
        def asset_model(self, kind, stable_key):
            return model.model_copy(update={"revision": model.revision + 1})

    app.state.course_catalogue = NewRevisionCatalogue()
    assert request(app, path).status_code == 404
    app.state.course_catalogue = catalogue
    # No preview bypass is possible merely by setting the draft flag outside local environments.
    app.state.settings = replace(
        app.state.settings, environment="production", allow_draft_content=True
    )
    assert request(app, path, "other").status_code == 404
    with psycopg.connect(security_db) as connection:
        connection.execute("update profiles set role='student' where id=%s", (reviewer,))
    assert request(app, path, "reviewer").status_code == 404


def test_diagnostic_diagram_only_visible_in_owners_active_form(security_db, catalogue):
    app, owner, other, reviewer = application(security_db, catalogue)
    with psycopg.connect(security_db) as connection:
        key, asset_key, version, outcome = connection.execute(
            """
            select q.stable_key,a.asset_key,v.id,q.primary_outcome_id
            from math_question_versions v
            join math_questions q on q.id=v.question_id
            join math_question_assets a on a.question_version_id=v.id
            join math_question_banks b on b.id=q.bank_id
            where b.bank_role='diagnostic' and v.is_current order by q.stable_key limit 1
            """
        ).fetchone()
        connection.execute(
            "update math_questions set status='published' where stable_key=%s", (key,)
        )
        connection.execute(
            "update math_question_versions set reviewed_at=now(),review_notes='Disposable security fixture' "
            "where id=%s",
            (version,),
        )
        course = connection.execute(
            "select course_version_id from course_enrolments where student_id=%s",
            (owner,),
        ).fetchone()[0]
        form = connection.execute(
            """
            insert into diagnostic_forms(stable_key,revision,course_version_id,purpose,status,
                title,instructions,estimated_minutes,content_sha256,band_policy_version,
                reviewed_at,published_at)
            values('security-fixture',1,%s,'baseline','published','Disposable fixture',
                'Synthetic security test',1,%s,'test-policy',now(),now()) returning id
            """,
            (course, "a" * 64),
        ).fetchone()[0]
        connection.execute(
            "insert into diagnostic_form_items(form_id,question_version_id,outcome_id,position) "
            "values(%s,%s,%s,1)",
            (form, version, outcome),
        )
        session = connection.execute(
            """
            insert into diagnostic_sessions(student_id,form_id,course_version_id,purpose,
                idempotency_key,request_fingerprint)
            values(%s,%s,%s,%s,'security-test',%s) returning id
            """,
            (owner, form, course, "baseline", "a" * 64),
        ).fetchone()[0]
    path = f"/api/v1/content-assets/question/{key}/{asset_key}"
    assert request(app, path).status_code == 200
    assert request(app, path, "other").status_code == 404
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update diagnostic_sessions set state='submitted',submitted_at=now() where id=%s",
            (session,),
        )
    assert request(app, path).status_code == 404
    assert request(app, path, "reviewer").status_code == 200


def test_lesson_diagram_needs_published_pinned_enrolment_and_matching_asset(security_db, catalogue):
    app, owner, other, reviewer = application(security_db, catalogue)
    path = "/api/v1/content-assets/lesson/g2-lesson-01/g2-lesson-01-diagram"
    # The real course and lesson are published; start from drafts to prove both are needed.
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update course_versions set status='draft' "
            "where id in(select course_version_id from course_enrolments where student_id=%s)",
            (owner,),
        )
        connection.execute(
            "update lesson_versions set status='draft' "
            "where lesson_id=(select id from course_lessons where lesson_key='g2-lesson-01')",
        )
    assert request(app, path).status_code == 404
    with psycopg.connect(security_db) as connection:
        connection.execute(
            "update course_versions set status='published' "
            "where id in(select course_version_id from course_enrolments where student_id=%s)",
            (owner,),
        )
        connection.execute(
            "update lesson_versions set status='published' "
            "where lesson_id=(select id from course_lessons where lesson_key='g2-lesson-01')",
        )
    response = request(app, path)
    assert response.status_code == 200, response.text
    with psycopg.connect(security_db) as connection:
        connection.execute("delete from course_enrolments where student_id=%s", (owner,))
    assert request(app, path).status_code == 404
    assert request(app, path, "reviewer").status_code == 200
    # A source file from a different content snapshot must not reuse the old grant.
    model = catalogue.asset_model("lesson", "g2-lesson-01")

    class DifferentAssetCatalogue:
        def asset_model(self, kind, stable_key):
            return model.model_copy(
                update={
                    "assets": [
                        asset.model_copy(update={"sha256": "0" * 64}) for asset in model.assets
                    ],
                }
            )

    app.state.course_catalogue = DifferentAssetCatalogue()
    assert request(app, path, "other").status_code == 404
