"""Shared, privacy-preserving request rate limits for sensitive API mutations."""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import math
import threading
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from psycopg.rows import dict_row

from .db import connect


@dataclass(frozen=True, slots=True)
class RateLimitPolicy:
    key: str
    limit: int
    window_seconds: int
    subject_kind: str = "learner"


@dataclass(frozen=True, slots=True)
class RateLimitDecision:
    allowed: bool
    limit: int
    remaining: int
    reset_at: datetime

    @property
    def retry_after_seconds(self) -> int:
        return max(1, math.ceil((self.reset_at - datetime.now(UTC)).total_seconds()))


CLIENT_ADDRESS_HEADER = "x-academy-client-address"
CLIENT_ADDRESS_SIGNATURE_HEADER = "x-academy-client-address-signature"

POLICIES = {
    "onboarding_learner": RateLimitPolicy("onboarding_learner", 5, 15 * 60),
    "onboarding_ip": RateLimitPolicy("onboarding_ip", 60, 15 * 60, "ip"),
    "practice_session_write": RateLimitPolicy("practice_session_write", 30, 10 * 60),
    "practice_attempt": RateLimitPolicy("practice_attempt", 120, 10 * 60),
    # Hints, give-ups and mistake reasons: the actions worth protecting from abuse.
    "practice_support": RateLimitPolicy("practice_support", 60, 10 * 60),
    # Reads that every map or page load makes (league, points, GAT lists, essay status).
    # Their own bucket, so moving around the map never uses up the practice budget.
    "learner_page_read": RateLimitPolicy("learner_page_read", 600, 10 * 60),
    "learner_progress_write": RateLimitPolicy("learner_progress_write", 120, 10 * 60),
    "learner_preferences_write": RateLimitPolicy("learner_preferences_write", 30, 10 * 60),
    # A 100-question test saves and re-reads each answer; pictures are not counted.
    "gat_read": RateLimitPolicy("gat_read", 400, 10 * 60),
    "gat_write": RateLimitPolicy("gat_write", 300, 10 * 60),
    "tutor_message": RateLimitPolicy("tutor_message", 20, 10 * 60),
    "admin_write": RateLimitPolicy("admin_write", 30, 10 * 60),
    # Reviewers record whole batches at speed; still per staff account.
    "content_review_write": RateLimitPolicy("content_review_write", 120, 10 * 60),
    # A parent types a child's link code: a few tries per account, more per network (a school).
    "parent_link_guardian": RateLimitPolicy("parent_link_guardian", 10, 60 * 60),
    "parent_link_ip": RateLimitPolicy("parent_link_ip", 30, 60 * 60, "ip"),
}


class RateLimiter(Protocol):
    def consume(
        self,
        policy: RateLimitPolicy,
        subject_hash: str,
        *,
        request_id: str,
        path: str,
    ) -> RateLimitDecision: ...


def opaque_subject(secret: str, kind: str, value: str) -> str:
    """Return a stable HMAC without persisting a learner ID, IP address, or token."""

    return hmac.new(
        secret.encode("utf-8"),
        f"{kind}:{value}".encode(),
        hashlib.sha256,
    ).hexdigest()


def client_address_signature(secret: str, address: str) -> str:
    return opaque_subject(secret, "client-address", address)


def forwarded_client_address(header: str, trusted_proxy_hops: int = 1) -> str:
    """Return the address the nearest trusted proxy saw, or "" when there is none.

    Proxies append to X-Forwarded-For, so the client controls every entry before the
    ones our own proxies added. With N trusted hops the client is the N-th from the right.
    """

    entries = [entry.strip() for entry in header.split(",") if entry.strip()]
    if not entries:
        return ""
    hops = max(1, trusted_proxy_hops)
    return entries[-hops] if len(entries) >= hops else entries[0]


def client_ip(
    request,
    *,
    trust_proxy_headers: bool,
    proxy_secret: str | None = None,
    trusted_proxy_hops: int = 1,
) -> str:
    value = request.client.host if request.client else "unknown"
    if trust_proxy_headers:
        forwarded = forwarded_client_address(
            request.headers.get("x-forwarded-for", ""), trusted_proxy_hops
        )
        if forwarded:
            value = forwarded
    # The web proxy calls this API from one address, so it signs the learner's address.
    address = request.headers.get(CLIENT_ADDRESS_HEADER, "").strip()
    signature = request.headers.get(CLIENT_ADDRESS_SIGNATURE_HEADER, "")
    if (
        proxy_secret
        and address
        and hmac.compare_digest(
            signature.encode(), client_address_signature(proxy_secret, address).encode()
        )
    ):
        value = address
    try:
        return str(ipaddress.ip_address(value))
    except ValueError:
        return "unknown"


class InMemoryRateLimiter:
    """Single-process development/test implementation with the production contract."""

    def __init__(self, *, clock=time.time):
        self._clock = clock
        self._buckets: dict[tuple[str, str], tuple[float, int]] = {}
        self._lock = threading.Lock()

    def consume(
        self,
        policy: RateLimitPolicy,
        subject_hash: str,
        *,
        request_id: str,
        path: str,
    ) -> RateLimitDecision:
        del request_id, path
        now = self._clock()
        key = (policy.key, subject_hash)
        with self._lock:
            started_at, count = self._buckets.get(key, (now, 0))
            if now >= started_at + policy.window_seconds:
                started_at, count = now, 0
            count += 1
            self._buckets[key] = (started_at, count)
        return RateLimitDecision(
            allowed=count <= policy.limit,
            limit=policy.limit,
            remaining=max(0, policy.limit - count),
            reset_at=datetime.fromtimestamp(started_at + policy.window_seconds, UTC),
        )


class PostgresRateLimiter:
    """Atomic fixed-window counters shared by every hosted API replica."""

    def __init__(self, database_url: str):
        self.database_url = database_url

    def consume(
        self,
        policy: RateLimitPolicy,
        subject_hash: str,
        *,
        request_id: str,
        path: str,
    ) -> RateLimitDecision:
        with connect(
            self.database_url,
            connect_timeout=5,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        ) as connection:
            row = connection.execute(
                """
                insert into api_rate_limit_counters as counters (
                    policy_key, subject_hash, window_started_at, request_count, updated_at
                ) values (%s, %s, now(), 1, now())
                on conflict (policy_key, subject_hash) do update set
                    request_count = case
                        when counters.window_started_at + make_interval(secs => %s) <= now()
                            then 1
                        else counters.request_count + 1
                    end,
                    window_started_at = case
                        when counters.window_started_at + make_interval(secs => %s) <= now()
                            then now()
                        else counters.window_started_at
                    end,
                    updated_at = now()
                returning request_count,
                          window_started_at + make_interval(secs => %s) as reset_at
                """,
                (
                    policy.key,
                    subject_hash,
                    policy.window_seconds,
                    policy.window_seconds,
                    policy.window_seconds,
                ),
            ).fetchone()
            if row is None:
                raise RuntimeError("Rate-limit counter did not return a result.")
            allowed = row["request_count"] <= policy.limit
            if not allowed:
                connection.execute(
                    """
                    insert into api_security_events (
                        event_type, policy_key, subject_hash, request_id, request_path
                    ) values ('rate_limit_exceeded', %s, %s, %s, %s)
                    """,
                    (policy.key, subject_hash, request_id, path),
                )
            return RateLimitDecision(
                allowed=allowed,
                limit=policy.limit,
                remaining=max(0, policy.limit - row["request_count"]),
                reset_at=row["reset_at"],
            )


def decision_headers(decision: RateLimitDecision) -> dict[str, str]:
    return {
        "RateLimit-Limit": str(decision.limit),
        "RateLimit-Remaining": str(decision.remaining),
        "RateLimit-Reset": str(max(0, decision.retry_after_seconds)),
    }
