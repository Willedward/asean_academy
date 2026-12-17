"""Private append-only per-dispatch evidence, independent of learner quota settlement.

A start with no receipt is deliberately an unknown outcome, including a crash between
recording intent and sending bytes. Nothing here authorises replay or asserts an invoice.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from threading import Lock
from uuid import uuid4

from psycopg.rows import dict_row

from .db import connect

_LIMIT = 2**63 - 1


@dataclass(frozen=True)
class CallEvidence:
    outcome: str
    valuation_quality: str = "unknown"
    provider_request_id: str | None = None
    input_tokens: int | None = None
    output_tokens: int | None = None
    cost_micros_sgd: int | None = None

    def __post_init__(self):
        if self.outcome not in {"response_received", "transport_error", "reconciled"}:
            raise ValueError("Invalid provider outcome")
        if self.valuation_quality not in {
            "unknown",
            "configured_token_estimate",
            "provider_estimate",
            "synthetic",
        }:
            raise ValueError("Invalid valuation quality")
        for value in (self.input_tokens, self.output_tokens, self.cost_micros_sgd):
            if value is not None and (type(value) is not int or not 0 <= value <= _LIMIT):
                raise ValueError("Invalid provider usage")
        if self.provider_request_id is not None and not re.fullmatch(
            r"[A-Za-z0-9_.:/-]{1,200}", self.provider_request_id
        ):
            raise ValueError("Invalid provider request identity")
        if (self.valuation_quality == "unknown") != (self.cost_micros_sgd is None):
            raise ValueError("Unknown charges must remain null")
        if self.valuation_quality == "synthetic" and self.cost_micros_sgd != 0:
            raise ValueError("Synthetic work cannot assert a supplier charge")
        if self.valuation_quality == "configured_token_estimate" and (
            self.input_tokens is None or self.output_tokens is None
        ):
            raise ValueError("Token estimates require reported token counts")


def _key(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_.:-]{1,100}", value):
        raise ValueError("Invalid evidence key")


class CallDispatchDenied(ValueError):
    def __init__(self, reason):
        super().__init__("Provider dispatch denied: " + reason)
        self.reason = reason


class InMemoryCallLedger:
    """Explicit synthetic test storage; never used by a PostgreSQL repository."""

    def __init__(self):
        self.calls = {}
        self.receipts = {}
        self.lock = Lock()

    def start(self, **source):
        with self.lock:
            if source.get("essay_attempt_id") and any(
                c.get("essay_attempt_id") == source["essay_attempt_id"] for c in self.calls.values()
            ):
                raise CallDispatchDenied("already_dispatched")
            call_id = str(uuid4())
            self.calls[call_id] = {"id": call_id, **source, "started_at": datetime.now(UTC)}
            return call_id

    def record(self, call_id, evidence_key, evidence: CallEvidence, *, supersedes=None):
        _key(evidence_key)
        with self.lock:
            source = self.calls[call_id]
            if evidence.valuation_quality == "synthetic" and source["provider_name"] not in {
                "synthetic",
                "development-fake",
            }:
                raise ValueError("Synthetic receipt requires a synthetic source")
            payload = {
                "call_id": call_id,
                "evidence_key": evidence_key,
                "supersedes": supersedes,
                **asdict(evidence),
            }
            existing = next(
                (
                    r
                    for r in self.receipts.values()
                    if (r["call_id"], r["evidence_key"]) == (call_id, evidence_key)
                ),
                None,
            )
            if existing:
                if any(existing[k] != v for k, v in payload.items()):
                    raise ValueError("Conflicting provider receipt replay")
                return existing["id"]
            if supersedes is not None and self.receipts[supersedes]["call_id"] != call_id:
                raise ValueError("Cannot supersede another call")
            if any(
                r["call_id"] == call_id and r["supersedes"] == supersedes
                for r in self.receipts.values()
            ):
                raise ValueError("Provider evidence already has a successor")
            receipt_id = str(uuid4())
            self.receipts[receipt_id] = {
                "id": receipt_id,
                **payload,
                "observed_at": datetime.now(UTC),
            }
            return receipt_id


class PostgresCallLedger:
    def __init__(self, database_url):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        )

    def start(self, **source):
        call_id = str(uuid4())
        with self._connect() as connection:
            # Pin the worker lease as well as the immutable source identity. A recovered
            # or superseded worker must not start a new call.
            lease = source.pop("lease_token", None)
            if source.get("essay_attempt_id"):
                valid = connection.execute(
                    """select id from english_essay_provider_feedback_attempts
                       where id=%s and lease_token=%s and status='processing'
                         and lease_expires_at>clock_timestamp() for update""",
                    (source["essay_attempt_id"], lease),
                ).fetchone()
                if not valid:
                    raise CallDispatchDenied("lease_lost")
                if connection.execute(
                    "select 1 from ai_provider_calls where essay_attempt_id=%s",
                    (source["essay_attempt_id"],),
                ).fetchone():
                    raise CallDispatchDenied("already_dispatched")
            connection.execute(
                """insert into ai_provider_calls(id,student_id,tutor_reservation_id,
                    essay_reservation_id,essay_attempt_id,retry_of,provider_name,model_name,
                    policy_version,input_price_micros_sgd,output_price_micros_sgd)
                    values(%(id)s,%(student_id)s,%(tutor_reservation_id)s,%(essay_reservation_id)s,
                    %(essay_attempt_id)s,%(retry_of)s,%(provider_name)s,%(model_name)s,
                    %(policy_version)s,%(input_price_micros_sgd)s,%(output_price_micros_sgd)s)""",
                {"id": call_id, **source},
            )
        return call_id

    def record(self, call_id, evidence_key, evidence: CallEvidence, *, supersedes=None):
        _key(evidence_key)
        values = {
            "call_id": call_id,
            "evidence_key": evidence_key,
            "supersedes": supersedes,
            **asdict(evidence),
        }
        with self._connect() as connection:
            # Serialize observation appends, including same-key replays, per call.
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s,0))", (call_id,))
            source = connection.execute(
                "select student_id,provider_name from ai_provider_calls where id=%s",
                (call_id,),
            ).fetchone()
            if not source:
                raise ValueError("Provider call does not exist")
            if evidence.valuation_quality == "synthetic" and source["provider_name"] not in {
                "synthetic",
                "development-fake",
            }:
                raise ValueError("Synthetic receipt requires a synthetic source")
            existing = connection.execute(
                """select id::text,call_id::text,evidence_key,supersedes::text,outcome,
                   valuation_quality,provider_request_id,input_tokens,output_tokens,cost_micros_sgd
                   from ai_provider_call_receipts where call_id=%s and evidence_key=%s""",
                (call_id, evidence_key),
            ).fetchone()
            if existing:
                if any(existing[k] != v for k, v in values.items()):
                    raise ValueError("Conflicting provider receipt replay")
                return existing["id"]
            receipt_id = str(uuid4())
            connection.execute(
                """insert into ai_provider_call_receipts(id,call_id,student_id,evidence_key,
                    supersedes,outcome,valuation_quality,provider_request_id,input_tokens,
                    output_tokens,cost_micros_sgd) values(%(id)s,%(call_id)s,%(student_id)s,
                    %(evidence_key)s,%(supersedes)s,%(outcome)s,%(valuation_quality)s,
                    %(provider_request_id)s,%(input_tokens)s,%(output_tokens)s,%(cost_micros_sgd)s)""",
                {"id": receipt_id, "student_id": source["student_id"], **values},
            )
        return receipt_id


class CallRecorder:
    """One logical generation; each physical retry gets its own durable call ID."""

    def __init__(
        self,
        ledger,
        *,
        student_id,
        provider_name,
        model_name,
        policy_version,
        tutor_reservation_id=None,
        essay_reservation_id=None,
        essay_attempt_id=None,
        lease_token=None,
        input_price_micros_sgd=None,
        output_price_micros_sgd=None,
    ):
        self.ledger = ledger
        self.source = dict(
            student_id=student_id,
            provider_name=provider_name,
            model_name=model_name,
            policy_version=policy_version,
            tutor_reservation_id=tutor_reservation_id,
            essay_reservation_id=essay_reservation_id,
            essay_attempt_id=essay_attempt_id,
            lease_token=lease_token,
            input_price_micros_sgd=input_price_micros_sgd,
            output_price_micros_sgd=output_price_micros_sgd,
        )
        self.last_call = None

    def bind_transport(self, provider_name, model_name, input_price, output_price):
        if self.last_call is not None:
            raise ValueError("Cannot change an existing dispatch identity")
        self.source.update(
            provider_name=provider_name,
            model_name=model_name,
            input_price_micros_sgd=input_price,
            output_price_micros_sgd=output_price,
        )

    def start(self):
        self.last_call = self.ledger.start(**self.source, retry_of=self.last_call)
        return self.last_call

    def record(self, call_id, evidence):
        return self.ledger.record(call_id, "transport", evidence)
