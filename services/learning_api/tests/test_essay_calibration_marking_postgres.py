"""Founder essay marking against a disposable, fully migrated PostgreSQL database."""

from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo

from learning_api.config import Settings
from learning_api.essay_calibration_marking import (
    EssayMarkingError,
    PostgresEssayCalibrationMarkingRepository,
    SampleImportFile,
    SaveEssayMarkRequest,
    resolve_samples,
)
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

pytestmark = pytest.mark.postgres
ROOT = Path(__file__).resolve().parents[3]
SERVICE = ROOT / "services/learning_api"
KEYS = ["task_fulfilment", "organisation_cohesion", "development_evidence", "language_control"]
BASE = "/api/v1/admin/essay-marking/samples"


@pytest.fixture
def database():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = f"essay_marking_{uuid4().hex[:12]}_test"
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
        people = {"academic": uuid4(), "content": uuid4(), "student": uuid4()}
        roles = {"academic": "academic_admin", "content": "content_admin", "student": "student"}
        with psycopg.connect(url, autocommit=True) as connection:
            connection.execute(helper)
            for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                connection.execute(migration.read_text())
            for key, person in people.items():
                email = f"{key}-{person}@example.test"
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)", (person, email)
                )
                connection.execute(
                    "insert into profiles(id,email,display_name,role) values(%s,%s,%s,%s)",
                    (person, email, key.title(), roles[key]),
                )
        yield url, people
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def samples(*items):
    return resolve_samples(
        SampleImportFile.model_validate(
            {
                "format": "nextscholar-essay-calibration-samples-v1",
                "samples": [
                    {
                        "sample_key": key,
                        "prompt_key": "english-essay-prompt-phones-at-school-v1",
                        "prompt_revision": 1,
                        "intended_level": level,
                        "case_tags": tags,
                        "essay_text": f"Dummy essay {key}.",
                    }
                    for key, level, tags in items
                ],
            }
        ),
        ROOT,
    )


def application(url, people):
    return create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="INFO",
            repository_root=ROOT,
            allow_draft_content=True,
            development_learner_id=None,
            database_url=url,
        ),
        token_verifier=StaticTokenVerifier(
            {
                key: AuthenticatedLearner(str(person), "authenticated", f"{key}@example.test")
                for key, person in people.items()
            }
        ),
    )


def call(app, method, path, token=None, **kwargs):
    async def send():
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers=headers, **kwargs)

    return asyncio.run(send())


def body(values, overall, notes=""):
    return {
        "criterion_bands": dict(zip(KEYS, values, strict=True)),
        "overall_band": overall,
        "notes": notes,
    }


def mark(repository, sample_id, person, values, overall=3):
    repository.save_mark(
        sample_id, str(person), SaveEssayMarkRequest.model_validate(body(values, overall))
    )


def test_permissions_independence_upsert_and_resolution(database):
    url, people = database
    repository = PostgresEssayCalibrationMarkingRepository(url)
    assert repository.upsert_samples(samples(("fx-01", "weak", ["off_topic"]))) == {
        "inserted": 1,
        "updated": 0,
        "unchanged": 0,
    }
    app = application(url, people)

    assert call(app, "GET", BASE).status_code == 401
    assert call(app, "GET", BASE, "student").status_code == 403
    listed = call(app, "GET", BASE, "academic")
    assert listed.status_code == 200, listed.text
    assert call(app, "GET", BASE, "content").status_code == 200
    [row] = listed.json()["samples"]
    assert row["marker_count"] == 0 and not row["marked_by_me"] and not row["marking_complete"]
    assert "intended_level" not in listed.text and "off_topic" not in listed.text
    sample_id = row["sample_id"]
    mine = f"{BASE}/{sample_id}/my-mark"
    compare = f"{BASE}/{sample_id}/comparison"

    detail = call(app, "GET", f"{BASE}/{sample_id}", "academic").json()
    assert detail["my_mark"] is None and len(detail["rubric_criteria"]) == 4
    assert "intended_level" not in detail and "case_tags" not in detail
    for path in (f"{BASE}/{sample_id}", compare):
        assert call(app, "GET", path, "student").status_code == 403
    assert call(app, "PUT", mine, "student", json=body([3] * 4, 3)).status_code == 403

    # Independence: no comparison before my own mark.
    blocked = call(app, "GET", compare, "academic")
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "own_mark_required"

    wrong_keys = {"criterion_bands": {"a": 1, "b": 2, "c": 3}, "overall_band": 2}
    assert call(app, "PUT", mine, "academic", json=wrong_keys).status_code == 422
    assert call(app, "PUT", mine, "academic", json=body([6, 3, 3, 3], 3)).status_code == 422

    # Upsert: the second save replaces the first.
    first = call(app, "PUT", mine, "academic", json=body([2, 2, 2, 2], 2))
    assert first.status_code == 200, first.text
    second = call(app, "PUT", mine, "academic", json=body([1, 2, 2, 3], 2, "Off topic."))
    assert second.json()["criterion_bands"]["task_fulfilment"] == 1
    with psycopg.connect(url) as connection:
        count = connection.execute("select count(*) from english_essay_calibration_marks")
        assert count.fetchone()[0] == 1

    comparison = call(app, "GET", compare, "academic").json()
    assert comparison["intended_level"] == "weak" and comparison["case_tags"] == ["off_topic"]
    assert len(comparison["markers"]) == 1 and comparison["markers"][0]["is_me"]
    assert not comparison["marking_complete"]
    assert call(app, "GET", compare, "content").status_code == 403
    early = call(app, "PUT", f"{BASE}/{sample_id}/resolution", "academic", json=body([1] * 4, 1))
    assert early.status_code == 409

    call(app, "PUT", mine, "content", json=body([3, 2, 3, 3], 3))
    comparison = call(app, "GET", compare, "content").json()
    assert comparison["marking_complete"]
    flags = {item["key"]: item["flagged"] for item in comparison["criteria"]}
    assert flags == {
        "task_fulfilment": True,
        "organisation_cohesion": False,
        "development_evidence": False,
        "language_control": False,
    }
    assert comparison["flagged_count"] == 1
    assert comparison["suggested_bands"]["task_fulfilment"] == 2

    resolved = call(
        app,
        "PUT",
        f"{BASE}/{sample_id}/resolution",
        "content",
        json=body([1, 2, 3, 3], 2, "Agreed."),
    )
    assert resolved.status_code == 200, resolved.text
    assert resolved.json()["resolution"]["criterion_bands"]["task_fulfilment"] == 1
    listed = call(app, "GET", BASE, "content").json()["samples"][0]
    assert listed["marked_by_me"] and listed["marking_complete"] and listed["resolved"]

    # The database itself refuses marks from non-administrators.
    with psycopg.connect(url) as connection, pytest.raises(psycopg.errors.RaiseException):
        connection.execute(
            "insert into english_essay_calibration_marks"
            "(sample_id,marker_user_id,criterion_bands,overall_band) values (%s,%s,%s,3)",
            (sample_id, people["student"], json.dumps(dict.fromkeys(KEYS, 3))),
        )
    with psycopg.connect(url) as connection:
        grants = connection.execute(
            """select count(*) from information_schema.role_table_grants
                where table_name in ('english_essay_calibration_samples',
                                     'english_essay_calibration_marks',
                                     'english_essay_calibration_resolutions')
                  and grantee in ('anon','authenticated')"""
        ).fetchone()[0]
    assert grants == 0


def test_import_is_idempotent_and_protects_marked_essays(database):
    url, people = database
    repository = PostgresEssayCalibrationMarkingRepository(url)
    first = samples(("fx-01", "strong", []), ("fx-02", "weak", ["very_short"]))
    assert repository.upsert_samples(first)["inserted"] == 2
    assert repository.upsert_samples(first) == {"inserted": 0, "updated": 0, "unchanged": 2}
    changed = samples(("fx-01", "middling", []), ("fx-02", "weak", ["very_short"]))
    assert repository.upsert_samples(changed) == {"inserted": 0, "updated": 1, "unchanged": 1}

    sample_id = repository.list_samples(str(people["academic"]))["samples"][0]["sample_id"]
    mark(repository, sample_id, people["academic"], [3] * 4)
    edited = [dict(changed[0], essay_text="Different dummy essay."), changed[1]]
    with pytest.raises(EssayMarkingError) as refused:
        repository.upsert_samples(edited)
    assert refused.value.code == "marked_sample_changed"


def test_scripts_import_and_export_without_printing_secrets(database, tmp_path):
    url, people = database
    source = tmp_path / "samples.json"
    source.write_text(
        json.dumps(
            {
                "format": "nextscholar-essay-calibration-samples-v1",
                "samples": [
                    {
                        "sample_key": "fx-01",
                        "prompt_key": "english-essay-prompt-weekend-homework-v1",
                        "prompt_revision": 1,
                        "intended_level": "middling",
                        "case_tags": ["error_heavy"],
                        "essay_text": "Secret dummy essay body.",
                    }
                ],
            }
        )
    )
    env = {**os.environ, "ESSAY_TEST_DB": url}

    def script(*args):
        return subprocess.run(
            [sys.executable, *args], cwd=SERVICE, env=env, capture_output=True, text=True
        )

    importer = (
        "scripts/import_essay_calibration_samples.py",
        "--file",
        str(source),
        "--database-url-env",
        "ESSAY_TEST_DB",
    )
    imported = script(*importer)
    assert imported.returncode == 0, imported.stderr
    assert "1 inserted" in imported.stdout
    again = script(*importer)
    assert "1 unchanged" in again.stdout
    for output in (imported, again):
        assert url not in output.stdout + output.stderr
        assert "Secret dummy" not in output.stdout + output.stderr

    repository = PostgresEssayCalibrationMarkingRepository(url)
    sample_id = repository.list_samples(str(people["academic"]))["samples"][0]["sample_id"]
    mark(repository, sample_id, people["academic"], [3, 3, 2, 1])
    mark(repository, sample_id, people["content"], [4, 3, 3, 2])

    exporter = (
        "scripts/export_essay_calibration_anchors.py",
        "--database-url-env",
        "ESSAY_TEST_DB",
    )
    inside = script(*exporter, "--output", str(ROOT / "private-anchors.json"))
    assert inside.returncode == 2 and not (ROOT / "private-anchors.json").exists()

    target = tmp_path / "anchors.json"
    exported = script(*exporter, "--output", str(target))
    assert exported.returncode == 0, exported.stderr
    assert "Secret dummy" not in exported.stdout and url not in exported.stdout
    package = json.loads(target.read_text())
    [anchor] = package["anchors"]
    assert anchor["anchor_key"] == "anchor-fx-01"
    assert anchor["case_tags"] == ["error_heavy"]
    assert anchor["educator_levels"] == {
        "task_fulfilment": 4,
        "organisation_cohesion": 3,
        "development_evidence": 3,
        "language_control": 2,
    }
    assert anchor["prompt_key"] == "english-essay-prompt-weekend-homework-v1"
    assert anchor["rubric_revision"] == 2
