"""Read-only, nonproduction execution valuations; never supplier bills or finance writes."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import re
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import psycopg
from psycopg.conninfo import conninfo_to_dict
from psycopg.rows import dict_row

CONTRACT = "ai-execution-valuation-v1"
ENVIRONMENTS = {"test", "development", "staging"}
LIMITATIONS = [
    "Reservation identity is a local call proxy, not a supplier request identifier.",
    "Provider invoices, credits, cash paid, FX and historical plan attribution are unavailable.",
    "Released/failed/unknown calls may have supplier charges absent from the operational ledger.",
    "Tutor usage may include a conservative full-reservation charge after a failed generation.",
    "Separate charged retries/shadow calls without separate ledger identities cannot be recovered.",
    "Cached/reasoning token detail and effective supplier pricing versions are not recorded.",
    "Evaluation-lab calls and usage deleted under account deletion are outside this extraction.",
]


def period_bounds(month: str, timezone: str):
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month):
        raise ValueError("Use YYYY-MM")
    year, number = map(int, month.split("-"))
    zone = ZoneInfo(timezone)
    start = datetime(year, number, 1, tzinfo=zone)
    end = datetime(year + (number == 12), number % 12 + 1, 1, tzinfo=zone)
    return start.astimezone(UTC), end.astimezone(UTC)


def _instant(value):
    result = datetime.fromisoformat(value) if isinstance(value, str) else value
    if not isinstance(result, datetime) or result.tzinfo is None:
        raise ValueError("Expected an aware timestamp")
    return result.astimezone(UTC)


def _amount(value):
    if type(value) is not int or value < 0:
        raise ValueError("Expected nonnegative integer micro-SGD")
    return value


def build_report(rows, *, namespace, environment, month, timezone, observed_at):
    """Canonical reservations are valued once; other records only corroborate them."""
    if environment not in ENVIRONMENTS or not re.fullmatch(
        r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}", namespace
    ):
        raise ValueError("Select a stable source namespace and nonproduction environment")
    start, end = period_bounds(month, timezone)
    facts, exceptions, seen = [], [], {}
    open_budget = {"tutor": 0, "essay_feedback": 0}
    for row in rows:
        feature = row["feature"]
        if feature not in open_budget:
            raise ValueError("Unknown cost feature")
        identity = (feature, str(row["reservation_id"]))
        encoded = json.dumps(row, sort_keys=True, default=str)
        if identity in seen:
            if seen[identity] != encoded:
                raise ValueError("Conflicting duplicate reservation identity")
            continue
        seen[identity] = encoded
        # These are all preselected, private IDs/metadata; never copy source payloads.
        reference = {"feature": feature, "reservation_id": identity[1]}
        if row["status"] == "reserved":
            if _instant(row["created_at"]) < end:
                open_budget[feature] += _amount(row["reserved_cost_micros_sgd"])
                exceptions.append({**reference, "code": "unresolved_reservation"})
            continue
        completed = _instant(row["completed_at"])
        if not start <= completed < end:
            continue
        terminal = "reconciled" if feature == "tutor" else "committed"
        if row["status"] == "released":
            exceptions.append({**reference, "code": "released_charge_unknown"})
            continue
        if row["status"] != terminal:
            raise ValueError("Unknown reservation state")
        cost = _amount(row["actual_cost_micros_sgd"])
        evidence = row["terminal_events"]
        flags = []
        if not evidence:
            flags.append("missing_terminal_event")
        elif any(
            type(event["cost_micros_sgd"]) is not int or event["cost_micros_sgd"] != cost
            for event in evidence
        ):
            flags.append("terminal_event_cost_mismatch")
        if len(evidence) > 1:
            flags.append("multiple_terminal_events")
        if feature == "essay_feedback" and row.get("attempt_status") != "succeeded":
            flags.append("missing_successful_attempt")
        provider, model = row.get("provider_name"), row.get("model_name")
        if not provider or not model:
            flags.append("missing_provider_attribution")
        if feature == "tutor":
            flags.append("token_measurement_or_failure_estimate_not_distinguishable")
        tokens = {}
        for name in ("input_tokens", "output_tokens"):
            value = row.get(name)
            tokens[name] = _amount(value) if value is not None else None
        key = json.dumps([CONTRACT, namespace, environment, *identity], separators=(",", ":"))
        fact = {
            "fact_id": hashlib.sha256(key.encode()).hexdigest(),
            "source_namespace": namespace,
            "environment": environment,
            **reference,
            "learner_id": str(row["learner_id"]),
            "activity_id": str(row["activity_id"]),
            "occurred_at": completed.isoformat(),
            "provider_name": provider,
            "model_name": model,
            "policy_version": row.get("policy_version"),
            "routing_mode": row.get("routing_mode"),
            "provider_class": "synthetic"
            if provider in {"synthetic", "development-fake"}
            else "unverified",
            "identity_basis": "local_reservation_proxy",
            "valuation_basis": "operational_execution_valuation",
            "currency": "SGD",
            "unit": "micro-SGD",
            "execution_cost_micros_sgd": cost,
            **tokens,
            "source_event_ids": sorted(str(event["id"]) for event in evidence),
            "attempt_id": str(row["attempt_id"]) if row.get("attempt_id") else None,
            "route_decision_id": str(row["route_decision_id"])
            if row.get("route_decision_id")
            else None,
            "flags": sorted(flags),
        }
        facts.append(fact)
        exceptions.extend({**reference, "code": flag} for flag in flags)
    facts.sort(key=lambda fact: (fact["occurred_at"], fact["fact_id"]))
    groups = {}
    for fact in facts:
        key = (fact["feature"], fact["provider_class"], fact["provider_name"], fact["model_name"])
        group = groups.setdefault(
            key,
            {
                "feature": key[0],
                "provider_class": key[1],
                "provider_name": key[2],
                "model_name": key[3],
                "valued_reservations": 0,
                "execution_cost_micros_sgd": 0,
            },
        )
        group["valued_reservations"] += 1
        group["execution_cost_micros_sgd"] += fact["execution_cost_micros_sgd"]
    report = {
        "contract": CONTRACT,
        "mode": "nonproduction_read_only",
        "source_namespace": namespace,
        "environment": environment,
        "month": month,
        "reporting_timezone": timezone,
        "window_start_utc": start.isoformat(),
        "window_end_utc_exclusive": end.isoformat(),
        "period_basis": "reservation_completed_at",
        "currency": "SGD",
        "unit": "micro-SGD",
        "supplier_billing_complete": False,
        "release_authorized": False,
        "facts": facts,
        "groups": sorted(groups.values(), key=lambda group: json.dumps(group, sort_keys=True)),
        "observed_open_reserved_budget_micros_sgd_by_feature": open_budget,
        "exceptions": sorted(
            exceptions, key=lambda item: (item["feature"], item["reservation_id"], item["code"])
        ),
        "limitations": LIMITATIONS,
    }
    report["report_digest"] = hashlib.sha256(
        json.dumps(report, sort_keys=True).encode()
    ).hexdigest()
    report["observed_at"] = _instant(observed_at).isoformat()
    return report


# Each source has exactly one canonical reservation row. Event arrays avoid fan-out.
TUTOR_SQL = """
select 'tutor' as feature, r.id::text as reservation_id, r.student_id::text as learner_id,
       r.tutor_session_id::text as activity_id, r.status::text, r.created_at, r.completed_at,
       r.reserved_cost_micros_sgd, r.actual_cost_micros_sgd,
       r.actual_input_tokens as input_tokens, r.actual_output_tokens as output_tokens,
       d.provider_name, d.model_name, coalesce(d.policy_version,s.model_policy_version) as policy_version,
       d.routing_mode, d.id::text as route_decision_id,
       coalesce((select jsonb_agg(jsonb_build_object('id',e.id::text,
           'cost_micros_sgd',e.usage->'cost_micros_sgd') order by e.id)
           from tutor_usage_events e where e.reservation_id=r.id and e.event_type='reconciled'),
           '[]'::jsonb) as terminal_events
from tutor_usage_reservations r
join tutor_sessions s on s.id=r.tutor_session_id
left join tutor_route_decisions d on d.reservation_id=r.id
where (r.completed_at >= %(start)s and r.completed_at < %(end)s)
   or (r.status='reserved' and r.created_at < %(end)s)
order by r.id
"""
ESSAY_SQL = """
select 'essay_feedback' as feature, r.id::text as reservation_id, r.student_id::text as learner_id,
       r.submission_id::text as activity_id, r.status, r.created_at, r.completed_at,
       r.reserved_cost_micros_sgd, r.actual_cost_micros_sgd,
       r.provider_name, r.model_name, r.policy_version, a.id::text as attempt_id,
       a.status as attempt_status,
       coalesce((select jsonb_agg(jsonb_build_object('id',e.id::text,
           'cost_micros_sgd',e.usage->'cost_micros_sgd') order by e.id)
           from english_essay_feedback_usage_events e
           where e.reservation_id=r.id and e.event_type='committed'), '[]'::jsonb) as terminal_events
from english_essay_feedback_reservations r
left join english_essay_provider_feedback_attempts a on a.reservation_id=r.id
where (r.completed_at >= %(start)s and r.completed_at < %(end)s)
   or (r.status='reserved' and r.created_at < %(end)s)
order by r.id
"""


def extract_report(database_url, *, namespace, environment, month, timezone="Asia/Jakarta"):
    # This preparation tool deliberately cannot target remote/production databases.
    info = conninfo_to_dict(database_url)
    if info.get("host") not in {"localhost", "127.0.0.1", "::1"} or info.get("hostaddr") not in {
        None,
        "127.0.0.1",
        "::1",
    }:
        raise ValueError("Use an explicitly selected loopback disposable database")
    if environment not in ENVIRONMENTS:
        raise ValueError("Production extraction is not enabled")
    start, end = period_bounds(month, timezone)
    with psycopg.connect(database_url, connect_timeout=10, row_factory=dict_row) as connection:
        connection.execute("set transaction isolation level repeatable read, read only")
        connection.execute("set local statement_timeout='30s'")
        connection.execute("set local search_path=public,pg_catalog")
        for table in (
            "tutor_usage_reservations",
            "tutor_sessions",
            "tutor_route_decisions",
            "tutor_usage_events",
            "english_essay_feedback_reservations",
            "english_essay_provider_feedback_attempts",
            "english_essay_feedback_usage_events",
        ):
            if connection.execute(
                "select row_security_active(%s::regclass) as active", (table,)
            ).fetchone()["active"]:
                raise ValueError("A filtered learner snapshot cannot be used as an academy report")
        observed = connection.execute("select transaction_timestamp() as at").fetchone()["at"]
        rows = connection.execute(TUTOR_SQL, {"start": start, "end": end}).fetchall()
        rows += connection.execute(ESSAY_SQL, {"start": start, "end": end}).fetchall()
        return build_report(
            rows,
            namespace=namespace,
            environment=environment,
            month=month,
            timezone=timezone,
            observed_at=observed,
        )


def _spreadsheet_text(value):
    if not isinstance(value, str):
        return value
    trimmed = value.lstrip()
    leading = value[: len(value) - len(trimmed)]
    # Treat controls and locale-specific formula prefixes as text too. Do not change
    # canonical JSON; CSV is a human-viewing export, not a lossless ingestion format.
    if trimmed.startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠", "\x00")) or any(
        character in leading for character in ("\t", "\r", "\n")
    ):
        return "'" + value
    return value


def facts_csv(report):
    """A private export with spreadsheet-formula neutralisation for every text cell."""
    fields = [
        "fact_id",
        "source_namespace",
        "environment",
        "feature",
        "reservation_id",
        "learner_id",
        "activity_id",
        "occurred_at",
        "provider_name",
        "model_name",
        "policy_version",
        "routing_mode",
        "provider_class",
        "currency",
        "unit",
        "execution_cost_micros_sgd",
        "input_tokens",
        "output_tokens",
        "flags",
    ]
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=fields, quoting=csv.QUOTE_ALL)
    writer.writeheader()
    for fact in report["facts"]:
        row = {key: fact[key] for key in fields}
        row["flags"] = ";".join(row["flags"])
        writer.writerow({key: _spreadsheet_text(value) for key, value in row.items()})
    return output.getvalue()
