"""Real ledger extraction, synthetic provider evidence and enforced read-only snapshots."""

from __future__ import annotations

import json
import os
import subprocess
from datetime import datetime
from pathlib import Path
from uuid import uuid4
from zoneinfo import ZoneInfo

import psycopg
import pytest
from psycopg.conninfo import make_conninfo
from psycopg.types.json import Jsonb
from test_essay_fake_worker_postgres import enqueue
from test_launch_readiness_postgres import catalogue as catalogue
from test_launch_readiness_postgres import clean_template as clean_template
from test_launch_readiness_postgres import database as database

from learning_api import ai_cost_report
from learning_api.ai_cost_report import extract_report
from learning_api.english_essay_fake_worker import run_fake_batch
from learning_api.tutor_repository import (
    PostgresTutorRepository,
    TutorLimits,
    UsageActual,
    UsageReservationQuote,
)
from learning_api.tutor_routing import TutorRouteDecision, TutorRoutePlan

pytestmark = pytest.mark.postgres


def tutor_session(url):
    learner, practice, session = map(str, (uuid4(), uuid4(), uuid4()))
    with psycopg.connect(url) as connection:
        connection.execute(
            "insert into auth.users(id,email) values(%s,'synthetic@example.test')", (learner,)
        )
        bank, question, lesson = connection.execute("""
            select q.bank_id,v.id,l.id from math_questions q
            join math_question_versions v on v.question_id=q.id and v.is_current
            cross join course_lessons lessons join lesson_versions l on l.lesson_id=lessons.id
            where q.stable_key='n1-l1-01' and l.is_current and lessons.lesson_key='n1-lesson-01'
        """).fetchone()
        connection.execute(
            """insert into practice_sessions(id,student_id,bank_id,requested_question_count,scope)
                              values(%s,%s,%s,1,'{"lesson_key":"n1-lesson-01"}')""",
            (practice, learner, bank),
        )
        assignment = connection.execute(
            """insert into session_questions(practice_session_id,question_version_id,position,selection_reason)
                                           values(%s,%s,1,'unseen') returning id""",
            (practice, question),
        ).fetchone()[0]
        connection.execute(
            """insert into tutor_sessions(id,student_id,lesson_version_id,session_question_id,answer_lock_state,model_policy_version)
                              values(%s,%s,%s,%s,'{"answer_locked":true,"solution_locked":true}','synthetic-v1')""",
            (session, learner, lesson, assignment),
        )
    return learner, session


def extract(url):
    return extract_report(
        url,
        namespace="postgres-cost-regression-v1",
        environment="test",
        month=datetime.now(ZoneInfo("Asia/Jakarta")).strftime("%Y-%m"),
    )


def test_real_reservation_event_route_and_feedback_evidence_never_multiply_cost(database, tmp_path):
    learner, session = tutor_session(database)
    tutor = PostgresTutorRepository(database)
    limits = TutorLimits(20, 100000, 1000000, 10000000, 5000, 500, 10000)
    target = TutorRouteDecision(
        policy_version="synthetic-v1",
        tier="economy",
        provider_name="synthetic",
        model_name="synthetic-tutor-v1",
        mode="socratic_prompt",
        question_difficulty=1,
        score=0,
        reason_codes=("economy_sufficient",),
        max_output_tokens=500,
        input_cost_per_million_micros_sgd=1000000,
        output_cost_per_million_micros_sgd=10000000,
    )

    def reserve(key):
        return tutor.reserve(
            learner,
            session,
            limits,
            request_id=key,
            quote=UsageReservationQuote(5000, 500, 10000),
            routing=TutorRoutePlan("shadow", target, target),
        )

    first = reserve("synthetic-cost-first")
    tutor.reconcile(first, UsageActual(20, 10, 101), limits, request_id="synthetic-settle")
    # A second charged call is separate even within the same learner/session.
    second = reserve("synthetic-cost-retry")
    tutor.charge_failed_generation(
        second, UsageActual(30, 10, 202), limits=limits, request_id="synthetic-failure"
    )
    released = reserve("synthetic-cost-release")
    tutor.release(released, request_id="synthetic-release", reason="synthetic-error")
    pending = reserve("synthetic-cost-open")
    tutor.append_message(
        session,
        role="assistant",
        mode="socratic_prompt",
        content={"blocks": [{"type": "text", "text": "PRIVATE TUTOR TEXT"}]},
        model_name="synthetic-tutor-v1",
        prompt_version="fixture-v1",
        provider_name="synthetic",
        model_tier="economy",
        route_decision_id=first.route_decision_id,
        token_usage={"input_tokens": 20, "output_tokens": 10, "cost_micros_sgd": 101},
    )
    repository, _, _, _, _ = enqueue(database)
    assert run_fake_batch(repository)["succeeded"] == 1
    repository, _, _, _, _ = enqueue(database)
    assert run_fake_batch(repository, scenario="timeout")["failed"] == 1
    with psycopg.connect(database) as connection:
        # Corroborating replay evidence must never be added as another expense.
        connection.execute(
            """insert into tutor_usage_events(reservation_id,student_id,tutor_session_id,event_type,request_id,usage)
                              values(%s,%s,%s,'reconciled','synthetic-duplicate',%s)""",
            (first.reservation_id, learner, session, Jsonb({"cost_micros_sgd": 101})),
        )
        before = connection.execute("select count(*) from tutor_usage_events").fetchone()[0]
    report = extract(database)
    assert len(report["facts"]) == 4
    assert sum(group["execution_cost_micros_sgd"] for group in report["groups"]) == 303
    assert report["observed_open_reserved_budget_micros_sgd_by_feature"]["tutor"] == 10000
    assert {e["code"] for e in report["exceptions"]} >= {
        "multiple_terminal_events",
        "released_charge_unknown",
        "unresolved_reservation",
    }
    first_fact = next(f for f in report["facts"] if f["reservation_id"] == first.reservation_id)
    assert len(first_fact["source_event_ids"]) == 2
    assert first_fact["route_decision_id"] == first.route_decision_id
    assert first_fact["routing_mode"] == "shadow"
    assert sum(g["unknown_cost_facts"] for g in report["groups"]) == 1
    essay = next(
        f
        for f in report["facts"]
        if f["feature"] == "essay_feedback" and f["execution_cost_micros_sgd"] == 0
    )
    assert (
        essay["provider_class"] == "synthetic"
        and essay["attempt_id"]
        and essay["input_tokens"] is None
    )
    assert "PRIVATE TUTOR TEXT" not in json.dumps(report) and "private test data" not in json.dumps(
        report
    )
    assert extract(database)["report_digest"] == report["report_digest"]
    artifact = tmp_path / "private-export"
    process = subprocess.run(
        [
            str(Path(__file__).resolve().parents[1] / ".venv/bin/python"),
            "services/learning_api/scripts/ai_cost_report.py",
            "--test-mode",
            "--database-env",
            "COST_TEST_URL",
            "--source-namespace",
            "postgres-cost-regression-v1",
            "--environment",
            "test",
            "--month",
            report["month"],
            "--output-dir",
            str(artifact),
        ],
        cwd=Path(__file__).resolve().parents[3],
        env={**os.environ, "COST_TEST_URL": database},
        text=True,
        capture_output=True,
        check=True,
    )
    assert json.loads(process.stdout)["execution_facts"] == 4
    assert (
        json.loads((artifact / "report.json").read_text())["report_digest"]
        == report["report_digest"]
    )
    assert (artifact / "facts.csv").exists()
    with psycopg.connect(database) as connection:
        assert connection.execute("select count(*) from tutor_usage_events").fetchone()[0] == before
        assert (
            connection.execute(
                "select status from tutor_usage_reservations where id=%s", (pending.reservation_id,)
            ).fetchone()[0]
            == "reserved"
        )


def test_database_enforces_read_only_and_schema_errors_do_not_become_empty_reports(
    database, monkeypatch
):
    with pytest.raises(ValueError, match="filtered learner"):
        extract(make_conninfo(database, options="-c role=authenticated"))
    # A mutation inserted in place of a source SELECT must be rejected by PostgreSQL.
    monkeypatch.setattr(ai_cost_report, "TUTOR_SQL", "delete from tutor_usage_events returning id")
    with pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        extract(database)
    monkeypatch.setattr(ai_cost_report, "TUTOR_SQL", "select * from missing_ai_cost_source")
    with pytest.raises(psycopg.errors.UndefinedTable):
        extract(database)


def test_late_completed_old_reservation_uses_reporting_period_not_utc_budget_bucket(database):
    learner, session = tutor_session(database)
    reservation = str(uuid4())
    with psycopg.connect(database) as connection:
        connection.execute(
            """insert into tutor_usage_reservations(id,tutor_session_id,student_id,usage_date,usage_month,
                   status,reserved_tokens,reserved_cost_micros_sgd,actual_input_tokens,actual_output_tokens,
                   actual_cost_micros_sgd,created_at,completed_at)
                   values(%s,%s,%s,'2026-10-01','2026-10-01','reconciled',100,1000,20,10,400,
                          '2026-10-01T00:00:00Z','2026-11-30T17:00:00Z')""",
            (reservation, session, learner),
        )
    november = extract_report(
        database, namespace="period-fixture", environment="test", month="2026-11"
    )
    december = extract_report(
        database, namespace="period-fixture", environment="test", month="2026-12"
    )
    assert november["facts"] == []
    assert december["facts"][0]["execution_cost_micros_sgd"] == 400
    assert december["facts"][0]["flags"] == [
        "missing_provider_attribution",
        "missing_terminal_event",
        "token_measurement_or_failure_estimate_not_distinguishable",
    ]
