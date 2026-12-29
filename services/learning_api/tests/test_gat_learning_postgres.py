"""GAT for learners end to end over HTTP and PostgreSQL: review, release, sets and practice."""

import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.gat_bank import GatBankError
from question_bank.gat_bank_fixture import synthetic_bank
from question_bank.gat_bank_repository import GatBankImporter
from test_admin_analytics import request

from learning_api.abuse import InMemoryRateLimiter
from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.admin_repository import BetaOperationsError
from learning_api.config import Settings
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services/learning_api/scripts"))
from seed_gat_live import record_synthetic_release  # noqa: E402

pytestmark = pytest.mark.postgres
BASE = "/api/v1/gat"
PEOPLE = {
    name: str(uuid4())
    for name in ("learner", "other", "unenrolled", "content_admin", "academic_admin")
}
# No response may carry these before the learner is allowed to see them.
SECRET_WORDS = (
    "correct_choice",
    "explanation",
    "Private synthetic",
    "provenance",
    "is_correct",
    "stable_key",
    "question_key",
    "difficulty",
)
QUESTION_KEYS = {"position", "prompt", "marks", "picture", "choices"}


def application(url, *, gat_enabled=True):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url=url,
            e2e_auth_secret="synthetic-gat-live-secret-32-characters",
            gat_enabled=gat_enabled,
            allow_draft_content=True,
        ),
        token_verifier=StaticTokenVerifier(
            {
                name: AuthenticatedLearner(
                    person, "authenticated", f"{name}@example.test", source="e2e_signed"
                )
                for name, person in PEOPLE.items()
            }
        ),
    )
    app.state.rate_limiter = InMemoryRateLimiter()
    return app


@pytest.fixture
def database():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires a disposable PostgreSQL server")
    name = "gat_live_test_" + uuid4().hex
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
                connection.execute(migration.read_text())
            # A course shell is enough: GAT asks only whether the learner has an active place.
            course, version = uuid4(), uuid4()
            with connection.transaction():
                connection.execute("set local session_replication_role = replica")
                connection.execute(
                    """insert into courses(id,programme_id,curriculum_version_id,course_key,
                                           school_level,subject)
                       values(%s,%s,%s,'synthetic-course','secondary_1','Synthetic')""",
                    (course, uuid4(), uuid4()),
                )
                connection.execute(
                    """insert into course_versions(id,course_id,revision,schema_version,title,
                                                   description,content_sha256,provenance,authored_at)
                       values(%s,%s,1,'1','Synthetic','Synthetic',%s,'{}',now())""",
                    (version, course, "0" * 64),
                )
            for person, identity in PEOPLE.items():
                email = f"{person}@example.test"
                role = person if person.endswith("_admin") else "student"
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)", (identity, email)
                )
                connection.execute(
                    "insert into profiles(id,email,display_name,role) values(%s,%s,%s,%s)",
                    (identity, email, "Synthetic", role),
                )
            for person in ("learner", "other"):
                connection.execute(
                    """insert into course_enrolments(student_id,course_id,course_version_id)
                       values(%s,%s,%s)""",
                    (PEOPLE[person], course, version),
                )
        yield url
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


def publish(url, **options):
    source = synthetic_bank(status="published", **options)
    with psycopg.connect(url) as connection:
        record_synthetic_release(connection, source, PEOPLE["academic_admin"])
        GatBankImporter(connection).import_all(source)
    return source


def call(app, method, path, token="learner", status=200, key=None, **kwargs):
    headers = {"Idempotency-Key": key} if key else {}
    response = request(app, method, path, token, headers=headers, **kwargs)
    assert response.status_code == status, response.text
    assert response.headers["cache-control"] == "private, no-store"
    return response.json()


def start(app, key, token="learner"):
    return call(app, "POST", f"{BASE}/test-sessions", token, 201, key)


def save(app, session, position, choice, revision, key, token="learner", status=200):
    return call(
        app,
        "PUT",
        f"{BASE}/test-sessions/{session}/responses/{position}",
        token,
        status,
        key,
        json={"choice": choice, "expected_revision": revision},
    )


def submit(app, session, token="learner", status=200):
    return call(app, "POST", f"{BASE}/test-sessions/{session}/submit", token, status)


def assert_no_answers(value):
    for word in SECRET_WORDS:
        assert word not in str(value), word


def test_rotation_retakes_and_isolation(database):
    source = publish(database, sets=3)
    app = application(database)
    by_prompt = {question.prompt: question for question in source.bank.questions}
    offer = call(app, "GET", f"{BASE}/availability")
    assert offer["available"] and (offer["sets_total"], offer["sets_taken"]) == (3, 0)
    assert offer["next_set"] == {
        "title": "Synthetic test 1",
        "question_count": 2,
        "duration_seconds": 600,
        "is_retake": False,
    }
    assert [row["name"] for row in offer["practice_types"]] == ["Number patterns", "Shape patterns"]

    seen, titles = [], []
    for number in range(3):
        session = start(app, f"start-{number}")
        assert not session["is_retake"]
        titles.append(session["title"])
        seen += [item["prompt"] for item in session["items"]]
        submit(app, session["session_id"])
    assert titles == ["Synthetic test 1", "Synthetic test 2", "Synthetic test 3"]
    assert len(seen) == len(set(seen)) == 6
    assert {by_prompt[prompt].pool for prompt in seen} == {"test"}

    assert call(app, "GET", f"{BASE}/availability")["next_set"]["is_retake"]
    again = start(app, "start-again")
    assert again["is_retake"] and again["title"] == "Synthetic test 1"
    assert submit(app, again["session_id"])["is_retake"]
    assert start(app, "start-after")["title"] == "Synthetic test 2"
    # Another learner has their own rotation.
    assert start(app, "start-0", "other")["title"] == "Synthetic test 1"

    practice = call(
        app,
        "POST",
        f"{BASE}/practice-sessions",
        status=201,
        key="practice",
        json={"type_key": "gat-type-shapes"},
    )
    assert not {item["prompt"] for item in practice["items"]} & set(seen)


def test_concurrent_starts_open_one_session(database):
    publish(database)
    app = application(database)
    with ThreadPoolExecutor(8) as pool:
        sessions = list(pool.map(lambda number: start(app, f"tab-{number}"), range(8)))
    assert len({session["session_id"] for session in sessions}) == 1
    with psycopg.connect(database) as connection:
        assert connection.execute("select count(*) from gat_test_sessions").fetchone()[0] == 1
    # The same key keeps naming the same session, even after it is handed in.
    first = sessions[0]["session_id"]
    submit(app, first)
    assert start(app, "tab-0")["session_id"] == first
    assert start(app, "new")["session_id"] != first


def test_saves_result_and_answer_secrecy(database):
    source = publish(database)
    app = application(database)
    correct = {question.prompt: question.correct_choice for question in source.bank.questions}
    session = start(app, "start")
    sid = session["session_id"]
    for item in session["items"]:
        assert set(item) == QUESTION_KEYS | {"saved_choice"}
        for choice in item["choices"]:
            assert set(choice) == {"key", "text", "picture_url"}
    assert_no_answers(session)
    assert "type" not in str(session["items"]).replace("Synthetic", "")
    assert "gat-type" not in str(session)

    first = session["items"][0]
    right = correct[first["prompt"]]
    receipt = save(app, sid, 1, right, 0, "one")
    assert save(app, sid, 1, right, 0, "one") == receipt
    assert set(receipt) == {"session_id", "position", "saved", "saved_at", "response_revision"}
    wrong = "A" if right != "A" else "B"
    for key, choice, revision, position, status, code in (
        ("one", wrong, 0, 1, 409, "gat_idempotency_conflict"),
        ("stale", right, 0, 1, 409, "gat_response_conflict"),
        ("range", "H", 1, 1, 422, "gat_invalid_response"),
        ("place", "A", 1, 99, 422, "gat_invalid_response"),
    ):
        error = save(app, sid, position, choice, revision, key, status=status)["error"]
        assert error["code"] == code
    resumed = call(app, "GET", f"{BASE}/test-sessions/{sid}")
    assert resumed["items"][0]["saved_choice"] == right and resumed["response_revision"] == 1
    assert_no_answers(resumed)

    # Pictures are read through this session only.
    picture = first["picture"]["url"]
    assert first["choices"][0]["picture_url"] and "gat-synthetic" not in picture
    svg = request(app, "GET", picture, "learner")
    assert svg.status_code == 200 and svg.headers["content-type"].startswith("image/svg+xml")
    assert svg.headers["content-security-policy"].startswith("default-src 'none'")
    assert svg.headers["x-content-type-options"] == "nosniff"
    assert request(app, "GET", picture, "other").status_code == 404
    key = source.bank.questions[0].stable_key
    staff = f"/api/v1/content-assets/gat_question/{key}/puzzle"
    assert request(app, "GET", staff, "learner").status_code == 404

    result = submit(app, sid)
    assert submit(app, sid) == result
    assert (result["score"], result["max_score"], result["unanswered"]) == (1, 2, 1)
    assert set(result) == {
        "session_id", "title", "is_retake", "submitted_at", "timed_out", "score", "max_score",
        "percentage", "answered", "unanswered", "types",
    }  # fmt: skip
    assert all(set(row) == {"type_key", "name", "score", "max_score"} for row in result["types"])
    finished = call(app, "GET", f"{BASE}/test-sessions/{sid}")
    assert finished["items"] == [] and finished["result"] == result
    history = call(app, "GET", f"{BASE}/test-sessions")
    assert [row["session_id"] for row in history["sessions"]] == [sid]
    for value in (result, finished, history):
        assert_no_answers(value)
    # After the test the pictures close too, so a set stays fair to take again.
    assert request(app, "GET", picture, "learner").status_code == 404
    error = save(app, sid, 1, right, 1, "late", status=409)["error"]
    assert error["code"] == "gat_session_submitted"


def test_deadline_is_held_by_the_server(database):
    publish(database)
    app = application(database)
    session = start(app, "start")
    sid = session["session_id"]
    save(app, sid, 1, "A", 0, "in-time")
    with psycopg.connect(database) as connection:
        connection.execute(
            """update gat_test_sessions set started_at=now()-interval '20 minutes',
               deadline_at=now()-interval '10 minutes' where id=%s""",
            (sid,),
        )
    assert save(app, sid, 2, "A", 1, "late", status=409)["error"]["code"] == "gat_session_expired"
    assert start(app, "other-tab")["expired"]
    result = submit(app, sid)
    assert result["timed_out"] and result["answered"] == 1


def test_cross_learner_enrolment_and_off_setting(database):
    publish(database)
    app = application(database)
    sid = start(app, "start")["session_id"]
    practice = call(
        app,
        "POST",
        f"{BASE}/practice-sessions",
        status=201,
        key="practice",
        json={"type_key": "gat-type-numbers"},
    )["session_id"]
    for method, path, body in (
        ("GET", f"/test-sessions/{sid}", None),
        ("POST", f"/test-sessions/{sid}/submit", None),
        ("PUT", f"/test-sessions/{sid}/responses/1", {"choice": "A", "expected_revision": 0}),
        ("GET", f"/practice-sessions/{practice}", None),
        ("PUT", f"/practice-sessions/{practice}/answers/1", {"choice": "A"}),
    ):
        error = call(app, method, BASE + path, "other", 404, "x", json=body)["error"]
        assert error["code"] == "gat_session_not_found"
    assert call(app, "GET", f"{BASE}/test-sessions", "other")["sessions"] == []

    routes = (
        ("GET", "/test-sessions", None),
        ("POST", "/test-sessions", None),
        ("GET", f"/test-sessions/{sid}", None),
        ("PUT", f"/test-sessions/{sid}/responses/1", {"choice": "A", "expected_revision": 0}),
        ("POST", f"/test-sessions/{sid}/submit", None),
        ("POST", "/practice-sessions", {"type_key": "gat-type-numbers"}),
        ("GET", f"/practice-sessions/{practice}", None),
        ("PUT", f"/practice-sessions/{practice}/answers/1", {"choice": "A"}),
    )
    for method, path, body in (("GET", "/availability", None), *routes):
        error = call(app, method, BASE + path, "unenrolled", 403, "x", json=body)["error"]
        assert error["code"] == "active_enrolment_required"

    closed = application(database, gat_enabled=False)
    assert Settings.from_environment().gat_enabled is False
    offer = call(closed, "GET", f"{BASE}/availability")
    assert offer["available"] is False and offer["next_set"] is None
    for method, path, body in routes:
        error = call(closed, method, BASE + path, "learner", 404, "x", json=body)["error"]
        assert error["code"] == "gat_not_available"


def test_drafts_are_never_offered(database):
    with psycopg.connect(database) as connection:
        GatBankImporter(connection).import_all(synthetic_bank())
    app = application(database)
    assert call(app, "GET", f"{BASE}/availability")["available"] is False
    error = call(app, "POST", f"{BASE}/test-sessions", status=409, key="start")["error"]
    assert error["code"] == "gat_no_test"


def test_practice_gives_feedback_only_after_the_answer(database):
    source = publish(database, practice_per_type=3)
    app = application(database)
    questions = {question.prompt: question for question in source.bank.questions}
    body = {"type_key": "gat-type-shapes"}
    path = f"{BASE}/practice-sessions"
    session = call(app, "POST", path, status=201, key="one", json=body)
    assert call(app, "POST", path, status=201, key="two", json=body) == session
    assert_no_answers(session)
    sid = session["session_id"]
    assert len(session["items"]) == 3
    assert request(app, "GET", session["items"][0]["picture"]["url"], "other").status_code == 404
    assert request(app, "GET", session["items"][0]["picture"]["url"], "learner").status_code == 200

    first = questions[session["items"][0]["prompt"]]
    answer = f"{path}/{sid}/answers"
    marked = call(app, "PUT", f"{answer}/1", json={"choice": first.correct_choice})
    assert marked["feedback"] == {
        "choice": first.correct_choice,
        "correct": True,
        "correct_choice": first.correct_choice,
        "explanation": first.explanation,
    }
    assert call(app, "PUT", f"{answer}/1", json={"choice": first.correct_choice}) == marked
    wrong = "A" if first.correct_choice != "A" else "B"
    error = call(app, "PUT", f"{answer}/1", status=409, json={"choice": wrong})["error"]
    assert error["code"] == "gat_answer_final"
    resumed = call(app, "GET", f"{path}/{sid}")
    assert resumed["items"][0]["feedback"] and resumed["items"][1]["feedback"] is None
    assert_no_answers(resumed["items"][1:])
    for position in (2, 3):
        last = call(app, "PUT", f"{answer}/{position}", json={"choice": "A"})
    assert last["status"] == "completed"
    assert call(app, "POST", path, status=201, key="three", json=body)["session_id"] != sid
    unknown = call(app, "POST", path, status=404, key="four", json={"type_key": "gat-type-none"})
    assert unknown["error"]["code"] == "gat_type_not_found"


def test_review_roles_and_publication(database):
    """The real review routes, with the synthetic bank standing in for the Git source."""

    app = application(database)
    source = synthetic_bank(sets=1, practice_per_type=0)
    app.state.course_catalogue.__dict__["gat_bank_source"] = source
    admin = "/api/v1/admin/content"
    key = source.bank.sets[0].stable_key

    def queue(kind):
        return call(app, "GET", f"{admin}?kind={kind}&limit=100", "content_admin")["items"]

    def target(item, **extra):
        return {
            "source_revision": item["revision"],
            "source_content_sha256": item["source_content_sha256"],
            "review_fingerprint": item["review_fingerprint"],
            **extra,
        }

    def decide(item, dimension, token, status=201, decision="approved"):
        return call(
            app,
            "POST",
            f"{admin}/{item['content_kind']}/{item['stable_key']}/reviews",
            token,
            status,
            json=target(
                item,
                dimension=dimension,
                decision=decision,
                notes="Checked carefully in a synthetic test.",
            ),
        )

    def ask(item, token, status, action="publish"):
        return call(
            app,
            "POST",
            f"{admin}/{item['content_kind']}/{item['stable_key']}/lifecycle-requests",
            token,
            status,
            json=target(item, action=action, reason="Ready for the synthetic release test."),
        )

    (item_set,), questions = queue("gat_set"), queue("gat_question")
    assert len(questions) == 2 and {row["batch_id"] for row in questions} == {key}
    review = call(
        app,
        "GET",
        f"{admin}/gat_question/{questions[0]['stable_key']}/review-preview",
        "content_admin",
    )
    assert {"correct_choice", "explanation", "picture", "choices"} <= set(review["review_content"])
    assert review["review_content"]["picture"]["alt_text"]
    pictures = [c["picture"] for c in review["review_content"]["choices"] if c["picture"]]
    for drawn in [review["review_content"]["picture"], *pictures]:
        asset = (questions[0]["stable_key"], drawn["asset_key"])
        assert drawn["svg"] == source.assets[asset]
    preview = call(
        app, "GET", f"{admin}/gat_question/{questions[0]['stable_key']}/preview", "content_admin"
    )
    assert "correct_choice" not in str(preview) and "Private synthetic" not in str(preview)
    assert "<svg" not in str(preview)
    picture = f"/api/v1/content-assets/gat_question/{source.bank.questions[0].stable_key}/puzzle"
    assert request(app, "GET", picture, "content_admin").status_code == 200
    assert request(app, "GET", picture, "learner").status_code == 404

    # Learners cannot review; content administrators decide editorial only.
    decide(item_set, "editorial", "learner", 403)
    assert decide(item_set, "gat", "content_admin", 403)["error"]["code"]
    decide(item_set, "mathematics", "academic_admin", 422)
    for item in (item_set, *questions[1:]):
        decide(item, "gat", "academic_admin")
        decide(item, "editorial", "content_admin")
    decide(questions[0], "gat", "academic_admin")
    waiting = queue("gat_set")[0]
    assert not waiting["can_request_publication"]
    assert "1 of 2 dependencies still need GAT or editorial approval." in waiting["blockers"]
    ask(item_set, "academic_admin", 409)

    decide(questions[0], "editorial", "content_admin")
    assert queue("gat_set")[0]["can_request_publication"]
    ask(questions[0], "academic_admin", 409)  # Questions are released with their set.
    ask(item_set, "content_admin", 403)

    published = synthetic_bank(sets=1, practice_per_type=0, status="published")
    with psycopg.connect(database) as connection:
        with pytest.raises(GatBankError, match="no publish request"):
            GatBankImporter(connection).import_all(published)
    ask(item_set, "academic_admin", 201)
    with psycopg.connect(database) as connection:
        result = GatBankImporter(connection).import_all(published)
    assert result["sets"]["published"] == 1
    assert call(app, "GET", f"{BASE}/availability")["available"]


def test_import_needs_every_approval_and_never_rewrites(database):
    published = synthetic_bank(status="published")
    with psycopg.connect(database) as connection:
        importer = GatBankImporter(connection)
        record_synthetic_release(connection, published, PEOPLE["academic_admin"])
        # A later change of mind on one question stops that set, and only that set.
        connection.execute(
            """insert into content_review_records(item_kind,stable_key,source_revision,
                   source_content_sha256,review_fingerprint,dimension,decision,reviewer_id,
                   notes,request_id,created_at)
               select item_kind,stable_key,source_revision,source_content_sha256,
                      review_fingerprint,dimension,'changes_requested',reviewer_id,notes,
                      'synthetic-2',clock_timestamp()
               from content_review_records
               where stable_key='gat-synthetic-set-2-q1' and dimension='gat'"""
        )
        with pytest.raises(GatBankError, match="gat-synthetic-set-2-q1 needs GAT approval"):
            importer.import_all(published)
        assert connection.execute("select count(*) from gat_bank_set_versions").fetchone()[0] == 0
        result = importer.import_all(published, missing_evidence="keep_draft")
        assert result["held_back"] == ["gat-synthetic-set-2"]
        assert importer.import_all(published, missing_evidence="keep_draft") == result
        for statement in (
            "update gat_bank_question_versions set payload='{}'",
            "update gat_bank_assets set svg='<svg/>'",
            "update gat_bank_set_versions set status='draft' where status='published'",
            "delete from gat_bank_set_items",
        ):
            with pytest.raises(psycopg.Error), connection.transaction():
                connection.execute(statement)
        raw = published.bank.model_dump(mode="json")
        raw["questions"][0]["explanation"] = "A different private explanation."
        changed = type(published)(type(published.bank).model_validate(raw), published.assets)
        with pytest.raises(GatBankError, match="increment its revision"):
            importer.import_all(changed, missing_evidence="keep_draft")


def test_browser_roles_have_no_access(database):
    with psycopg.connect(database) as connection:
        rows = connection.execute(
            """select relname, relrowsecurity,
                      has_table_privilege('anon', oid, 'select,insert,update,delete')
                      or has_table_privilege('authenticated', oid, 'select,insert,update,delete')
               from pg_class where relkind='r' and relnamespace='public'::regnamespace
                 and relname ~ '^gat_(bank|test|practice)_'"""
        ).fetchall()
    assert len(rows) == 11 and all(secure and not granted for _, secure, granted in rows)


def test_account_deletion_covers_gat_records(database):
    publish(database)
    app = application(database)
    session = start(app, "start")["session_id"]
    save(app, session, 1, "A", 0, "save")
    practice = call(
        app,
        "POST",
        f"{BASE}/practice-sessions",
        status=201,
        key="practice",
        json={"type_key": "gat-type-numbers"},
    )["session_id"]
    other = start(app, "start", "other")["session_id"]
    repository = PostgresAccountDeletionRepository(
        database, "synthetic-erasure-secret-32-characters"
    )
    learner = PEOPLE["learner"]
    stale = repository.preview(learner)
    assert stale["counts"]["gat_test_sessions"] == stale["counts"]["gat_test_responses"] == 1
    assert stale["counts"]["gat_test_save_keys"] == stale["counts"]["gat_practice_sessions"] == 1
    assert stale["counts"]["gat_practice_items"] == 2

    def erase(preview):
        return repository.execute(
            AuthenticatedLearner(PEOPLE["academic_admin"], "academic_admin"),
            learner,
            preview_token=preview["preview_token"],
            confirmation_email=preview["email"],
            reason="Synthetic erasure of GAT records.",
            request_id="gat-erasure",
        )

    # Changing a saved answer keeps every count the same, so the fingerprint must catch it.
    save(app, session, 1, "B", 1, "save-2")
    with pytest.raises(BetaOperationsError):
        erase(stale)
    call(app, "PUT", f"{BASE}/practice-sessions/{practice}/answers/1", json={"choice": "A"})
    erase(repository.preview(learner))
    with psycopg.connect(database) as connection:
        left = connection.execute("select id::text from gat_test_sessions").fetchall()
        assert left == [(other,)]
        for table in (
            "gat_test_responses",
            "gat_test_save_keys",
            "gat_practice_sessions",
            "gat_practice_session_keys",
            "gat_practice_items",
        ):
            count = connection.execute(
                sql.SQL("select count(*) from {}").format(sql.Identifier(table))
            )
            assert count.fetchone()[0] == 0, table
