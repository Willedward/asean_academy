"""Aggregate, read-only recovery diagnostics. Never starts jobs or authorises release."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import psycopg
from psycopg import IsolationLevel
from psycopg.rows import dict_row

from .config import REQUIRED_SCHEMA_REVISION


def recovery_status(database_url: str, root: Path) -> dict:
    checks = []
    with psycopg.connect(
        database_url, connect_timeout=5, prepare_threshold=None, row_factory=dict_row
    ) as connection:
        connection.read_only = True
        connection.isolation_level = IsolationLevel.REPEATABLE_READ
        connection.execute("set local statement_timeout='5s'")
        readonly = connection.execute("show transaction_read_only").fetchone()
        if readonly["transaction_read_only"] != "on":
            raise RuntimeError("Read-only snapshot required")

        def collect(name, query, *, attention=()):
            try:
                with connection.transaction():
                    values = dict(connection.execute(query).fetchone())
                checks.append(
                    {
                        "id": name,
                        "status": "attention" if any(values[key] for key in attention) else "pass",
                        "counts": values,
                    }
                )
            except Exception as error:
                checks.append({"id": name, "status": "blocked", "error_type": type(error).__name__})

        try:
            with connection.transaction():
                actual = {
                    r["version"]
                    for r in connection.execute(
                        "select version from supabase_migrations.schema_migrations"
                    )
                }
            expected = {
                p.name.split("_", 1)[0] for p in (root / "supabase/migrations").glob("*.sql")
            }
            checks.append(
                {
                    "id": "schema",
                    "status": "pass" if expected and actual == expected else "blocked",
                    "counts": {
                        "applied": len(actual),
                        "missing": len(expected - actual),
                        "unknown": len(actual - expected),
                    },
                    "api_required_revision": REQUIRED_SCHEMA_REVISION,
                }
            )
        except Exception as error:
            checks.append({"id": "schema", "status": "blocked", "error_type": type(error).__name__})
        collect(
            "essay_queue",
            """select
            count(*) filter(where status='queued') as queued,
            count(*) filter(where status='processing') as processing,
            count(*) filter(where status='processing' and coalesce(lease_expires_at,
                updated_at+interval '5 minutes')<clock_timestamp()) as expired_leases,
            count(*) filter(where status='permanent_failed') as failed
            from english_essay_provider_feedback_attempts""",
            attention=("expired_leases",),
        )
        collect(
            "completion_delivery",
            """select count(*) filter(where o.status='pending') as pending,
            count(*) filter(where o.status='pending' and o.attempt_count>0) as retried_pending,
            count(*) filter(where o.status='delivered' and (e.id is null or e.student_id<>o.student_id)) as invalid_receipts
            from engagement_completion_outbox o left join engagement_xp_events e on e.id=o.event_id""",
            attention=("pending", "invalid_receipts"),
        )
        collect(
            "delivery_accounts",
            "select count(*) filter(where enabled) as enabled from engagement_delivery_accounts",
        )
        collect(
            "gat_sessions",
            """select count(*) filter(where status='in_progress') as in_progress,
            count(*) filter(where status='in_progress' and deadline_at<clock_timestamp()) as expired_unsubmitted,
            count(*) filter(where status='submitted') as submitted from gat_sessions""",
            attention=("expired_unsubmitted",),
        )
        collect(
            "synthetic_payments",
            """select count(*) filter(where o.status='pending') as pending,
            count(*) filter(where o.status='paid') as paid,
            count(*) filter(where o.status='paid' and e.order_id is null) as missing_grants,
            count(*) filter(where o.status in ('refunded','disputed') and e.revoked_at is null
                and e.order_id is not null) as missing_revocations
            from payment_test_orders o left join payment_test_entitlements e on e.order_id=o.id""",
            attention=("missing_grants", "missing_revocations"),
        )
        collect(
            "privacy_requests",
            "select count(*) as recorded_deletions from account_deletion_records",
        )
    state = (
        "blocked"
        if any(c["status"] == "blocked" for c in checks)
        else ("needs_attention" if any(c["status"] == "attention" for c in checks) else "observed")
    )
    return {
        "schema_version": "1.0.0",
        "kind": "recovery_diagnostics",
        "observed_at": datetime.now(UTC).isoformat(),
        "status": state,
        "read_only": True,
        "automatic_actions": False,
        "release_authorized": False,
        "checks": checks,
        "limits": "Aggregate observations only; no learner bodies or identifiers. "
        "Synthetic payment state is not production settlement evidence. "
        "No worker, retry, refund, deletion or release is performed.",
    }
