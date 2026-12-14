"""The staff usage report reads real ledger rows: tokens, cost, failures, periods and per-student totals."""

from dataclasses import replace
from datetime import timedelta

import psycopg
import pytest
from test_ai_call_receipts_postgres import setup_call
from test_ai_cost_report_postgres import tutor_session
from test_launch_readiness_postgres import catalogue as catalogue  # noqa: F401
from test_launch_readiness_postgres import clean_template as clean_template  # noqa: F401
from test_launch_readiness_postgres import database as database  # noqa: F401

from learning_api.ai_call_receipts import CallEvidence
from learning_api.ai_spend_alerts import AiSpendAlerts
from learning_api.ai_usage import academy_caps, build_report, report_csv
from learning_api.config import Settings
from learning_api.tutor_repository import (
    PostgresTutorRepository,
    TutorLimits,
    UsageReservationQuote,
)

pytestmark = pytest.mark.postgres
TZ = "Asia/Jakarta"


def test_usage_adds_up_by_period_and_student(database):  # noqa: F811
    _tutor, _reservation, rec = setup_call(database)
    answered = rec.start()
    rec.record(answered, CallEvidence("response_received", valuation_quality="provider_estimate",
                                      input_tokens=1200, output_tokens=300, cost_micros_sgd=1800))
    failed = rec.start()
    rec.record(failed, CallEvidence("transport_error"))
    rec.start()  # Lost mid-flight: no receipt.
    with psycopg.connect(database) as connection:
        today, student = connection.execute(
            "select (now() at time zone %s)::date, student_id from ai_provider_calls limit 1", (TZ,)
        ).fetchone()

    report = build_report(database, TZ, "day", today - timedelta(days=6), today)
    totals = report.totals
    assert (totals.calls, totals.failed_calls, totals.unrecorded_calls, totals.students) == (3, 1, 1, 1)
    assert (totals.input_tokens, totals.output_tokens, totals.cost_micros_sgd) == (1200, 300, 1800)
    assert [p.calls for p in report.series] == [0, 0, 0, 0, 0, 0, 3]  # Every day shown, empty ones as zero.
    assert report.students[0].student_id == student and report.students[0].input_tokens == 1200

    monthly = build_report(database, TZ, "month", today.replace(day=1), today)
    assert len(monthly.series) == 1 and monthly.series[0].output_tokens == 300
    assert build_report(database, TZ, "day", today, today, feature="essay_feedback").totals.calls == 0
    assert build_report(database, TZ, "day", today - timedelta(days=3), today - timedelta(days=1)).totals.calls == 0

    lines = report_csv(report).splitlines()
    assert lines[0].startswith("section,period_start,student_id")
    assert lines[-1].startswith(f"student,,{student},") and lines[-1].endswith(",0.001800")


def test_tutor_spend_alert_is_recorded_once_a_month_and_sent_after_commit(database):  # noqa: F811
    learner, session = tutor_session(database)
    sent = []

    class Outbox:
        def send(self, email):
            # The send runs after commit, so the alert row is visible to another connection.
            with psycopg.connect(database) as connection:
                assert connection.execute("select count(*) from ai_spend_alerts").fetchone()[0] == 1
            sent.append(email)

    alerts = AiSpendAlerts(percent=80, recipients=("founder@example.test",), sender=Outbox(), run=lambda task: task())
    tutor = PostgresTutorRepository(database, spend_alerts=alerts)
    # Academy cap 12,000 micros: one 10,000 micro reservation is 83%.
    limits = TutorLimits(20, 100000, 1000000, 12000, 5000, 500, 10000)
    quote = UsageReservationQuote(5000, 500, 10000)
    first = tutor.reserve(learner, session, limits, request_id="alert-1", quote=quote)
    assert len(sent) == 1 and "AI tutor spending at 80%" in sent[0].subject
    tutor.release(first, request_id="alert-1", reason="test")
    tutor.reserve(learner, session, limits, request_id="alert-2", quote=quote)
    assert len(sent) == 1

    with psycopg.connect(database) as connection:
        row = connection.execute(
            "select feature, threshold_percent, spent_micros_sgd, limit_micros_sgd from ai_spend_alerts"
        ).fetchone()
    assert row == ("tutor", 80, 10000, 12000)

    settings = replace(
        Settings.from_environment(),
        tutor_academy_monthly_cost_limit_micros_sgd=12000,
        english_essay_academy_monthly_cost_limit_micros_sgd=500_000_000,
    )
    caps = {cap.feature: cap for cap in academy_caps(database, settings, first.usage_month)}
    assert (caps["tutor"].spent_micros_sgd, caps["tutor"].status) == (10000, "warning")
    assert (caps["essay_feedback"].spent_micros_sgd, caps["essay_feedback"].status) == (0, "ok")
