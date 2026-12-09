"""The staff usage report reads real ledger rows: tokens, cost, failures, periods and per-student totals."""

from datetime import timedelta

import psycopg
import pytest
from test_ai_call_receipts_postgres import setup_call
from test_launch_readiness_postgres import catalogue as catalogue  # noqa: F401
from test_launch_readiness_postgres import clean_template as clean_template  # noqa: F401
from test_launch_readiness_postgres import database as database  # noqa: F401

from learning_api.ai_call_receipts import CallEvidence
from learning_api.ai_usage import build_report, report_csv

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
