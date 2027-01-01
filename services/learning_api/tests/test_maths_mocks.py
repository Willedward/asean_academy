"""Real mock API boundary: protected questions, immutable snapshots and owned timed attempts."""

import copy
import json
import os
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.maths_mocks import MockItem, load_forms, resolve_form
from question_bank.practice import solution_for
from question_bank.repository import content_hash
from test_mixed_islands import CATALOGUE, ROOT, request

from learning_api.config import Settings
from learning_api.dependencies import current_learner, enrolled_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app
from learning_api.maths_mocks import MathsMockRepository, MockError, load_papers, snapshot

PAPER = "maths-sec3-mock-01"


def published_papers(catalogue):
    """Published in-memory copies of every paper, with synthetic review details."""
    return [publish(form, catalogue) for form in load_forms(ROOT)]


def published_paper(catalogue, key=PAPER):
    return next(p for p in published_papers(catalogue) if p[0].stable_key == key)


def publish(form, catalogue):
    questions = resolve_form(form, catalogue, published=False)
    return form.model_copy(update={"status": "published"}), [
        q.model_copy(
            update={
                "status": "published",
                "provenance": q.provenance.model_copy(
                    update={
                        "reviewed_at": datetime(2026, 12, 9, tzinfo=UTC),
                        "reviewed_by": "Synthetic local fixture",
                    }
                ),
            }
        )
        for q in questions
    ]


def test_forms_are_closed_and_reference_both_years_without_protected_items(draft_content):
    papers = load_papers(CATALOGUE)
    assert len(papers) == 4
    # The review site allows drafts, so reviewers can sit the draft papers.
    assert all(questions for _, questions in papers)
    from learning_api.course_catalogue import CourseCatalogue

    # The papers are published, so production (no drafts) shows them; draft papers stay hidden.
    published_only = CourseCatalogue(ROOT, allow_drafts=False)
    assert all(questions for _, questions in load_papers(published_only))
    drafts_hidden = CourseCatalogue(draft_content, allow_drafts=False)
    assert not any(questions for _, questions in load_papers(drafts_hidden))
    keys = []
    for form, _ in papers:
        selected = resolve_form(form, CATALOGUE, published=False)
        keys += [q.stable_key for q in selected]
        marks = Counter()
        for q in selected:
            marks[q.school_level] += q.total_marks
        assert marks == {"secondary_1": 40, "secondary_2": 40}
        review_only = {k for r in CATALOGUE.reports.values() for k in r.review_only_keys}
        mixed = [q for q in selected if 801 <= int(q.stable_key.rsplit("-", 1)[1]) <= 899]
        # One medium mixed question per level where the marks allow it; every other question is
        # a mock-reserve one, so nothing in a paper is ever met in practice.
        assert 1 <= len(mixed) <= 2
        assert all(q.stable_key in review_only for q in selected)
    assert len(keys) == len(set(keys))
    form = papers[0][0]
    with pytest.raises(ValueError, match="Mock pin changed"):
        resolve_form(
            form.model_copy(update={"items": [form.items[0].model_copy(update={"revision": 999})]}),
            CATALOGUE,
        )
    published, _ = published_paper(CATALOGUE)
    assert resolve_form(published, CATALOGUE)
    # A published form alone is insufficient: its questions must be published too.
    draft_questions = CourseCatalogue(draft_content, allow_drafts=True)
    assert not resolve_form(published, draft_questions)


def test_snapshot_has_no_answers_hints_identities_or_private_diagrams():
    form, questions = published_paper(CATALOGUE)
    paper = snapshot(form, questions, CATALOGUE)
    public = json.dumps(paper["public"])
    for secret in (
        "canonical_answer",
        "canonical_expression",
        '"solution"',
        '"hints"',
        '"difficulty"',
        '"title"',
        '"stable_key"',
        '"path"',
    ):
        assert secret not in public
    assert all(q.stable_key not in public for q in questions)
    assert len(paper["public"]) == len(questions)
    assert paper["assets"]


@pytest.fixture(scope="module")
def database():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL")
    name = "maths_mock_" + uuid4().hex + "_test"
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
        with psycopg.connect(url, autocommit=True) as conn:
            conn.execute(helper)
            for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                conn.execute(migration.read_text())
            with conn.transaction():
                conn.execute("set local session_replication_role=replica")
                for year in (1, 2):
                    course, version = uuid4(), uuid4()
                    conn.execute(
                        """insert into courses(id,programme_id,curriculum_version_id,course_key,school_level,subject)
                        values(%s,%s,%s,%s,%s,'Mathematics')""",
                        (course, uuid4(), uuid4(), f"g3-sec{year}-math", f"secondary_{year}"),
                    )
                    conn.execute(
                        """insert into course_versions(id,course_id,revision,schema_version,title,description,content_sha256,provenance,authored_at,status)
                        values(%s,%s,1,'1','Synthetic','Synthetic',%s,'{}',now(),'published')""",
                        (version, course, "0" * 64),
                    )
        yield url
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def learner(url, years=(1, 2)):
    identity = uuid4()
    with psycopg.connect(url) as conn:
        email = f"{identity}@example.test"
        conn.execute("insert into auth.users(id,email) values(%s,%s)", (identity, email))
        conn.execute(
            "insert into profiles(id,email,display_name) values(%s,%s,%s)",
            (identity, email, "Synthetic mock learner"),
        )
        for year in years:
            conn.execute(
                """insert into course_enrolments(student_id,course_id,course_version_id)
                select %s,c.id,v.id from courses c join course_versions v on v.course_id=c.id
                where c.course_key=%s""",
                (identity, f"g3-sec{year}-math"),
            )
    return identity


@pytest.fixture
def repo(database, monkeypatch):
    papers = published_papers(CATALOGUE)
    monkeypatch.setattr("learning_api.maths_mocks.load_papers", lambda catalogue: papers)
    return MathsMockRepository(database, CATALOGUE)


@pytest.mark.postgres
def test_owned_resume_marking_idempotency_and_no_progress_changes(repo):
    person = learner(repo.database_url)
    other = learner(repo.database_url)
    key = str(uuid4())
    _, questions = published_paper(CATALOGUE)
    count = len(questions)
    session = repo.start(person, key, PAPER)
    sid = session["session_id"]
    assert session["paper_key"] == PAPER
    assert len(session["items"]) == count
    assert repo.start(person, key, PAPER)["session_id"] == sid
    assert repo.start(person, str(uuid4()), PAPER)["session_id"] == sid
    with pytest.raises(MockError, match="another paper"):
        repo.start(person, key, "maths-sec3-mock-02")
    # A different paper is a separate attempt, open at the same time.
    second = repo.start(person, str(uuid4()), "maths-sec3-mock-02")
    assert second["session_id"] != sid and second["paper_key"] == "maths-sec3-mock-02"
    with pytest.raises(MockError, match="not found"):
        repo.start(person, str(uuid4()), "maths-sec3-mock-99")
    with pytest.raises(MockError, match="not found"):
        repo.session(other, sid)
    with pytest.raises(MockError, match="Both maths years"):
        repo.start(learner(repo.database_url, (1,)), str(uuid4()), PAPER)
    revision = 0
    for pos, q in enumerate(questions, 1):
        answers = {str(p["position"]): p["canonical_answer"] for p in solution_for(q)["parts"]}
        saved = repo.save(person, sid, pos, answers, pos == 1, revision)
        revision = saved["response_revision"]
        assert saved["result"] is None
    resumed = repo.session(person, sid)
    assert resumed["deadline_at"] == session["deadline_at"]
    assert resumed["answers"]["1"]["flagged"]
    assert (
        repo.save(
            person, sid, count, resumed["answers"][str(count)]["answers"], False, revision - 1
        )[
            "response_revision"
        ]
        == revision
    )
    with pytest.raises(MockError, match="another tab"):
        repo.save(person, sid, 1, {"1": "999"}, False, 0)
    result = repo.session(person, sid, submit=True)
    assert result["result"]["marks_awarded"] == sum(q.total_marks for q in questions)
    assert not result["items"] and not result["answers"]
    assert repo.session(person, sid, submit=True)["result"] == result["result"]
    assert repo.start(person, key, PAPER)["result"] == result["result"]
    assert repo.save(person, sid, 1, {"1": "0"}, False, revision)["result"] == result["result"]
    listing = repo.availability(person)
    assert listing["available"] and len(listing["papers"]) == 4
    first, other_paper = listing["papers"][0], listing["papers"][1]
    assert first["paper_key"] == PAPER and first["marks"] == 80
    assert first["open_session_id"] is None
    assert [h["result"] for h in first["history"]] == [result["result"]]
    assert other_paper["open_session_id"] == second["session_id"] and not other_paper["history"]
    assert "stable_key" not in json.dumps(listing, default=str)
    with psycopg.connect(repo.database_url) as conn:
        assert (
            conn.execute(
                "select count(*) from learner_lesson_progress where student_id=%s", (person,)
            ).fetchone()[0]
            == 0
        )
        with pytest.raises(psycopg.Error, match="immutable"):
            conn.execute("update maths_mock_sessions set snapshot='{}' where id=%s", (sid,))


@pytest.mark.postgres
def test_timeout_snapshot_assets_and_concurrent_start(repo, monkeypatch):
    person = learner(repo.database_url)
    paper = next(
        form.stable_key
        for form, questions in published_papers(CATALOGUE)
        if any(q.assets for q in questions)
    )
    with ThreadPoolExecutor(max_workers=2) as pool:
        sessions = list(pool.map(lambda _: repo.start(person, str(uuid4()), paper), range(2)))
    assert sessions[0]["session_id"] == sessions[1]["session_id"]
    session = sessions[0]
    sid = session["session_id"]
    asset = next(a["asset_key"] for q in session["items"] for a in q["assets"])
    data, mime = repo.asset(person, sid, asset)
    assert data and mime in ("image/svg+xml", "image/png", "image/webp")
    with pytest.raises(MockError):
        repo.asset(learner(repo.database_url), sid, asset)
    monkeypatch.setattr(
        "learning_api.maths_mocks.load_papers",
        lambda _: (_ for _ in ()).throw(ValueError("changed catalogue")),
    )
    assert repo.session(person, sid)["items"] == session["items"]  # Resume reads original snapshot
    monkeypatch.setattr(repo, "now", lambda conn: session["deadline_at"] + timedelta(seconds=1))
    expired = repo.save(person, sid, 1, {"1": "42"}, False, 0)
    assert expired["result"] == {
        "marks_awarded": 0,
        "marks_available": sum(q["total_marks"] for q in session["items"]),
        "expired": True,
    }
    with pytest.raises(MockError):
        repo.asset(person, sid, asset)


@pytest.mark.postgres
def test_api_feature_gate_save_validation_and_cache(repo):
    person = learner(repo.database_url)
    app = create_app(
        Settings(
            environment="test",
            cors_origins=(),
            log_level="ERROR",
            repository_root=ROOT,
            database_url=repo.database_url,
            allow_draft_content=True,
            maths_mocks_enabled=True,
        )
    )
    identity = AuthenticatedLearner(
        str(person), "authenticated", f"{person}@example.test", source="development"
    )
    app.dependency_overrides[enrolled_learner] = lambda: identity
    app.dependency_overrides[current_learner] = lambda: identity
    app.state.course_catalogue = CATALOGUE
    missing = request(
        app, "POST", "/api/v1/maths-mocks/sessions", headers={"Idempotency-Key": str(uuid4())}
    )
    assert missing.status_code == 422
    listing = request(app, "GET", "/api/v1/maths-mocks/availability")
    assert [p["paper_key"] for p in listing.json()["papers"]] == [
        f"maths-sec3-mock-0{n}" for n in range(1, 5)
    ]
    start = request(
        app,
        "POST",
        "/api/v1/maths-mocks/sessions",
        headers={"Idempotency-Key": str(uuid4())},
        json={"paper_key": "maths-sec3-mock-03"},
    )
    assert start.status_code == 201, start.text
    assert start.json()["paper_key"] == "maths-sec3-mock-03"
    assert start.headers["cache-control"] == "private, no-store"
    session = start.json()
    sid = session["session_id"]
    assert "canonical" not in start.text
    response = request(
        app,
        "PUT",
        f"/api/v1/maths-mocks/sessions/{sid}/responses/1",
        json={"answers": {"99": "2"}, "expected_revision": 0},
    )
    assert response.status_code == 422
    response = request(
        app,
        "PUT",
        f"/api/v1/maths-mocks/sessions/{sid}/responses/1",
        json={"answers": {"1": "x" * 501}, "expected_revision": 0},
    )
    assert response.status_code == 422
    app.state.settings = Settings(
        environment="test", cors_origins=(), log_level="ERROR", database_url=repo.database_url
    )
    assert request(app, "GET", "/api/v1/maths-mocks/availability").json()["available"] is False
    assert request(app, "GET", f"/api/v1/maths-mocks/sessions/{sid}").status_code == 404


def test_mock_review_requires_both_dimensions_on_every_pinned_question(draft_content):
    from datetime import UTC, datetime

    from learning_api.content_review import _serialize_item, catalogue_review_items
    from learning_api.course_catalogue import CourseCatalogue

    # Start from unreviewed drafts: published papers cannot request publication again.
    drafts = CourseCatalogue(draft_content, allow_drafts=True)
    mocks = [i for i in catalogue_review_items(drafts) if i.kind == "maths_mock"]
    assert [i.stable_key for i in mocks] == [f"maths-sec3-mock-0{n}" for n in range(1, 5)]
    item = mocks[0]
    assert len(item.review_dependencies) == len(published_paper(CATALOGUE)[1])
    now = datetime(2026, 12, 9, tzinfo=UTC)
    reviews = {}
    for kind, key, fingerprint in [(item.kind, item.stable_key, item.fingerprint)] + [
        (d["kind"], d["stable_key"], d["fingerprint"]) for d in item.review_dependencies
    ]:
        for dimension in ("mathematics", "editorial"):
            reviews[(kind, key, fingerprint, dimension)] = {
                "dimension": dimension,
                "decision": "approved",
                "created_at": now,
                "reviewer_id": str(uuid4()),
                "reviewer_email": "review@example.test",
                "reviewer_role": "academic_admin",
                "notes": "Synthetic review",
            }
    assert _serialize_item(item, reviews, {})["can_request_publication"]
    dependency = item.review_dependencies[-1]
    del reviews[("question", dependency["stable_key"], dependency["fingerprint"], "editorial")]
    assert not _serialize_item(item, reviews, {})["can_request_publication"]


@pytest.mark.postgres
def test_mock_storage_is_private_and_account_erasure_cascades(repo):
    person = learner(repo.database_url)
    repo.start(person, str(uuid4()), PAPER)
    with psycopg.connect(repo.database_url) as conn:
        for role in ("anon", "authenticated"):
            for table in ("maths_mock_sessions", "maths_mock_start_keys"):
                with pytest.raises(psycopg.errors.InsufficientPrivilege), conn.transaction():
                    conn.execute(sql.SQL("set local role {}").format(sql.Identifier(role)))
                    conn.execute(sql.SQL("select * from {}").format(sql.Identifier(table)))
        conn.execute("delete from auth.users where id=%s", (person,))
        assert (
            conn.execute(
                "select count(*) from maths_mock_sessions where student_id=%s", (person,)
            ).fetchone()[0]
            == 0
        )


def test_publication_gate_opens_only_valid_roles_and_exact_pins():
    from learning_api.course_catalogue import CourseCatalogue

    catalogue = CourseCatalogue(ROOT, allow_drafts=True)
    catalogue.reports = copy.deepcopy(CATALOGUE.reports)
    form, questions = published_paper(catalogue)
    published = {q.stable_key: q for q in questions}
    for report in catalogue.reports.values():
        for bank in report.bank_reports.values():
            bank.questions = [published.get(q.stable_key, q) for q in bank.questions]
    assert len(resolve_form(form, catalogue)) == len(questions)
    report = catalogue.reports["g3-sec1-math"]
    source = next(
        (ROOT / "backend_resources/courses/g3_math/secondary_1").glob("*/v1/mixed/edition.json")
    )
    invalid = json.loads(source.read_text())["practice"][0]
    with pytest.raises(ValueError, match="another flow"):
        resolve_form(
            form.model_copy(
                update={
                    "items": [
                        MockItem.model_validate(
                            {key: invalid[key] for key in ("key", "revision", "sha256")}
                        )
                    ]
                }
            ),
            catalogue,
            published=False,
        )
    checkpoint_key = next(
        i.question_key
        for pool in report.pools.pools
        if pool.type == "unit_checkpoint"
        for i in pool.items
    )
    question = next(
        q
        for b in report.bank_reports.values()
        for q in b.questions
        if q.stable_key == checkpoint_key
    )
    pin = MockItem(
        key=question.stable_key, revision=question.revision, sha256=content_hash(question)
    )
    with pytest.raises(ValueError, match="not eligible"):
        resolve_form(form.model_copy(update={"items": [pin]}), catalogue, published=False)
