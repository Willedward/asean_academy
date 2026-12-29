"""Read-only GAT administration. Protected payloads and responses never leave this module."""

from __future__ import annotations

import hashlib
import json

from .admin_repository import BetaOperationsError

TABLES = (
    "gat_question_versions",
    "gat_form_versions",
    "gat_form_items",
    "gat_sessions",
    "gat_session_keys",
    "gat_responses",
    "gat_save_keys",
)
LEARNER_TABLES = (
    ("gat_test_sessions", "student_id=%s"),
    ("gat_test_session_keys", "student_id=%s"),
    ("gat_test_responses", "session_id in (select id from gat_test_sessions where student_id=%s)"),
    ("gat_test_save_keys", "session_id in (select id from gat_test_sessions where student_id=%s)"),
    ("gat_practice_sessions", "student_id=%s"),
    ("gat_practice_session_keys", "student_id=%s"),
    (
        "gat_practice_items",
        "session_id in (select id from gat_practice_sessions where student_id=%s)",
    ),
)
PURPOSES = ("practice", "baseline", "endline")


def available(connection):
    rows = connection.execute(
        "select to_regclass(name) is not null as present from unnest(%s::text[]) as name",
        (["public." + table for table in TABLES],),
    ).fetchall()
    presence = [row["present"] for row in rows]
    if not any(presence):
        return False
    if not all(presence):
        raise BetaOperationsError("gat_schema_incomplete", "The GAT schema is incomplete.", 503)
    for table in TABLES:
        if connection.execute(
            "select row_security_active(%s::regclass) as active", (table,)
        ).fetchone()["active"]:
            raise BetaOperationsError(
                "gat_snapshot_filtered",
                "GAT administration requires an unfiltered server snapshot.",
                503,
            )
    return True


def inventory(connection):
    if not available(connection):
        return {
            "available": False,
            "draft_only": True,
            "release_authorized": False,
            "inventory_fingerprint": None,
            "purposes": [],
        }
    # Explicit immutable metadata only. No prompt/title/choices/checkers/provenance payloads.
    digest = hashlib.sha256(b"gat-admin-inventory-v1")
    counts = {
        purpose: {
            "purpose": purpose,
            "current_questions": 0,
            "question_revisions": 0,
            "current_forms": 0,
            "form_revisions": 0,
            "current_form_items": 0,
        }
        for purpose in PURPOSES
    }
    for kind, table, role in (
        ("question", "gat_question_versions", "role"),
        ("form", "gat_form_versions", "purpose"),
    ):
        for row in connection.execute(
            f"select id::text,stable_key,revision,{role} as purpose,content_sha256,is_current from {table} order by stable_key,revision"
        ):
            digest.update(json.dumps([kind, dict(row)], sort_keys=True).encode())
            counts[row["purpose"]][f"{kind}_revisions"] += 1
            if row["is_current"]:
                counts[row["purpose"]][f"current_{kind}s"] += 1
    for row in connection.execute("""
        select f.id::text as form_id,f.purpose,f.is_current,i.position,i.question_version_id::text
        from gat_form_items i join gat_form_versions f on f.id=i.form_version_id
        order by f.id,i.position
    """):
        digest.update(json.dumps(["item", dict(row)], sort_keys=True).encode())
        if row["is_current"]:
            counts[row["purpose"]]["current_form_items"] += 1
    return {
        "available": True,
        "draft_only": True,
        "release_authorized": False,
        "inventory_fingerprint": digest.hexdigest(),
        "purposes": list(counts.values()),
    }


def progress(connection, learner_id):
    if not available(connection):
        return {
            "learner_id": learner_id,
            "available": False,
            "draft_preview_only": True,
            "purposes": [],
        }
    rows = connection.execute(
        """
        select s.purpose,count(*)::integer as sessions_started,
            count(*) filter(where s.status='submitted')::integer as sessions_submitted,
            count(*) filter(where s.status='in_progress')::integer as sessions_in_progress,
            count(*) filter(where s.status='in_progress' and s.deadline_at<=transaction_timestamp())::integer
                as expired_unsubmitted,
            coalesce(sum((select count(*) from gat_responses r where r.session_id=s.id)),0)::integer
                as saved_responses,
            max(s.started_at) as last_started_at,max(s.submitted_at) as last_submitted_at
        from gat_sessions s where s.student_id=%s group by s.purpose
        order by s.purpose
    """,
        (learner_id,),
    ).fetchall()
    return {
        "learner_id": learner_id,
        "available": True,
        "draft_preview_only": True,
        "purposes": [dict(row) for row in rows],
    }


def deletion_fingerprint(connection, learner_id):
    """Bind a signed erasure preview to GAT and maths-mock evidence, including saves.

    Source rows are hashed on the server and never returned to the administrator.
    This complements the existing whole-account counts; no new retention policy.
    """
    preview = (
        ("gat_sessions", "student_id=%s"),
        ("gat_session_keys", "student_id=%s"),
        ("gat_responses", "session_id in (select id from gat_sessions where student_id=%s)"),
        ("gat_save_keys", "session_id in (select id from gat_sessions where student_id=%s)"),
    )
    learner = connection.execute(
        "select to_regclass('public.gat_test_sessions') is not null as present"
    ).fetchone()["present"]
    tables = (preview if available(connection) else ()) + (LEARNER_TABLES if learner else ())
    if connection.execute("select to_regclass('public.maths_mock_sessions') as name").fetchone()["name"]:
        tables += (("maths_mock_sessions", "student_id=%s"), ("maths_mock_start_keys", "student_id=%s"))
    if not tables:
        return "gat-absent"
    digest = hashlib.sha256(b"gat-deletion-snapshot-v1")
    for table, condition in tables:
        # Hash private rows solely for freshness; never include them in a preview/API/log.
        for row in connection.execute(
            f"select to_jsonb(records)::text as value from {table} records where {condition} order by to_jsonb(records)::text",
            (learner_id,),
        ):
            digest.update(json.dumps([table, row["value"]], separators=(",", ":")).encode())
    return digest.hexdigest()
