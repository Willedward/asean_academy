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

CONTRACT = "ai-execution-valuation-v2"
ENVIRONMENTS = {"test", "development", "staging"}
LIMITATIONS = [
    "Legacy reservations remain proxies; instrumented dispatches take precedence, never add to them.",
    "Provider invoices, credits, cash paid, FX and historical plan attribution are unavailable.",
    "Unknown dispatches and uninstrumented historical calls may have unobserved supplier charges.",
    "Legacy tutor valuations may be full-reservation failure estimates; new receipts label quality.",
    "Historical retries, evaluation-lab and uninstrumented adapters cannot be reconstructed.",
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


def build_report(rows, *, namespace, environment, month, timezone, observed_at, calls=()):
    """Canonical reservations are valued once; other records only corroborate them."""
    if environment not in ENVIRONMENTS or not re.fullmatch(
        r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}", namespace
    ):
        raise ValueError("Select a stable source namespace and nonproduction environment")
    start, end = period_bounds(month, timezone)
    facts, exceptions, seen = [], [], {}
    open_budget = {"tutor": 0, "essay_feedback": 0}
    covered = {(c["feature"], str(c["reservation_id"])) for c in calls}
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
        # Coverage applies even when dispatch and reservation completion are in different months.
        if row.get("has_call_evidence") or identity in covered:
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
    facts.extend(_call_facts(calls, namespace, environment, start, end, exceptions))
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
                "valued_facts": 0,
                "unknown_cost_facts": 0,
                "execution_cost_micros_sgd": 0,
            },
        )
        if fact["execution_cost_micros_sgd"] is None:
            group["unknown_cost_facts"] += 1
        else:
            group["valued_facts"] += 1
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
        "period_basis": "dispatch_started_at_or_legacy_reservation_completed_at",
        "currency": "SGD",
        "unit": "micro-SGD",
        "supplier_billing_complete": False,
        "release_authorized": False,
        "facts": facts,
        "groups": sorted(groups.values(), key=lambda group: json.dumps(group, sort_keys=True)),
        "observed_open_reserved_budget_micros_sgd_by_feature": open_budget,
        "exceptions": sorted(
            exceptions,
            key=lambda item: (
                item["feature"],
                item["reservation_id"],
                item["code"],
                item.get("call_id", ""),
            ),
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
       exists(select 1 from ai_provider_calls c where c.tutor_reservation_id=r.id) as has_call_evidence,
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
       exists(select 1 from ai_provider_calls c where c.essay_reservation_id=r.id) as has_call_evidence,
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


CALLS_SQL = """
select c.id::text as call_id,c.student_id::text as learner_id,
    case when c.tutor_reservation_id is not null then 'tutor' else 'essay_feedback' end as feature,
    coalesce(c.tutor_reservation_id,c.essay_reservation_id)::text as reservation_id,
    coalesce(t.tutor_session_id,e.submission_id)::text as activity_id,
    c.essay_attempt_id::text as attempt_id,c.retry_of::text,c.provider_name,c.model_name,
    c.policy_version,c.input_price_micros_sgd,c.output_price_micros_sgd,c.started_at,
    r.id::text as receipt_id,r.outcome,r.valuation_quality,r.provider_request_id,
    r.input_tokens,r.output_tokens,r.cost_micros_sgd,r.observed_at,
    exists(select 1 from ai_provider_call_receipts other
        join ai_provider_calls oc on oc.id=other.call_id
        where other.call_id<>c.id and other.provider_request_id=r.provider_request_id
          and oc.provider_name=c.provider_name
          and not exists(select 1 from ai_provider_call_receipts next where next.supersedes=other.id))
        as supplier_identity_shared,
    (select count(*) from ai_provider_call_receipts h where h.call_id=c.id) as observation_count
from ai_provider_calls c
left join tutor_usage_reservations t on t.id=c.tutor_reservation_id
left join english_essay_feedback_reservations e on e.id=c.essay_reservation_id
left join ai_provider_call_receipts r on r.call_id=c.id
    and not exists(select 1 from ai_provider_call_receipts n where n.supersedes=r.id)
where c.started_at >= %(start)s and c.started_at < %(end)s
order by c.started_at,c.id
"""


def _call_facts(calls, namespace, environment, start, end, exceptions):
    seen, result = {}, []
    for call in calls:
        call_id = str(call["call_id"])
        encoded = json.dumps(call, sort_keys=True, default=str)
        if call_id in seen:
            if seen[call_id] != encoded:
                raise ValueError("Conflicting duplicate provider call")
            continue
        seen[call_id] = encoded
        occurred = _instant(call["started_at"])
        if not start <= occurred < end:
            continue
        cost = call.get("cost_micros_sgd")
        if cost is not None:
            cost = _amount(cost)
        flags = []
        if cost is None:
            flags.append("provider_charge_unknown")
        if not call.get("receipt_id"):
            flags.append("dispatch_outcome_unobserved")
        if not call.get("provider_request_id"):
            flags.append("missing_supplier_request_identity")
        reference = {"feature": call["feature"], "reservation_id": str(call["reservation_id"])}
        key = json.dumps([CONTRACT, namespace, environment, "call", call_id], separators=(",", ":"))
        fact = {
            "fact_id": hashlib.sha256(key.encode()).hexdigest(),
            "source_namespace": namespace,
            "environment": environment,
            **reference,
            "learner_id": str(call["learner_id"]),
            "activity_id": str(call["activity_id"]),
            "occurred_at": occurred.isoformat(),
            "provider_name": call["provider_name"],
            "model_name": call["model_name"],
            "policy_version": call["policy_version"],
            "routing_mode": None,
            "route_decision_id": None,
            "provider_class": "synthetic"
            if call["provider_name"] in {"synthetic", "development-fake"}
            else "unverified",
            "identity_basis": "local_provider_dispatch",
            "valuation_basis": call.get("valuation_quality") or "unknown",
            "currency": "SGD",
            "unit": "micro-SGD",
            "execution_cost_micros_sgd": cost,
            "input_tokens": call.get("input_tokens"),
            "output_tokens": call.get("output_tokens"),
            "attempt_id": call.get("attempt_id"),
            "source_event_ids": [],
            "flags": flags,
            **{
                k: call.get(k)
                for k in (
                    "call_id",
                    "receipt_id",
                    "retry_of",
                    "provider_request_id",
                    "input_price_micros_sgd",
                    "output_price_micros_sgd",
                    "outcome",
                    "observation_count",
                )
            },
        }
        if call.get("supplier_identity_shared"):
            fact["reported_cost_micros_sgd"] = fact["execution_cost_micros_sgd"]
            fact["execution_cost_micros_sgd"] = None
            fact["flags"].append("shared_supplier_identity_needs_reconciliation")
        result.append(fact)
    # A shared supplier response ID might be a replay rather than a second charge.
    # Preserve each dispatch but withhold ambiguous valuations from aggregate totals.
    identities = {}
    for fact in result:
        if fact["provider_request_id"]:
            identities.setdefault((fact["provider_name"], fact["provider_request_id"]), []).append(
                fact
            )
    for duplicates in identities.values():
        if len(duplicates) > 1:
            for fact in duplicates:
                if "shared_supplier_identity_needs_reconciliation" in fact["flags"]:
                    continue
                fact["reported_cost_micros_sgd"] = fact["execution_cost_micros_sgd"]
                fact["execution_cost_micros_sgd"] = None
                fact["flags"].append("shared_supplier_identity_needs_reconciliation")
    for fact in result:
        exceptions.extend(
            {
                "feature": fact["feature"],
                "reservation_id": fact["reservation_id"],
                "call_id": fact["call_id"],
                "code": flag,
            }
            for flag in fact["flags"]
        )
    return result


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
            "ai_provider_calls",
            "ai_provider_call_receipts",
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
            calls=connection.execute(CALLS_SQL, {"start": start, "end": end}).fetchall(),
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
        "identity_basis",
        "valuation_basis",
        "call_id",
        "receipt_id",
        "retry_of",
        "provider_request_id",
        "input_price_micros_sgd",
        "output_price_micros_sgd",
    ]
    output = io.StringIO(newline="")
    writer = csv.DictWriter(output, fieldnames=fields, quoting=csv.QUOTE_ALL)
    writer.writeheader()
    for fact in report["facts"]:
        row = {key: fact.get(key) for key in fields}
        row["flags"] = ";".join(row["flags"])
        writer.writerow({key: _spreadsheet_text(value) for key, value in row.items()})
    return output.getvalue()
