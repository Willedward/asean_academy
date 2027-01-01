"""Mixed islands exercise the same learner endpoints as ordinary topic lessons."""

import asyncio
import copy
import json
from pathlib import Path

import httpx
import pytest
from question_bank.mixed_islands import MixedEdition, attach_mixed_island
from question_bank.practice import solution_for

from learning_api.config import Settings
from learning_api.course_catalogue import COURSE_CATALOGUE_ROOT, CourseCatalogue
from learning_api.main import create_app

ROOT = Path(__file__).resolve().parents[3]
CATALOGUE = CourseCatalogue(ROOT, allow_drafts=True)


def request(app, method, path, **kwargs):
    async def send():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send())


def build_mixed_catalogue(tmp_path):
    catalogue = CourseCatalogue(ROOT, allow_drafts=True, mixed_islands_enabled=True)
    reports = copy.deepcopy(CATALOGUE.reports)
    for year in (1, 2):
        report = reports[f"g3-sec{year}-math"]
        source = next((ROOT / COURSE_CATALOGUE_ROOT / f"secondary_{year}").glob("*/v1"))
        target = tmp_path / f"sec{year}"
        (target / "mixed").mkdir(parents=True)
        edition = json.loads((source / "mixed/edition.json").read_text())
        edition["status"] = "published"
        (target / "mixed/edition.json").write_text(json.dumps(edition))
        lesson = json.loads((source / f"mixed/mixed{year}-lesson-01.json").read_text())
        lesson["status"] = "published"
        lesson["provenance"].update(
            reviewed_at="2026-12-08T00:00:00Z", reviewed_by="Local test fixture"
        )
        (target / f"mixed/mixed{year}-lesson-01.json").write_text(json.dumps(lesson))
        selected = {
            item["key"] for role in ("practice", "checkpoint", "mock") for item in edition[role]
        }
        for bank in report.bank_reports.values():
            bank.questions = [
                q.model_copy(update={"status": "published"}) if q.stable_key in selected else q
                for q in bank.questions
            ]
        attach_mixed_island(report, target)
    catalogue.reports = reports
    return catalogue


@pytest.fixture
def mixed_catalogue(tmp_path):
    return build_mixed_catalogue(tmp_path)


def application(tmp_path, catalogue):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=(),
            log_level="ERROR",
            repository_root=ROOT,
            allow_draft_content=True,
            practice_database=tmp_path / "practice.db",
            development_learner_id="mixed-test-learner",
            mixed_islands_enabled=True,
        )
    )
    app.state.course_catalogue = catalogue
    return app


@pytest.mark.parametrize("year", [1, 2])
def test_default_and_draft_editions_are_unavailable(year, draft_content):
    assert CATALOGUE.report_for_unit(f"g3-sec{year}-mixed") is None
    # Without draft content (as in production) a draft edition stays out of the course.
    published_only = CourseCatalogue(
        draft_content, allow_drafts=False, mixed_islands_enabled=True
    )
    assert published_only.report_for_lesson(f"mixed{year}-lesson-01") is None


@pytest.mark.parametrize("year", [1, 2])
def test_published_editions_are_shown_without_draft_content(year):
    published_only = CourseCatalogue(ROOT, allow_drafts=False, mixed_islands_enabled=True)
    assert published_only.report_for_lesson(f"mixed{year}-lesson-01") is not None


@pytest.mark.parametrize("year", [1, 2])
def test_review_site_shows_draft_editions(year):
    # The staff review site allows draft content, so reviewers can walk through the island.
    preview = CourseCatalogue(ROOT, allow_drafts=True, mixed_islands_enabled=True)
    assert preview.report_for_lesson(f"mixed{year}-lesson-01") is not None


def finish_topic_islands(database, report, learner="mixed-test-learner", *, leave_out=None):
    """Pass every topic island's checkpoint except `leave_out`, which stays at Learned."""
    import sqlite3

    with sqlite3.connect(database) as conn:
        conn.executemany(
            """insert or replace into learner_lesson_progress(
                learner_id, lesson_key, lesson_revision, state, checkpoint_passed, started_at,
                updated_at) values (?, ?, ?, ?, ?, '2026-12-01', '2026-12-01')""",
            [
                (learner, lesson.stable_key, lesson.revision, "proficient", 0)
                if lesson.unit_key == leave_out
                else (learner, lesson.stable_key, lesson.revision, "mastered", 1)
                for lesson in report.lessons
                if not lesson.unit_key.endswith("-mixed")
            ],
        )


@pytest.mark.parametrize("year", [1, 2])
def test_locked_until_every_topic_island_is_finished(tmp_path, mixed_catalogue, year):
    app = application(tmp_path, mixed_catalogue)
    report = mixed_catalogue.reports[f"g3-sec{year}-math"]
    lesson_key = f"mixed{year}-lesson-01"

    def entry():
        units = request(app, "GET", f"/api/v1/courses/g3-sec{year}-math/map").json()["units"]
        return units[-1]["lessons"][0]["unlocked"]

    def practise():
        return request(
            app,
            "POST",
            "/api/v1/practice-sessions",
            json={"mode": "guided_practice", "lesson_key": lesson_key},
            headers={"Idempotency-Key": "locked-mixed"},
        )

    assert entry() is False
    assert practise().json()["error"]["code"] == "lesson_locked"
    # One checkpoint still to pass: every lesson is Learned, but the island is not finished.
    last = [unit.stable_key for unit in report.course.units if unit.topic_code != "MIXED"][-1]
    finish_topic_islands(tmp_path / "practice.db", report, leave_out=last)
    assert entry() is False
    started = request(app, "POST", f"/api/v1/lessons/{lesson_key}/start")
    assert started.status_code == 409
    assert "every island" in started.json()["error"]["message"]
    finish_topic_islands(tmp_path / "practice.db", report)
    assert entry() is True
    assert practise().status_code == 201


@pytest.mark.parametrize("year", [1, 2])
def test_full_learner_flow_and_resume_preserve_topic_progress(tmp_path, mixed_catalogue, year):
    app = application(tmp_path, mixed_catalogue)
    lesson_key, unit_key = f"mixed{year}-lesson-01", f"g3-sec{year}-mixed"
    course = request(app, "GET", f"/api/v1/courses/g3-sec{year}-math/map")
    assert course.status_code == 200, course.text
    assert course.json()["units"][-1]["stable_key"] == unit_key
    finish_topic_islands(
        tmp_path / "practice.db", mixed_catalogue.reports[f"g3-sec{year}-math"]
    )
    lesson = request(app, "GET", f"/api/v1/lessons/{lesson_key}").json()
    assert lesson["sections"][0]["type"] == "worked_example"
    assert lesson["practice"]["available"]
    assert request(app, "POST", f"/api/v1/lessons/{lesson_key}/start").status_code == 200
    assert (
        request(
            app,
            "PUT",
            f"/api/v1/lessons/{lesson_key}/sections/worked-example/completion",
            json={"completed": True},
        ).status_code
        == 200
    )
    before = request(app, "GET", "/api/v1/progress").json()
    # Mixed checkpoint is locked until its own practice is proficient.
    locked = request(
        app,
        "POST",
        "/api/v1/practice-sessions",
        headers={"Idempotency-Key": "locked"},
        json={"unit_key": unit_key, "mode": "checkpoint"},
    )
    assert locked.status_code == 409
    questions = {q.stable_key: q for q in mixed_catalogue.all_questions}
    served = []
    for mode in ("guided_practice", "checkpoint"):
        payload = {
            "mode": mode,
            "lesson_key" if mode == "guided_practice" else "unit_key": lesson_key
            if mode == "guided_practice"
            else unit_key,
        }
        created = request(
            app,
            "POST",
            "/api/v1/practice-sessions",
            json=payload,
            headers={"Idempotency-Key": mode},
        )
        assert created.status_code == 201, created.text
        session_id = created.json()["session_id"]
        replay = request(
            app,
            "POST",
            "/api/v1/practice-sessions",
            json=payload,
            headers={"Idempotency-Key": mode + "-resume"},
        )
        assert replay.json()["session_id"] == session_id
        assert request(app, "GET", f"/api/v1/practice-sessions/{session_id}").status_code == 200
        keys = []
        while True:
            current = request(app, "GET", f"/api/v1/practice-sessions/{session_id}/next").json()
            if current["status"] == "completed":
                break
            q = current["question"]
            assert "canonical_answer" not in json.dumps(q)
            keys.append(q["stable_key"])
            answers = {
                str(p["position"]): p["canonical_answer"]
                for p in solution_for(questions[q["stable_key"]])["parts"]
            }
            result = request(
                app,
                "POST",
                "/api/v1/attempts",
                headers={"Idempotency-Key": mode + q["stable_key"]},
                json={
                    "session_id": session_id,
                    "question_key": q["stable_key"],
                    "question_revision": q["revision"],
                    "answers": answers,
                },
            )
            assert result.status_code == 200, result.text
            assert result.json()["correct"]
        served.append(set(keys))
    assert not served[0] & served[1]
    report = mixed_catalogue.reports[f"g3-sec{year}-math"]
    assert not set.union(*served) & {q.stable_key for q in report.mixed_mock_questions}
    after = request(app, "GET", "/api/v1/progress").json()
    assert next(c for c in after["checkpoints"] if c["unit_key"] == unit_key)["state"] == "passed"
    assert (
        next(item for item in after["lessons"] if item["lesson_key"] == lesson_key)["state"]
        == "mastered"
    )
    topic_before = [
        item for item in before["lessons"] if not item["lesson_key"].startswith("mixed")
    ]
    topic_after = [item for item in after["lessons"] if not item["lesson_key"].startswith("mixed")]
    assert topic_before == topic_after


def test_edition_cannot_move_a_practised_question_to_mock():
    path = next((ROOT / COURSE_CATALOGUE_ROOT).glob("**/mixed/edition.json"))
    data = json.loads(path.read_text())
    data["mock"].append(data["practice"][0])
    with pytest.raises(ValueError, match="cannot be allocated"):
        MixedEdition.model_validate(data)


def test_wrong_year_access_is_rejected(tmp_path, mixed_catalogue):
    from learning_api.progress_repository import ProgressError, SQLiteProgressRepository
    from learning_api.progress_service import ProgressService

    repo = SQLiteProgressRepository(tmp_path / "access.db")
    repo.active_course_keys = lambda learner: ["g3-sec1-math"]
    service = ProgressService(mixed_catalogue, repo, "one-year-learner")
    with pytest.raises(ProgressError, match="not found"):
        service.start_lesson("mixed2-lesson-01")


@pytest.mark.postgres
def test_postgres_import_and_both_years_resume(tmp_path, mixed_catalogue, request):
    import os
    from uuid import uuid4

    import psycopg
    from question_bank.catalogue_repository import CatalogueImporter
    from question_bank.course_repository import CourseImporter

    from learning_api.practice_service import PracticeService
    from learning_api.progress_repository import PostgresProgressRepository
    from learning_api.progress_service import ProgressService

    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("Requires a disposable migrated PostgreSQL database")

    def restore_catalogue():
        # Other PostgreSQL tests share this disposable database and use the default-off catalogue.
        with psycopg.connect(url) as conn:
            banks = [
                bank
                for report in CATALOGUE.reports.values()
                for bank in report.bank_reports.values()
            ]
            CatalogueImporter(conn).import_all(
                banks[0].catalogue, [(bank.blueprint, bank.questions) for bank in banks]
            )
            for report in CATALOGUE.reports.values():
                CourseImporter(conn).import_all(report.course, report.lessons, report.pools)

    request.addfinalizer(restore_catalogue)
    learner = str(uuid4())
    email = f"mixed-{learner}@example.test"
    with psycopg.connect(url) as conn:
        bank_reports = [
            bank
            for report in mixed_catalogue.reports.values()
            for bank in report.bank_reports.values()
        ]
        CatalogueImporter(conn).import_all(
            bank_reports[0].catalogue, [(bank.blueprint, bank.questions) for bank in bank_reports]
        )
        for report in CATALOGUE.reports.values():
            CourseImporter(conn).import_all(report.course, report.lessons, report.pools)
        for report in mixed_catalogue.reports.values():
            CourseImporter(conn).import_all(report.course, report.lessons, report.pools)
            CourseImporter(conn).import_all(report.course, report.lessons, report.pools)
        conn.execute("insert into auth.users(id,email) values(%s,%s)", (learner, email))
        conn.execute(
            "insert into profiles(id,display_name,email) values(%s,'Mixed local test',%s)",
            (learner, email),
        )
        for report in CATALOGUE.reports.values():
            conn.execute(
                """insert into course_enrolments(student_id,course_id,course_version_id)
                select %s,c.id,v.id from courses c join course_versions v on v.course_id=c.id
                where c.course_key=%s and v.revision=%s""",
                (learner, report.course.stable_key, report.course.revision),
            )
        # Existing learners keep enrolments pinned to the earlier course revision.
        # Both editions remain alongside their earlier course revisions.
        assert (
            conn.execute("select count(*) from course_units where topic_id is null").fetchone()[0]
            == 2
        )
    progress = ProgressService(mixed_catalogue, PostgresProgressRepository(url), learner)
    practice = PracticeService(
        ROOT, tmp_path / "unused.db", mixed_catalogue, progress, allow_drafts=True, database_url=url
    )
    from psycopg.rows import dict_row
    from question_bank.practice import PracticeError

    from learning_api.curriculum_admin import preview_transition

    old_progress = ProgressService(CATALOGUE, PostgresProgressRepository(url), learner)
    for report in CATALOGUE.reports.values():
        old_progress.start_lesson(report.course.units[0].lessons[0].stable_key)
    finish_topic_islands_postgres(url, learner)
    with psycopg.connect(url) as conn:
        evidence = conn.execute(
            "select lesson_id, lesson_version_id, state from learner_lesson_progress where student_id=%s order by lesson_id",
            (learner,),
        ).fetchall()
    for year in (1, 2):
        key = f"mixed{year}-lesson-01"
        with pytest.raises(PracticeError) as blocked:
            practice.create_lesson_session(
                lesson_key=key,
                mode="guided_practice",
                question_count=None,
                idempotency_key=key + "-old-pin",
            )
        assert blocked.value.code == "course_revision_update_required"
        with psycopg.connect(url, row_factory=dict_row) as conn:
            report = mixed_catalogue.reports[f"g3-sec{year}-math"]
            preview, target = preview_transition(
                conn, learner, report.course.stable_key, report.course.revision
            )
            assert preview["allowed"], preview
            # Simulate the explicitly approved enrolment update only in this disposable fixture.
            conn.execute(
                "update course_enrolments set course_version_id=%s where student_id=%s and course_id=(select course_id from course_versions where id=%s)",
                (target, learner, target),
            )
    with psycopg.connect(url) as conn:
        assert (
            evidence
            == conn.execute(
                "select lesson_id, lesson_version_id, state from learner_lesson_progress where student_id=%s order by lesson_id",
                (learner,),
            ).fetchall()
        )
    for year in (1, 2):
        key = f"mixed{year}-lesson-01"
        created = practice.create_lesson_session(
            lesson_key=key, mode="guided_practice", question_count=None, idempotency_key=key
        )
        resumed = practice.create_lesson_session(
            lesson_key=key,
            mode="guided_practice",
            question_count=None,
            idempotency_key=key + "-resume",
        )
        assert created["session_id"] == resumed["session_id"]
        current = practice.next_question(created["session_id"])
        q = next(
            q
            for q in mixed_catalogue.all_questions
            if q.stable_key == current["question"]["stable_key"]
        )
        answers = {str(p["position"]): p["canonical_answer"] for p in solution_for(q)["parts"]}
        result = practice.submit_attempt(
            session_id=created["session_id"],
            question_key=q.stable_key,
            question_revision=q.revision,
            answers=answers,
            idempotency_key=key + "-answer",
        )
        assert result["correct"]


def finish_topic_islands_postgres(url, learner):
    """Every topic lesson of the learner's enrolled courses is mastered, checkpoints passed."""
    import psycopg

    with psycopg.connect(url) as conn:
        conn.execute(
            """insert into learner_lesson_progress(
                student_id, lesson_id, lesson_version_id, state, checkpoint_passed)
            select %s, lesson.id, version.id, 'mastered', true
            from course_lessons lesson
            join lateral (select id from lesson_versions where lesson_id = lesson.id
                order by revision desc limit 1) version on true
            where lesson.lesson_key not like 'mixed%%'
            on conflict (student_id, lesson_id)
            do update set state = 'mastered', checkpoint_passed = true""",
            (learner,),
        )


def test_mixed_review_queue_and_publication_dependencies(monkeypatch):
    from unittest.mock import MagicMock

    from learning_api import content_review

    monkeypatch.setattr(content_review, "_snapshot", lambda conn: ({}, {}))
    queue = content_review.list_review_queue(
        MagicMock(),
        CATALOGUE,
        kind="mixed_island",
        source_status=None,
        review_state=None,
        search=None,
        limit=10,
        offset=0,
    )
    assert queue["total"] == 2
    assert all(not item["can_request_publication"] for item in queue["items"])
    for item in content_review.catalogue_review_items(CATALOGUE):
        if item.kind != "mixed_island":
            continue
        # A lesson, 8 practice, 6 checkpoint and 3-4 mock reservations: one medium mixed question
        # per level and paper where the d3/hard = 50/50 marks allow it.
        assert len(item.review_dependencies) - (1 + 8 + 6) in {3, 4}
        assert {d["kind"] for d in item.review_dependencies} == {"lesson", "question"}
        public = content_review.student_preview(CATALOGUE, item.kind, item.stable_key)
        assert "canonical_answer" not in json.dumps(public)
        assert "sha256" not in json.dumps(public)


def test_wrong_year_http_access_returns_not_found(tmp_path, mixed_catalogue, monkeypatch):
    from learning_api.progress_repository import SQLiteProgressRepository

    monkeypatch.setattr(
        SQLiteProgressRepository, "active_course_keys", lambda self, learner: ["g3-sec1-math"]
    )
    app = application(tmp_path, mixed_catalogue)
    for path in ("/api/v1/courses/g3-sec2-math/map", "/api/v1/lessons/mixed2-lesson-01"):
        response = request(app, "GET", path)
        assert response.status_code == 404, response.text


def test_changed_question_invalidates_pinned_edition(tmp_path):
    report = copy.deepcopy(CATALOGUE.reports["g3-sec1-math"])
    source = next((ROOT / COURSE_CATALOGUE_ROOT / "secondary_1").glob("*/v1"))
    edition = json.loads((source / "mixed/edition.json").read_text())
    selected = edition["practice"][0]["key"]
    for bank in report.bank_reports.values():
        bank.questions = [
            q.model_copy(update={"revision": q.revision + 1}) if q.stable_key == selected else q
            for q in bank.questions
        ]
    with pytest.raises(ValueError, match="differs from the pinned"):
        attach_mixed_island(report, source)
