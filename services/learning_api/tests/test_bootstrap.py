"""Exercise the real bootstrap against a separate, disposable PostgreSQL database."""

import importlib.util
import os
import sys
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo

from learning_api.admin_analytics_contracts import ContentStatusResponse

ROOT = Path(__file__).resolve().parents[3]
BANK_QUESTION_COUNT = sum(
    1 for _ in (ROOT / "backend_resources/question_bank/g3_math").glob("*/*/v*/questions/*.json")
)
sys.path.insert(0, str(ROOT / "services/learning_api/scripts"))
spec = importlib.util.spec_from_file_location(
    "bootstrap_local", ROOT / "services/learning_api/scripts/bootstrap_local.py"
)
bootstrap_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bootstrap_module)


@pytest.mark.postgres
def test_bootstrap_preview_apply_and_repeat_are_safe():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "bootstrap_test_" + uuid4().hex
    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    target = make_conninfo(url, dbname=name)
    try:
        # The same minimal Supabase Auth stand-in used by migration CI.
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        with psycopg.connect(target) as c:
            c.execute(helper)
        preview = bootstrap_module.bootstrap(target, apply=False)
        assert preview["pending_migrations"] == len(
            list((ROOT / "supabase/migrations").glob("*.sql"))
        )
        with psycopg.connect(target) as c:
            assert c.execute("select to_regclass('public.profiles')").fetchone()[0] is None
        result = bootstrap_module.bootstrap(target, apply=True)
        assert result["questions"] == 2058 + 40 + 32  # + Sec 1 (40) and Sec 2 (32) hard-extension challenges
        assert result["english_questions"] == 450
        assert result["english_passages"] == 142
        assert result["english"]["outcome_count"] == 51
        assert result["status"] == "current"
        assert bootstrap_module.bootstrap(target, apply=False)["pending_migrations"] == 0
        # Unchanged content: the repeat skips the import and returns what the import stored.
        imported = []
        original = bootstrap_module.import_courses
        bootstrap_module.import_courses = lambda *a, **k: (imported.append(1), original(*a, **k))[1]
        try:
            assert bootstrap_module.bootstrap(target, apply=True) == result
            assert imported == []
            # Forcing imports again; so does a changed fingerprint.
            os.environ[bootstrap_module.FORCE_IMPORT_ENV] = "true"
            assert bootstrap_module.bootstrap(target, apply=True) == result
            assert imported == [1]
            del os.environ[bootstrap_module.FORCE_IMPORT_ENV]
            with psycopg.connect(target) as c:
                c.execute("update content_import_state set fingerprint = 'stale'")
            assert bootstrap_module.bootstrap(target, apply=True) == result
            assert imported == [1, 1]
        finally:
            bootstrap_module.import_courses = original
            os.environ.pop(bootstrap_module.FORCE_IMPORT_ENV, None)
        with psycopg.connect(target) as c:
            assert c.execute("select count(*) from profiles").fetchone()[0] == 0
            # The database must include every authored bank question, including review-only drafts.
            assert c.execute("select count(*) from math_question_versions").fetchone()[0] == BANK_QUESTION_COUNT
            assert (
                c.execute("select count(*) from english_objective_question_versions").fetchone()[0]
                == 450
            )
            assert c.execute("select count(*) from english_passage_versions").fetchone()[0] == 142
            assert c.execute("select count(*) from course_enrolments").fetchone()[0] == 0
            # The admin content status route returns this report through a closed response model.
            catalogue = bootstrap_module.CourseCatalogue(ROOT, allow_drafts=True)
            ContentStatusResponse.model_validate(bootstrap_module.check_content(c, catalogue))
            c.execute(
                "insert into supabase_migrations.schema_migrations(version) values ('299999999999')"
            )
        with pytest.raises(ValueError, match="absent from this branch"):
            bootstrap_module.bootstrap(target, apply=True)
    finally:
        with psycopg.connect(url, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def test_content_fingerprint_changes_with_content_and_settings(tmp_path):
    (tmp_path / "backend_resources").mkdir()
    (tmp_path / "backend_resources/a.json").write_text("{}")
    first = bootstrap_module.content_fingerprint(tmp_path, settings={"mixed_islands": False})
    assert bootstrap_module.content_fingerprint(tmp_path, settings={"mixed_islands": False}) == first
    assert bootstrap_module.content_fingerprint(tmp_path, settings={"mixed_islands": True}) != first
    (tmp_path / "backend_resources/a.json").write_text('{"changed": true}')
    assert bootstrap_module.content_fingerprint(tmp_path, settings={"mixed_islands": False}) != first


def test_content_fingerprint_covers_the_word_list_and_its_importer(tmp_path):
    """Words: a changed word list or importer must re-import; an unchanged one must still skip."""
    word_list = Path("backend_resources/english/v1/word_list/sec3-entry-words-v1.json")
    importer = Path("question_bank/src/question_bank/english_word_list_repository.py")
    root = bootstrap_module.REPOSITORY_ROOT
    for relative in (word_list, importer):
        target = tmp_path / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes((root / relative).read_bytes())
    first = bootstrap_module.content_fingerprint(tmp_path, settings={})
    assert bootstrap_module.content_fingerprint(tmp_path, settings={}) == first
    for relative in (word_list, importer):
        target = tmp_path / relative
        original = target.read_bytes()
        target.write_bytes(original + b"\n")
        assert bootstrap_module.content_fingerprint(tmp_path, settings={}) != first, relative
        target.write_bytes(original)
    assert bootstrap_module.content_fingerprint(tmp_path, settings={}) == first
