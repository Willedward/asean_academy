"""Real completion, outbox, award, crash/retry and erasure regressions."""

from __future__ import annotations

import copy
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from question_bank.english_models import MultipleResponse, SingleChoiceResponse
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter
from question_bank.models import NumericResponse
from test_admin_analytics import request as api_request
from test_engagement_preview import BASE, application
from test_gat_assessment import synthetic_source

from learning_api.account_deletion_repository import PostgresAccountDeletionRepository
from learning_api.admin_repository import BetaOperationsError
from learning_api.course_catalogue import CourseCatalogue
from learning_api.engagement_delivery import EngagementDeliveryRepository
from learning_api.engagement_policy import EngagementPolicy
from learning_api.engagement_preview import LEAGUE_KEY, LEAGUE_TITLE, synthetic_policy
from learning_api.engagement_repository import EngagementRepository
from learning_api.english_learning_repository import PostgresEnglishLearningRepository
from learning_api.english_learning_service import EnglishLearningService
from learning_api.gat_assessment import GatAssessmentRepository
from learning_api.identity import AuthenticatedLearner
from learning_api.postgres_practice import PostgresPracticeEngine

ROOT = Path(__file__).resolve().parents[3]
pytestmark = pytest.mark.postgres


@pytest.fixture(scope="module")
def source():
    # Published copies are synthetic test fixtures; authored source files stay draft.
    catalogue = CourseCatalogue(ROOT, allow_drafts=False)
    catalogue.reports = copy.deepcopy(catalogue.reports)
    for report in catalogue.reports.values():
        report.course.status = "published"
        for item in [*report.lessons, *report.questions]:
            item.status = "published"
    catalogue.english_learner_report = copy.deepcopy(catalogue.english_learner_report)
    english = catalogue.english_learner_report
    for item in [
        english.catalogue,
        english.exam_profile,
        *english.lessons,
        *english.forms,
        *english.questions,
        *english.passages,
    ]:
        item.status = "published"
    return catalogue


@pytest.fixture
def context(source, request):
    parent = os.getenv("TEST_DATABASE_URL")
    if not parent:
        pytest.skip("Requires a fully imported disposable database with CREATE DATABASE permission")
    name = "engagement_delivery_test_" + uuid4().hex
    url = make_conninfo(parent, dbname=name)
    with psycopg.connect(parent, autocommit=True) as connection:
        connection.execute(
            sql.SQL("create database {} template {}").format(
                sql.Identifier(name),
                sql.Identifier(conninfo_to_dict(parent)["dbname"]),
            )
        )
    try:
        with psycopg.connect(url) as connection:
            if not connection.execute(
                "select to_regclass('engagement_completion_outbox')"
            ).fetchone()[0]:
                connection.execute(
                    (
                        ROOT / "supabase/migrations/202611180060_engagement_completion_delivery.sql"
                    ).read_text()
                )
            for table in (
                "course_versions",
                "lesson_versions",
                "math_questions",
                "english_objective_questions",
            ):
                connection.execute(
                    sql.SQL("update {} set status='published'").format(sql.Identifier(table))
                )
            connection.execute(
                "update english_passage_versions set status='published',reviewed_at=now()"
            )
            people = [str(uuid4()) for _ in range(3)]
            for learner in people:
                email = f"{learner}@example.invalid"
                connection.execute(
                    "insert into auth.users(id,email) values(%s,%s)", (learner, email)
                )
                connection.execute(
                    "insert into profiles(id,role,email,display_name) values(%s,'student',%s,'Synthetic')",
                    (learner, email),
                )
                connection.execute(
                    "insert into course_enrolments(student_id,course_id,course_version_id) "
                    "select %s,c.id,v.id from courses c join course_versions v on v.course_id=c.id "
                    "where c.course_key='g3-sec1-math' and v.is_current",
                    (learner,),
                )
        ledger = EngagementRepository(url)
        policy = EngagementPolicy.model_validate(
            {
                "policy_key": "synthetic-delivery-v1",
                "timezone": "Asia/Jakarta",
                "daily_xp_cap": 25,
                "time_assignment": "server_receipt",
                "week_boundary": "monday_0000",
                "rules": [
                    {
                        "subject": subject,
                        "action": action,
                        "points": 10,
                        "qualifies_streak": True,
                    }
                    for subject in ("maths", "english", "gat")
                    for action in ("practice_completed", "checkpoint_passed")
                ],
            }
        )
        if getattr(request, "param", None) == "preview":
            policy = synthetic_policy()
        ledger.register_policy(policy)
        delivery = EngagementDeliveryRepository(url, source)
        for learner in people:
            ledger.register_account(learner, policy.policy_key)
        delivery.configure_account(people[0], enabled=True)
        yield url, people, ledger, delivery, source
    finally:
        with psycopg.connect(parent, autocommit=True) as connection:
            connection.execute(
                sql.SQL("drop database {} with (force)").format(sql.Identifier(name))
            )


def maths(context, *, learner=None, mode="guided_practice", count=None, preview=False, finish=True):
    url, people, _, _, catalogue = context
    learner = learner or people[0]
    report = catalogue.reports["g3-sec1-math"]
    pool = next(p for p in report.pools.pools if p.type == "lesson_practice")
    lesson = next(item for item in report.lessons if item.stable_key == pool.lesson_key)
    scope = {
        "course_key": report.course.stable_key,
        "course_revision": report.course.revision,
        "lesson_key": lesson.stable_key,
        "lesson_revision": lesson.revision,
        "mode": mode,
    }
    if mode == "checkpoint":
        manifest = next(m for m in report.pools.manifests if m.unit_key == lesson.unit_key)
        pool = next(p for p in manifest.pools if p.type == "unit_checkpoint")
        unit = next(u for u in report.course.units if u.stable_key == lesson.unit_key)
        scope.pop("lesson_key")
        scope["unit_key"] = unit.stable_key
        expected = unit.checkpoint_question_count
    else:
        expected = pool.expected_question_count
    engine = PostgresPracticeEngine(url, report.questions, learner, allow_drafts=preview)
    session = engine.create_session(
        question_count=count or expected,
        ordered_question_keys=[i.question_key for i in pool.items],
        context=scope,
        idempotency_key=str(uuid4()),
    )
    if finish:
        while True:
            current = engine.next_question(session["session_id"])
            if current["status"] == "completed":
                break
            question = engine.questions[current["question"]["stable_key"]]
            answers = {
                str(p.position): (
                    p.response.canonical_answer
                    if isinstance(p.response, NumericResponse)
                    else p.response.canonical_latex
                    if p.response.comparison_mode == "prime_factorisation"
                    else p.response.canonical_expression
                )
                for p in question.parts
            }
            result = engine.submit_attempt(
                session_id=session["session_id"],
                stable_key=question.stable_key,
                revision=question.revision,
                answers=answers,
                idempotency_key=str(uuid4()),
            )
            assert result["correct"]
    return engine, session


def english(context, *, checkpoint=False, preview=False):
    url, people, _, _, catalogue = context
    service = EnglishLearningService(
        catalogue, PostgresEnglishLearningRepository(url), people[0], allow_drafts=preview
    )
    if checkpoint:
        form = next(f for f in service.report.forms if f.form_type == "checkpoint")
        with psycopg.connect(url) as connection:
            for key in form.mastery_lesson_keys:
                lesson = service.lessons[key]
                connection.execute(
                    "insert into english_lesson_progress(student_id,lesson_key,lesson_revision,state) "
                    "values(%s,%s,%s,'proficient') on conflict(student_id,lesson_key) do update set state='proficient'",
                    (people[0], key, lesson.revision),
                )
        session = service.create_checkpoint_session(
            module_code=form.module_code, idempotency_key=str(uuid4())
        )
    else:
        lesson = service.report.lessons[0]
        session = service.create_session(
            lesson_key=lesson.stable_key, mode="guided_practice", idempotency_key=str(uuid4())
        )
    while True:
        current = (
            service.next_checkpoint_question(session["session_id"])
            if checkpoint
            else service.next_question(session["session_id"])
        )
        if current["status"] == "completed":
            break
        question = service.questions[current["question"]["stable_key"]]
        answers = {
            str(p.position): (
                p.response.correct_key
                if isinstance(p.response, SingleChoiceResponse)
                else p.response.correct_keys
                if isinstance(p.response, MultipleResponse)
                else p.response.canonical_answer
            )
            for p in question.parts
        }
        submit = service.submit_checkpoint_attempt if checkpoint else service.submit_attempt
        submit(
            session_id=session["session_id"],
            question_key=question.stable_key,
            question_revision=question.revision,
            answers=answers,
            idempotency_key=str(uuid4()),
        )
    return service, session


def test_real_maths_completion_retake_restart_and_concurrent_workers_award_once(context):
    url, people, ledger, delivery, catalogue = context
    _, first = maths(context)
    _, second = maths(context)
    assert first["session_id"] != second["session_id"]
    assert delivery.status()["pending"] == 2
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(
            pool.map(lambda _: EngagementDeliveryRepository(url, catalogue).drain(), range(2))
        )
    assert sum(r["delivered"] for r in results) == 1
    assert sum(r["replayed"] for r in results) == 1
    assert ledger.progress(people[0])["total_xp"] == 10
    assert delivery.status() == {"missing_capture": 0, "delivered": 2}
    assert delivery.reconcile() == {"captured": 0}
    assert delivery.drain() == {"delivered": 0, "replayed": 0, "ignored": 0, "retryable": 0}


def test_english_practice_and_real_passed_checkpoint_share_atomic_delivery(context):
    _, people, ledger, delivery, _ = context
    english(context)
    english(context, checkpoint=True)
    result = delivery.drain()
    assert result["delivered"] == 2 and result["retryable"] == result["ignored"] == 0
    assert ledger.progress(people[0])["total_xp"] == 20


@pytest.mark.parametrize("context", ["preview"], indirect=True)
def test_preview_reads_verified_delivery_and_exposes_only_opted_in_members(context):
    url, (learner, peer, unassigned), ledger, delivery, _ = context
    app = application(url, learner, peer=peer, unassigned=unassigned, outsider=str(uuid4()))
    policy = synthetic_policy()
    ledger.create_league(LEAGUE_KEY, policy_key=policy.policy_key, title=LEAGUE_TITLE)
    for member in (learner, peer):
        ledger.register_membership(member, LEAGUE_KEY)

    def get(path, token="learner"):
        return api_request(app, "GET", f"{BASE}/{path}", token)

    def prefer(yes, token="learner"):
        return api_request(app, "PUT", f"{BASE}/opt-in", token, json={"opted_in": yes})

    assert get("progress", "outsider").json()["error"]["code"] == "engagement_not_registered"
    assert get("progress", "unassigned").json()["league"]["assigned"] is False
    assert prefer(True, "unassigned").status_code == 404
    assert get("standings").status_code == 403
    assert prefer(True).status_code == 200
    assert prefer(True, "peer").status_code == 200
    maths(context)
    english(context)
    assert delivery.drain()["delivered"] == 2
    progress = get("progress")
    assert progress.headers["cache-control"] == "private, no-store"
    assert progress.json()["total_xp"] == 15
    assert progress.json()["streak"]["current_days"] == 1
    assert get("progress", "peer").json()["total_xp"] == 0
    board = get("standings", "peer")
    assert board.status_code == 200
    assert [r["xp"] for r in board.json()["entries"]] == [15, 0]
    assert board.json()["entries"][1]["is_you"] is True
    assert all(
        secret not in board.text for secret in (learner, peer, "@example.invalid", "source_key")
    )
    assert prefer(True).status_code == 200
    assert [r["xp"] for r in get("standings", "peer").json()["entries"]] == [15, 0]
    assert prefer(False).json()["public_alias"] is None
    assert get("standings").status_code == 403
    assert len(get("standings", "peer").json()["entries"]) == 1
    assert get("progress").json()["total_xp"] == 15
    assert prefer(True).status_code == 200
    assert [r["xp"] for r in get("standings", "peer").json()["entries"]] == [0, 0]
    ledger.set_eligible(learner, False)
    assert get("progress").json()["total_xp"] == 15
    assert get("standings").status_code == 403
    assert len(get("standings", "peer").json()["entries"]) == 1
    assert prefer(False).status_code == 200
    assert prefer(True).status_code == 403

    # A partially applied schema must not appear as empty progress or standings.
    with psycopg.connect(url) as connection:
        connection.execute("alter table engagement_xp_events rename to missing_xp_events")
    unavailable = get("progress")
    assert unavailable.status_code == 503
    assert unavailable.json()["error"]["code"] == "engagement_preview_unavailable"
    assert unavailable.headers["cache-control"] == "private, no-store"


def test_maths_checkpoint_requires_persisted_pass_evidence(context):
    url, people, ledger, delivery, _ = context
    _, session = maths(context, mode="checkpoint")
    assert delivery.status() == {"missing_capture": 0}
    with psycopg.connect(url) as connection:
        connection.execute(
            "insert into mastery_events(student_id,event_type,source_practice_session_id) "
            "values(%s,'checkpoint_passed',%s)",
            (people[0], session["session_id"]),
        )
    assert delivery.drain()["delivered"] == 1
    assert ledger.progress(people[0])["total_xp"] == 10


@pytest.mark.parametrize(
    "invalid", ["preview", "short", "no_attempt", "wrong_owner", "unpublished", "excluded"]
)
def test_invalid_completions_never_award(context, invalid):
    url, people, ledger, delivery, _ = context
    _, session = maths(
        context,
        preview=invalid == "preview",
        count=1 if invalid == "short" else None,
        finish=invalid != "no_attempt",
    )
    with psycopg.connect(url) as connection:
        if invalid == "no_attempt":
            connection.execute(
                """insert into session_questions(practice_session_id,question_version_id,position,
                selection_reason,status,resolved_at)
                select s.id,v.id,row_number() over(order by q.stable_key),'unseen','correct',now()
                from practice_sessions s join math_questions q
                on s.scope->'question_keys' ? q.stable_key
                join math_question_versions v on v.question_id=q.id and v.is_current
                where s.id=%s limit %s""",
                (session["session_id"], session["question_count"]),
            )
            connection.execute(
                "update practice_sessions set status='completed',completed_at=now() where id=%s",
                (session["session_id"],),
            )
        elif invalid == "wrong_owner":
            connection.execute(
                "update engagement_completion_outbox set status='ignored',reason_code='test',processed_at=now()"
            )
            connection.execute(
                "insert into engagement_completion_outbox(student_id,source_kind,source_id) "
                "values(%s,'maths_practice',%s)",
                (people[1], session["session_id"]),
            )
        elif invalid == "unpublished":
            connection.execute("update math_questions set status='draft'")
    if invalid == "wrong_owner":
        delivery.configure_account(people[1], enabled=True)
    if invalid == "excluded":
        ledger.set_eligible(people[0], False)
    assert delivery.drain()["ignored"] == 1
    assert ledger.progress(people[0])["total_xp"] == ledger.progress(people[1])["total_xp"] == 0


def test_capture_and_award_roll_back_together_on_crashes_and_repair_missed_capture(
    context, monkeypatch
):
    url, people, ledger, delivery, _ = context
    _, session = maths(context, finish=False)
    with pytest.raises(RuntimeError), psycopg.connect(url) as connection:
        connection.execute(
            "update practice_sessions set status='completed',completed_at=now() where id=%s",
            (session["session_id"],),
        )
        raise RuntimeError("simulated completion crash")
    assert delivery.status() == {"missing_capture": 0}
    with psycopg.connect(url) as connection:
        connection.execute(
            "alter table practice_sessions disable trigger engagement_maths_completion"
        )
        connection.execute(
            "update practice_sessions set status='abandoned',abandoned_at=now() where id=%s",
            (session["session_id"],),
        )
    maths(context)
    with psycopg.connect(url) as connection:
        connection.execute(
            "alter table practice_sessions enable trigger engagement_maths_completion"
        )
    assert delivery.status()["missing_capture"] == 1
    assert delivery.reconcile(max_jobs=1) == {"captured": 1}
    finish = delivery._finish

    def crash(*args, **kwargs):
        finish(*args, **kwargs)
        raise RuntimeError("simulated crash after award and receipt SQL")

    monkeypatch.setattr(delivery, "_finish", crash)
    with pytest.raises(RuntimeError):
        delivery.drain()
    assert ledger.progress(people[0])["total_xp"] == 0
    assert delivery.status()["pending"] == 1
    monkeypatch.setattr(delivery, "_finish", finish)
    assert delivery.drain()["delivered"] == 1
    assert ledger.progress(people[0])["total_xp"] == 10


def test_disabled_pre_activation_activity_and_operator_pause(context):
    _, people, _, delivery, _ = context
    maths(context, learner=people[1])
    delivery.configure_account(people[1], enabled=True)
    assert delivery.reconcile() == {"captured": 0}
    delivery.configure_account(people[0], enabled=False)
    maths(context)
    assert delivery.status()["missing_capture"] == 0
    delivery.configure_account(people[0], enabled=True)
    assert delivery.reconcile()["captured"] == 1


def test_content_mismatch_is_retryable(context):
    _, people, ledger, delivery, catalogue = context
    maths(context)
    report = catalogue.report_for_lesson("n1-lesson-01")
    old = report.course.revision
    try:
        report.course.revision += 1
        assert delivery.drain(max_jobs=2)["retryable"] == 1
        assert ledger.progress(people[0])["total_xp"] == 0
        assert delivery.status()["pending"] == 1
    finally:
        report.course.revision = old
    assert delivery.drain()["delivered"] == 1


def test_private_evidence_and_erasure_include_completion_deliveries(context):
    url, people, _, delivery, _ = context
    repository = PostgresAccountDeletionRepository(
        url, "synthetic-erasure-secret-with-32-characters"
    )
    preview = repository.preview(people[0])
    maths(context)
    with psycopg.connect(url) as connection:
        for table in (
            "engagement_delivery_accounts",
            "engagement_completion_outbox",
            "engagement_completion_candidates",
        ):
            for role in ("anon", "authenticated"):
                assert connection.execute(
                    "select has_table_privilege(%s,%s,'SELECT')", (role, table)
                ).fetchone() == (False,)
        connection.execute("update profiles set role='academic_admin' where id=%s", (people[2],))
    admin = AuthenticatedLearner(people[2], "academic_admin")
    kwargs = {
        "confirmation_email": preview["email"],
        "reason": "Synthetic erasure",
        "request_id": "test-erasure",
    }
    with pytest.raises(BetaOperationsError) as stale:
        repository.execute(admin, people[0], preview_token=preview["preview_token"], **kwargs)
    assert stale.value.code == "deletion_preview_stale"
    current = repository.preview(people[0])
    assert current["counts"]["engagement_completion_outbox"] == 1
    assert delivery.drain()["delivered"] == 1
    current = repository.preview(people[0])
    assert repository.execute(admin, people[0], preview_token=current["preview_token"], **kwargs)[
        "deleted"
    ]
    assert delivery.status() == {"missing_capture": 0}


def test_gat_preview_and_protected_forms_never_award_even_with_reward_rules(context):
    url, people, ledger, delivery, _ = context
    with psycopg.connect(url) as connection:
        GatImporter(connection).import_all(GatCatalogue.model_validate(synthetic_source()))
    gat = GatAssessmentRepository(url, allow_draft_preview=True)
    for purpose in ("practice", "baseline", "endline"):
        session = gat.create_session(people[0], f"gat-form-{purpose}", purpose)
        gat.submit(people[0], session["session_id"])
    assert delivery.drain()["ignored"] == 3
    assert ledger.progress(people[0])["total_xp"] == 0
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select distinct reason_code from engagement_completion_outbox"
        ).fetchall() == [("gat_preview_only",)]


def test_delayed_worker_credits_capture_day_and_obeys_shared_daily_cap(context, monkeypatch):
    url, people, _, delivery, _ = context
    maths(context)
    english(context)
    english(context, checkpoint=True)
    with psycopg.connect(url) as connection:
        capture = connection.execute(
            "select min(captured_at) from engagement_completion_outbox"
        ).fetchone()[0]
    later = capture + timedelta(days=2)
    monkeypatch.setattr(delivery, "_now", lambda connection: later)
    assert delivery.drain()["delivered"] == 3
    progress = EngagementRepository(url, clock=lambda: later).progress(people[0])
    assert progress["total_xp"] == 25
    with psycopg.connect(url) as connection:
        rows = connection.execute(
            "select points,credited_at,created_at from engagement_xp_events order by points"
        ).fetchall()
    assert [r[0] for r in rows] == [5, 10, 10]
    assert all(r[1].date() == capture.date() and r[2] == later for r in rows)


def test_retryable_content_failure_does_not_starve_new_work(context):
    url, people, _, delivery, _ = context
    _, broken = maths(context)
    with psycopg.connect(url) as connection:
        connection.execute(
            "update practice_sessions set scope=jsonb_set(scope,'{lesson_revision}','999') where id=%s",
            (broken["session_id"],),
        )
    assert delivery.drain(max_jobs=1)["retryable"] == 1
    delivery.configure_account(people[1], enabled=True)
    maths(context, learner=people[1])
    assert delivery.drain(max_jobs=1)["delivered"] == 1
    with psycopg.connect(url) as connection:
        assert connection.execute(
            "select attempt_count,last_error_code from engagement_completion_outbox where status='pending'"
        ).fetchone() == (1, "engagement_content_unavailable")


def test_receipt_identity_is_immutable_and_preview_english_is_excluded(context):
    url, _, _, delivery, _ = context
    english(context, preview=True)
    assert delivery.drain()["ignored"] == 1
    with psycopg.connect(url) as connection:
        with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
            connection.execute(
                "update engagement_completion_outbox set status='pending',processed_at=null,reason_code=null"
            )
