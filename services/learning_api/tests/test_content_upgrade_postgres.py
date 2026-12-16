"""Populated predecessor upgrades and transactional imports on disposable PostgreSQL."""

from __future__ import annotations

import importlib.util
import os
import sys
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from psycopg.types.json import Jsonb
from question_bank.catalogue_repository import CatalogueImporter
from question_bank.course_repository import CourseImporter
from question_bank.models import NumericResponse, Question
from question_bank.repository import QuestionImporter

ROOT = Path(__file__).resolve().parents[3]
SCRIPTS = ROOT / "services/learning_api/scripts"
sys.path.insert(0, str(SCRIPTS))
SPEC = importlib.util.spec_from_file_location("bootstrap_upgrade", SCRIPTS / "bootstrap_local.py")
bootstrap_module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(bootstrap_module)

pytestmark = pytest.mark.postgres
PREDECESSOR_SCHEMA = "202611030051"
# The three diagnostic assets behind PR #648, plus a learning item with a pinned attempt.
UPGRADE_KEYS = {"g5-l3-951", "g5-l4-952", "g5-l4-954", "g5-l2-011"}


def _database_url():
    value = os.getenv("TEST_DATABASE_URL")
    if not value:
        pytest.skip("Requires a disposable PostgreSQL database with CREATE DATABASE permission")
    return value


@pytest.fixture
def predecessor_database():
    """Create a separate target; never replace the caller's imported test database."""
    url = _database_url()
    name = "content_upgrade_" + uuid4().hex
    target = make_conninfo(url, dbname=name)
    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
    try:
        helper = (
            (ROOT / "scripts/validate_migrations.sh")
            .read_text()
            .split("<<'SQL'\n", 1)[1]
            .split("\nSQL", 1)[0]
        )
        with psycopg.connect(target, autocommit=True) as connection:
            connection.execute(helper)
            for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                version, label = migration.stem.split("_", 1)
                if version > PREDECESSOR_SCHEMA:
                    break
                with connection.transaction():
                    connection.execute(bootstrap_module.migration_body(migration))
                    connection.execute(
                        "insert into supabase_migrations.schema_migrations(version,name) values(%s,%s)",
                        (version, label),
                    )
        yield target
    finally:
        with psycopg.connect(url, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def _uses_exact_surd(question):
    return any(getattr(part.response, "comparison_mode", None) == "exact_surd" for part in question.parts)


def _without_questions(pools, keys):
    """The predecessor's pools, without questions written after it."""
    if not keys:
        return pools
    trimmed = []
    for unit in pools.manifests:
        unit_pools = []
        for pool in unit.pools:
            items = [item for item in pool.items if item.question_key not in keys]
            if items:
                unit_pools.append(
                    pool.model_copy(update={"items": items, "expected_question_count": len(items)})
                )
        trimmed.append(unit.model_copy(update={"pools": unit_pools}))
    return pools.model_copy(update={"manifests": trimmed})


def _previous_question(question):
    previous = question.model_copy(deep=True)
    previous.revision = question.revision - 1 if question.stable_key not in UPGRADE_KEYS else 1
    # The predecessor schema predates exact_surd (migration 69), so its synthetic copy answers in a plain number.
    for part in previous.parts:
        if getattr(part.response, "comparison_mode", None) == "exact_surd":
            part.response = NumericResponse(
                type="numeric", comparison_mode="exact_numeric", canonical_answer="1", canonical_latex="1"
            )
    previous.title = "Synthetic predecessor: " + previous.title
    for asset in previous.assets:
        asset.path = asset.path.replace(f"-r{question.revision}.", ".")
    return previous


def _question_history(connection, key):
    return connection.execute(
        """select versions.id, versions.revision, versions.content_sha256,
                  assets.storage_path, assets.content_sha256
           from math_question_versions versions
           join math_questions questions on questions.id = versions.question_id
           left join math_question_assets assets on assets.question_version_id = versions.id
           where questions.stable_key = %s order by versions.revision, assets.asset_key""",
        (key,),
    ).fetchall()


def _learner_snapshot(connection, learner):
    """Include every column so import/migration changes to pins or progress are visible."""
    tables = {
        "auth.users": ("id", "auth.users"),
        "profiles": ("id", "profiles"),
        "course_enrolments": ("student_id", "course_enrolments"),
        "practice_sessions": ("student_id", "practice_sessions"),
        "attempts": ("student_id", "attempts"),
        "learner_lesson_progress": ("student_id", "learner_lesson_progress"),
        "question_progress": ("student_id", "question_progress"),
    }
    snapshot = {}
    for key, (column, table) in tables.items():
        snapshot[key] = connection.execute(
            sql.SQL("select to_jsonb(t) from {} t where {} = %s order by to_jsonb(t)::text").format(
                sql.Identifier(*table.split(".")), sql.Identifier(column)
            ),
            (learner,),
        ).fetchall()
    snapshot["session_questions"] = connection.execute(
        # solution_shown (202612170083) is added by the upgrade with default true; it is checked separately.
        """select to_jsonb(q) - 'solution_shown' from session_questions q
           join practice_sessions s on s.id=q.practice_session_id
           where s.student_id=%s order by q.id""",
        (learner,),
    ).fetchall()
    return snapshot


def _seed_learner(connection, question_key, course_key, lesson_key):
    learner = uuid4()
    connection.execute(
        "insert into auth.users(id,email) values(%s,%s)", (learner, f"{learner}@example.test")
    )
    connection.execute(
        "insert into profiles(id,email,display_name) values(%s,%s,'Upgrade fixture')",
        (learner, f"{learner}@example.test"),
    )
    course_id, course_version = connection.execute(
        """select c.id,v.id from courses c join course_versions v on v.course_id=c.id
           where c.course_key=%s and v.is_current""",
        (course_key,),
    ).fetchone()
    connection.execute(
        "insert into course_enrolments(student_id,course_id,course_version_id) values(%s,%s,%s)",
        (learner, course_id, course_version),
    )
    bank_id, question_id, version_id = connection.execute(
        """select q.bank_id,q.id,v.id from math_questions q
           join math_question_versions v on v.question_id=q.id
           where q.stable_key=%s and v.is_current""",
        (question_key,),
    ).fetchone()
    practice_lesson = connection.execute(
        """select l.lesson_key from lesson_question_pool_items i
           join lesson_question_pools p on p.id=i.pool_id
           join unit_versions u on u.id=p.unit_version_id
           join lesson_versions v on v.id=p.lesson_version_id
           join course_lessons l on l.id=v.lesson_id
           where i.question_id=%s and u.course_version_id=%s""",
        (question_id, course_version),
    ).fetchone()[0]
    session = connection.execute(
        """insert into practice_sessions(student_id,bank_id,requested_question_count,scope)
           values(%s,%s,1,%s) returning id""",
        (learner, bank_id, Jsonb({"mode": "guided_practice", "lesson_key": practice_lesson})),
    ).fetchone()[0]
    item = connection.execute(
        """insert into session_questions(practice_session_id,question_version_id,position,selection_reason)
           values(%s,%s,1,'unseen') returning id""",
        (session, version_id),
    ).fetchone()[0]
    connection.execute(
        """insert into attempts(student_id,session_question_id,question_version_id,attempt_number,
                   idempotency_key,answers,result,is_correct,marks_awarded)
           values(%s,%s,%s,1,'upgrade-fixture','{"1":"0"}','{}',false,0)""",
        (learner, item, version_id),
    )
    connection.execute(
        """insert into question_progress(student_id,question_id,latest_question_version_id,
                   state,attempts_total,incorrect_total)
           values(%s,%s,%s,'attempting',1,1)""",
        (learner, question_id, version_id),
    )
    lesson_id, lesson_version = connection.execute(
        """select l.id,v.id from course_lessons l join lesson_versions v on v.lesson_id=l.id
           where l.lesson_key=%s and v.is_current""",
        (lesson_key,),
    ).fetchone()
    connection.execute(
        """insert into learner_lesson_progress(student_id,lesson_id,lesson_version_id)
           values(%s,%s,%s)""",
        (learner, lesson_id, lesson_version),
    )
    return learner


def test_bootstrap_upgrades_populated_predecessor_and_preserves_learner_pins(predecessor_database):
    target = predecessor_database
    catalogue = bootstrap_module.CourseCatalogue(ROOT, allow_drafts=True)
    reports = catalogue.reports
    bank_report = catalogue.review_catalogue_report
    prior_questions = {}
    new_since_predecessor = set()
    banks = []
    for bank in bank_report.banks:
        questions = []
        for question in bank.questions:
            if question.stable_key in UPGRADE_KEYS:
                question = _previous_question(question)
                prior_questions[question.stable_key] = question
            elif _uses_exact_surd(question):
                if question.revision == 1:
                    new_since_predecessor.add(question.stable_key)
                    continue  # new since the predecessor, so it was not there to upgrade
                question = _previous_question(question)
            questions.append(question)
        banks.append((bank.blueprint, questions))
    assert set(prior_questions) == UPGRADE_KEYS
    sec1 = reports["g3-sec1-math"]
    old_course = sec1.course.model_copy(deep=True)
    old_course.revision -= 1
    old_course.title = "Synthetic predecessor course"
    old_lessons = [lesson.model_copy(deep=True) for lesson in sec1.lessons]
    old_lesson = next(lesson for lesson in old_lessons if lesson.stable_key == "g1-lesson-01")
    old_lesson.revision -= 1
    old_lesson.title = "Synthetic predecessor lesson"
    for asset in old_lesson.assets:
        asset.path = asset.path.replace(
            f"-r{old_lesson.revision + 1}.", f"-r{old_lesson.revision}."
        )
    with psycopg.connect(target) as connection:
        CatalogueImporter(connection).import_all(bank_report.syllabus, banks)
        CourseImporter(connection).import_all(
            old_course, old_lessons, _without_questions(sec1.pools, new_since_predecessor)
        )
        sec2 = reports["g3-sec2-math"]
        sec2_course = sec2.course
        if new_since_predecessor:
            # Trimmed pools are a different snapshot, so they need an earlier course revision.
            sec2_course = sec2.course.model_copy(deep=True)
            sec2_course.revision -= 1
        CourseImporter(connection).import_all(
            sec2_course, sec2.lessons, _without_questions(sec2.pools, new_since_predecessor)
        )
        learner = _seed_learner(
            connection, "g5-l2-011", old_course.stable_key, old_lesson.stable_key
        )
        before = _learner_snapshot(connection, learner)
        old_assets = {key: _question_history(connection, key) for key in UPGRADE_KEYS}
        old_sections = connection.execute(
            """select s.id,s.content from lesson_sections s join lesson_versions v
               on v.id=s.lesson_version_id join course_lessons l on l.id=v.lesson_id
               where l.lesson_key=%s and v.revision=%s order by s.position""",
            (old_lesson.stable_key, old_lesson.revision),
        ).fetchall()
    pending = [
        p
        for p in (ROOT / "supabase/migrations").glob("*.sql")
        if p.stem.split("_", 1)[0] > PREDECESSOR_SCHEMA
    ]
    assert pending
    assert bootstrap_module.bootstrap(target, apply=False)["pending_migrations"] == len(pending)
    with psycopg.connect(target) as connection:
        assert (
            connection.execute(
                "select max(version) from supabase_migrations.schema_migrations"
            ).fetchone()[0]
            == PREDECESSOR_SCHEMA
        )
        assert _learner_snapshot(connection, learner) == before
    result = bootstrap_module.bootstrap(target, apply=True)
    assert result["status"] == "current"
    with psycopg.connect(target) as connection:
        assert _learner_snapshot(connection, learner) == before
        # Questions given up before the free plan existed showed their solution.
        assert connection.execute(
            """select bool_and(q.solution_shown) from session_questions q
               join practice_sessions s on s.id=q.practice_session_id where s.student_id=%s""",
            (learner,),
        ).fetchone()[0] is not False
        for key in UPGRADE_KEYS:
            history = _question_history(connection, key)
            current = next(
                q for bank in bank_report.banks for q in bank.questions if q.stable_key == key
            )
            assert history[: len(old_assets[key])] == old_assets[key]
            assert [row[1] for row in history] == [1, current.revision]
            assert history[-1][3:] == (current.assets[0].path, current.assets[0].sha256)
            assert connection.execute(
                """select v.revision,v.is_current from math_question_versions v
                   join math_questions q on q.id=v.question_id
                   where q.stable_key=%s order by v.revision""",
                (key,),
            ).fetchall() == [(1, False), (current.revision, True)]
        assert (
            connection.execute(
                """select s.id,s.content from lesson_sections s join lesson_versions v
               on v.id=s.lesson_version_id join course_lessons l on l.id=v.lesson_id
               where l.lesson_key=%s and v.revision=%s order by s.position""",
                (old_lesson.stable_key, old_lesson.revision),
            ).fetchall()
            == old_sections
        )
        versions = connection.execute(
            """select v.revision,v.is_current from lesson_versions v
               join course_lessons l on l.id=v.lesson_id where l.lesson_key=%s order by v.revision""",
            (old_lesson.stable_key,),
        ).fetchall()
        assert versions == [(old_lesson.revision, False), (old_lesson.revision + 1, True)]
        counts = _content_counts(connection)
    assert bootstrap_module.bootstrap(target, apply=False)["pending_migrations"] == 0
    assert bootstrap_module.bootstrap(target, apply=True) == result
    with psycopg.connect(target) as connection:
        assert _content_counts(connection) == counts
        assert _learner_snapshot(connection, learner) == before


def _content_counts(connection):
    tables = (
        "math_question_versions",
        "math_question_assets",
        "math_question_parts",
        "course_versions",
        "lesson_versions",
        "lesson_assets",
        "lesson_sections",
        "unit_version_lessons",
        "lesson_question_pool_items",
        "unit_checkpoint_pool_items",
        "english_objective_question_versions",
        "english_passage_versions",
    )
    return {
        table: connection.execute(
            sql.SQL("select count(*) from {}").format(sql.Identifier(table))
        ).fetchone()[0]
        for table in tables
    }


@pytest.fixture
def import_connection():
    with psycopg.connect(_database_url(), autocommit=True) as connection:
        with connection.transaction(force_rollback=True):
            yield connection


def _synthetic_question(suffix):
    question = Question.model_validate_json(
        (
            ROOT
            / "backend_resources/question_bank/g3_math/secondary_2/g5/v2/questions/g5-l3-951.json"
        ).read_text()
    )
    question.stable_key = f"g5-l3-{suffix}"
    question.revision = 1
    question.assets[0].path = f"assets/upgrade-{uuid4().hex}.svg"
    return question


def test_import_asset_collision_rolls_back_the_whole_batch(import_connection):
    connection = import_connection
    importer = QuestionImporter(connection)
    old = _synthetic_question(991)
    importer.import_all([old])
    before = _question_history(connection, old.stable_key)
    first = _synthetic_question(992)
    collision = old.model_copy(deep=True)
    collision.revision = 2
    collision.title = "Changed diagram revision"
    collision.assets[0].sha256 = "a" * 64
    with pytest.raises(psycopg.errors.UniqueViolation) as error:
        importer.import_all([first, collision])
    assert "storage_path" in error.value.diag.constraint_name
    assert _question_history(connection, old.stable_key) == before
    assert _question_history(connection, first.stable_key) == []
    assert (
        connection.execute(
            "select count(*) from math_questions where stable_key=%s", (first.stable_key,)
        ).fetchone()[0]
        == 0
    )
    assert (
        connection.execute(
            "select is_current from math_question_versions where id=%s", (before[0][0],)
        ).fetchone()[0]
        is True
    )
    collision.assets[0].path = old.assets[0].path.replace(".svg", "-r2.svg")
    assert [row["status"] for row in importer.import_all([first, collision])] == ["imported"] * 2
    history = _question_history(connection, old.stable_key)
    assert history[0] == before[0]
    assert [row[1] for row in history] == [1, 2]
    counts = _content_counts(connection)
    assert [row["status"] for row in importer.import_all([first, collision])] == ["unchanged"] * 2
    assert _content_counts(connection) == counts
    assert _question_history(connection, old.stable_key) == history


def test_changed_existing_revision_rolls_back_earlier_imports(import_connection):
    connection = import_connection
    importer = QuestionImporter(connection)
    old = _synthetic_question(993)
    importer.import_all([old])
    before = _question_history(connection, old.stable_key)
    changed = old.model_copy(deep=True)
    changed.title = "Illegal rewrite of an imported revision"
    changed.difficulty = 1 if old.difficulty != 1 else 2
    first = _synthetic_question(994)
    with pytest.raises(ValueError, match="increment revision instead of overwriting"):
        importer.import_all([first, changed])
    assert _question_history(connection, old.stable_key) == before
    assert (
        connection.execute(
            "select difficulty from math_questions where stable_key=%s",
            (old.stable_key,),
        ).fetchone()[0]
        == old.difficulty
    )
    assert (
        connection.execute(
            "select count(*) from math_questions where stable_key=%s", (first.stable_key,)
        ).fetchone()[0]
        == 0
    )


def test_course_import_conflict_restores_prior_versions_and_mappings(import_connection):
    connection = import_connection
    report = bootstrap_module.CourseCatalogue(ROOT, allow_drafts=True).reports["g3-sec1-math"]
    course = report.course.model_copy(deep=True)
    course.revision += 1
    lessons = [lesson.model_copy(deep=True) for lesson in report.lessons]
    lessons[0].revision += 1
    lessons[0].summary = "Synthetic newly authored lesson revision"
    lessons[-1].summary = "Illegal rewrite without incrementing the last lesson revision"
    counts = _content_counts(connection)
    before = connection.execute(
        "select id,content_sha256,is_current from lesson_versions order by id"
    ).fetchall()
    courses = connection.execute(
        "select id,content_sha256,is_current from course_versions order by id"
    ).fetchall()
    with pytest.raises(ValueError, match="increment revision instead of overwriting"):
        CourseImporter(connection).import_all(course, lessons, report.pools)
    assert _content_counts(connection) == counts
    assert (
        connection.execute(
            "select id,content_sha256,is_current from lesson_versions order by id"
        ).fetchall()
        == before
    )
    assert (
        connection.execute(
            "select id,content_sha256,is_current from course_versions order by id"
        ).fetchall()
        == courses
    )
