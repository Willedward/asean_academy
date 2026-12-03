"""Real GAT persistence, concurrency, isolation and revision-pinning regressions."""

from __future__ import annotations

import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter

from learning_api.gat_assessment import GatAssessmentRepository, GatError, score_items

ROOT = Path(__file__).resolve().parents[3]


def synthetic_source():
    questions, forms = [], []
    for purpose in ("practice", "baseline", "endline"):
        items = []
        for number in range(1, 3):
            key = f"gat-test-{purpose}-{number}"
            questions.append(
                {
                    "stable_key": key,
                    "revision": 1,
                    "role": purpose,
                    "family": f"gat-family-{number}",
                    "prompt": f"Synthetic {purpose} item {number}.",
                    "choices": [{"key": "A", "text": "First"}, {"key": "B", "text": "Second"}],
                    "correct_choice": "B",
                    "explanation": "Private synthetic explanation.",
                    "marks": number,
                    "provenance": {
                        "author": "Test fixture",
                        "rights": "original",
                        "source_reference": "Synthetic tests",
                    },
                }
            )
            items.append({"question_key": key, "question_revision": 1})
        forms.append(
            {
                "stable_key": f"gat-form-{purpose}",
                "revision": 1,
                "purpose": purpose,
                "title": f"Synthetic {purpose}",
                "instructions": "Choose one.",
                "duration_seconds": 600,
                "items": items,
            }
        )
    return {"questions": questions, "forms": forms}


def test_scoring_is_weighted_deterministic_and_does_not_emit_checkers():
    source = synthetic_source()
    items = [{"position": i, "payload": q} for i, q in enumerate(source["questions"][:2], 1)]
    result = score_items(items, {2: "B"})
    assert result["score"] == 2
    assert result["max_score"] == 3
    assert result["percentage"] == 66.67
    assert result["unanswered"] == 1
    assert "correct_choice" not in json.dumps(result)


def test_default_repository_cannot_start_draft_content():
    with pytest.raises(GatError, match="awaiting review"):
        GatAssessmentRepository("unused").create_session(str(uuid4()), "gat-form-baseline", "key")


@pytest.fixture
def gat_db():
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires disposable PostgreSQL with CREATE DATABASE permission")
    name = "gat_foundation_" + uuid4().hex
    target = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as admin:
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
            connection.execute(
                (
                    ROOT / "supabase/migrations/202611160055_gat_assessment_foundation.sql"
                ).read_text()
            )
        yield target
    finally:
        with psycopg.connect(parent, autocommit=True) as admin:
            admin.execute(sql.SQL("drop database {} with (force)").format(sql.Identifier(name)))


@pytest.fixture
def seeded(gat_db):
    learner, other = str(uuid4()), str(uuid4())
    with psycopg.connect(gat_db) as connection:
        connection.execute("insert into auth.users(id) values(%s),(%s)", (learner, other))
        GatImporter(connection).import_all(GatCatalogue.model_validate(synthetic_source()))
    return gat_db, learner, other, GatAssessmentRepository(gat_db, allow_draft_preview=True)


@pytest.mark.postgres
def test_refresh_ownership_autosave_replay_and_immutable_submission(seeded):
    url, learner, other, repository = seeded
    session = repository.create_session(learner, "gat-form-baseline", "start")
    session_id = session["session_id"]
    assert (
        repository.create_session(learner, "gat-form-baseline", "start")["session_id"] == session_id
    )
    assert (
        repository.create_session(learner, "gat-form-baseline", "new-key")["session_id"]
        == session_id
    )
    assert session["form_revision"] == 1 and session["response_revision"] == 0
    assert session["result"] is None
    assert "correct_choice" not in json.dumps(session)
    assert "explanation" not in json.dumps(session)
    with pytest.raises(GatError) as missing:
        repository.session(other, session_id)
    assert missing.value.status == 404
    with pytest.raises(GatError):
        repository.save(
            other, session_id, position=1, choice="B", expected_revision=0, idempotency_key="save"
        )
    with pytest.raises(GatError):
        repository.submit(other, session_id)
    assert repository.progress(other)["sessions"] == []
    receipt = repository.save(
        learner, session_id, position=1, choice="B", expected_revision=0, idempotency_key="save"
    )
    assert (
        repository.save(
            learner, session_id, position=1, choice="B", expected_revision=0, idempotency_key="save"
        )
        == receipt
    )
    with pytest.raises(GatError, match="different input"):
        repository.save(
            learner, session_id, position=1, choice="A", expected_revision=0, idempotency_key="save"
        )
    with pytest.raises(GatError, match="another device"):
        repository.save(
            learner,
            session_id,
            position=2,
            choice="B",
            expected_revision=0,
            idempotency_key="stale",
        )
    new_device = GatAssessmentRepository(url, allow_draft_preview=True)
    resumed = new_device.session(learner, session_id)
    assert resumed["items"][0]["saved_choice"] == "B"
    assert resumed["response_revision"] == 1
    result = new_device.submit(learner, session_id)
    assert result["score"] == 1 and result["max_score"] == 3
    assert result["unanswered"] == 1 and not result["timed_out"]
    assert repository.submit(learner, session_id) == result
    assert repository.session(learner, session_id)["result"] == result
    # Replay after submit remains a receipt, never a new mutation.
    assert (
        repository.save(
            learner, session_id, position=1, choice="B", expected_revision=0, idempotency_key="save"
        )
        == receipt
    )
    with pytest.raises(GatError, match="submitted"):
        repository.save(
            learner, session_id, position=2, choice="B", expected_revision=1, idempotency_key="late"
        )
    with psycopg.connect(url) as connection:
        with pytest.raises(psycopg.Error, match="immutable"):
            connection.execute("update gat_sessions set result='{}' where id=%s", (session_id,))
    assert repository.progress(learner)["sessions"][0]["result"] == result


@pytest.mark.postgres
def test_expiry_rejects_saves_but_submits_saved_work(seeded):
    url, learner, _, repository = seeded
    session = repository.create_session(learner, "gat-form-practice", "start")
    sid = session["session_id"]
    repository.save(
        learner, sid, position=2, choice="B", expected_revision=0, idempotency_key="save"
    )
    with psycopg.connect(url) as connection:
        connection.execute(
            """update gat_sessions set started_at=clock_timestamp()-interval '2 minutes',
                              deadline_at=clock_timestamp()-interval '1 minute' where id=%s""",
            (sid,),
        )
    assert repository.session(learner, sid)["expired"]
    with pytest.raises(GatError, match="Time has ended"):
        repository.save(
            learner, sid, position=1, choice="B", expected_revision=1, idempotency_key="late"
        )
    result = repository.submit(learner, sid)
    assert result["timed_out"] and result["score"] == 2


@pytest.mark.postgres
def test_import_upgrade_keeps_session_items_and_checker_pinned(seeded):
    url, learner, other, repository = seeded
    old = repository.create_session(learner, "gat-form-baseline", "start")
    changed = synthetic_source()
    changed["questions"][2].update(
        revision=2, correct_choice="A", prompt="Changed synthetic baseline item."
    )
    changed["forms"][1]["revision"] = 2
    changed["forms"][1]["items"][0]["question_revision"] = 2
    with psycopg.connect(url) as connection:
        importer = GatImporter(connection)
        importer.import_all(GatCatalogue.model_validate(changed))
        importer.import_all(GatCatalogue.model_validate(changed))
        assert connection.execute("select count(*) from gat_question_versions").fetchone()[0] == 7
        assert connection.execute("select count(*) from gat_form_versions").fetchone()[0] == 4
    current = repository.create_session(other, "gat-form-baseline", "start")
    assert current["form_revision"] == 2
    assert repository.session(learner, old["session_id"])["items"][0]["question_revision"] == 1
    for who, sess in ((learner, old), (other, current)):
        repository.save(
            who,
            sess["session_id"],
            position=1,
            choice="B",
            expected_revision=0,
            idempotency_key="answer",
        )
    assert repository.submit(learner, old["session_id"])["score"] == 1
    assert repository.submit(other, current["session_id"])["score"] == 0


@pytest.mark.postgres
def test_late_import_conflict_rolls_back_every_pointer_and_new_item(seeded):
    url, _, _, _ = seeded
    changed = synthetic_source()
    changed["questions"][0].update(revision=2, prompt="A changed practice item.")
    changed["forms"][0]["items"][0]["question_revision"] = 2
    # Forget the form revision bump: conflict occurs after all question writes.
    with psycopg.connect(url, autocommit=True) as connection:
        with pytest.raises(ValueError, match="increment"):
            GatImporter(connection).import_all(GatCatalogue.model_validate(changed))
        assert connection.execute("select count(*) from gat_question_versions").fetchone()[0] == 6
        assert (
            connection.execute(
                "select count(*) from gat_question_versions where is_current"
            ).fetchone()[0]
            == 6
        )
        assert (
            connection.execute(
                "select count(*) from gat_form_versions where is_current"
            ).fetchone()[0]
            == 3
        )


@pytest.mark.postgres
def test_historical_protected_content_cannot_be_reintroduced_into_practice(seeded):
    url, _, _, _ = seeded
    changed = synthetic_source()
    changed["questions"][0]["prompt"] = changed["questions"][2]["prompt"]
    # Remove current baseline to evade a current-snapshot-only duplicate check.
    changed["questions"] = [q for q in changed["questions"] if q["role"] != "baseline"]
    changed["forms"] = [f for f in changed["forms"] if f["purpose"] != "baseline"]
    with psycopg.connect(url, autocommit=True) as connection:
        with pytest.raises(ValueError, match="historical revisions"):
            GatImporter(connection).import_all(GatCatalogue.model_validate(changed))
        assert (
            connection.execute(
                "select count(*) from gat_question_versions where is_current"
            ).fetchone()[0]
            == 6
        )


@pytest.mark.postgres
def test_concurrent_autosaves_detect_stale_device_and_never_expose_correctness(seeded):
    _, learner, _, repository = seeded
    sid = repository.create_session(learner, "gat-form-practice", "start")["session_id"]

    def save(position):
        try:
            return repository.save(
                learner,
                sid,
                position=position,
                choice="B",
                expected_revision=0,
                idempotency_key=f"save-{position}",
            )
        except GatError as error:
            return error.code

    with ThreadPoolExecutor(max_workers=2) as executor:
        saved = list(executor.map(save, [1, 2]))
    assert saved.count("gat_response_conflict") == 1
    receipts = [r for r in saved if isinstance(r, dict)]
    assert len(receipts) == 1
    assert set(receipts[0]) == {"session_id", "position", "saved", "saved_at", "response_revision"}
    assert repository.session(learner, sid)["response_revision"] == 1


@pytest.mark.postgres
def test_invalid_choices_positions_and_start_key_reuse_are_rejected_without_mutation(seeded):
    _, learner, _, repository = seeded
    sid = repository.create_session(learner, "gat-form-practice", "start")["session_id"]
    for position, choice in ((3, "B"), (1, "Z"), (0, "B")):
        with pytest.raises(GatError) as invalid:
            repository.save(
                learner,
                sid,
                position=position,
                choice=choice,
                expected_revision=0,
                idempotency_key="invalid",
            )
        assert invalid.value.status == 422
    with pytest.raises(GatError, match="another form"):
        repository.create_session(learner, "gat-form-baseline", "start")
    session = repository.session(learner, sid)
    assert session["response_revision"] == 0
    assert all(item["saved_choice"] is None for item in session["items"])


@pytest.mark.postgres
def test_concurrent_starts_and_submissions_do_not_duplicate_sessions_or_results(seeded):
    url, learner, _, repository = seeded

    def start(key):
        return GatAssessmentRepository(url, allow_draft_preview=True).create_session(
            learner, "gat-form-baseline", key
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        started = list(executor.map(start, ["a", "b"]))
    assert started[0]["session_id"] == started[1]["session_id"]
    sid = started[0]["session_id"]
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(lambda _: repository.submit(learner, sid), range(2)))
    assert results[0] == results[1]
    assert len(repository.progress(learner)["sessions"]) == 1


@pytest.mark.postgres
def test_protected_tables_have_no_authenticated_read_access_and_cascade_on_delete(seeded):
    url, learner, _, repository = seeded
    sid = repository.create_session(learner, "gat-form-endline", "start")["session_id"]
    repository.save(
        learner, sid, position=1, choice="B", expected_revision=0, idempotency_key="save"
    )
    repository.submit(learner, sid)
    with psycopg.connect(url, autocommit=True) as connection:
        for table in (
            "gat_question_versions",
            "gat_form_versions",
            "gat_form_items",
            "gat_sessions",
            "gat_session_keys",
            "gat_responses",
            "gat_save_keys",
        ):
            assert connection.execute(
                "select relrowsecurity from pg_class where relname=%s", (table,)
            ).fetchone()[0]
            assert not connection.execute(
                "select has_table_privilege('authenticated',%s,'SELECT')", (table,)
            ).fetchone()[0]
        connection.execute("set role authenticated")
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute("select * from gat_question_versions")
        connection.execute("reset role")
        connection.execute("delete from auth.users where id=%s", (learner,))
        assert connection.execute("select count(*) from gat_sessions").fetchone()[0] == 0
        assert connection.execute("select count(*) from gat_responses").fetchone()[0] == 0
        assert connection.execute("select count(*) from gat_save_keys").fetchone()[0] == 0
