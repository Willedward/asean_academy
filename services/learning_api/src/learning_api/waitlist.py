"""The landing page's waiting list: public sign-up, staff list and withdrawal."""

from __future__ import annotations

import hashlib
import hmac
import logging
import re
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request
from psycopg.rows import dict_row
from pydantic import Field, field_validator

from .abuse import POLICIES, RateLimitPolicy, client_ip, opaque_subject
from .contracts import ApiModel
from .conventions import current_request_id
from .db import connect
from .dependencies import (
    AcademicAdminLearnerDependency,
    AdminWriteRateLimitDependency,
    rate_limiter,
)
from .turnstile import require_human

LOGGER = logging.getLogger("learning_api.waitlist")
POLICIES["waitlist_ip"] = RateLimitPolicy("waitlist_ip", 20, 60 * 60, "ip")
POLICIES["waitlist_number"] = RateLimitPolicy("waitlist_number", 5, 24 * 60 * 60, "waitlist-number")
# Notice versions the sign-up form may agree to. Add the new date whenever the notice changes.
NOTICE_VERSIONS = frozenset({"2026-12-05"})
# Sign-ups are kept until invited or for this long, whichever comes first (the notice says 12 months).
RETENTION_DAYS = 365


class WaitlistRequest(ApiModel):
    who: Literal["parent", "student"]
    name: str = Field(min_length=1, max_length=80)
    whatsapp: str = Field(min_length=8, max_length=24)
    grade: Literal["sd5", "sd6", "smp7", "smp8", "other"]
    early: bool
    consentVersion: str = Field(min_length=1, max_length=40)  # noqa: N815 - the page's field names
    consentAt: datetime | None = None  # noqa: N815
    lang: Literal["en", "id"]
    website: str = Field(default="", max_length=200)
    source: str | None = Field(default=None, pattern=r"^[a-z0-9-]{1,40}$")
    turnstileToken: str | None = Field(default=None, max_length=2048)  # noqa: N815

    @field_validator("name")
    @classmethod
    def tidy_name(cls, value: str) -> str:
        return " ".join(value.split())

    @field_validator("whatsapp")
    @classmethod
    def e164(cls, value: str) -> str:
        number = re.sub(r"[\s\-()]", "", value)
        if not re.fullmatch(r"\+[1-9][0-9]{7,14}", number):
            raise ValueError("Use the international format, for example +6281234567890.")
        return number


class WaitlistResult(ApiModel):
    status: Literal["joined", "already", "full"]


class WaitlistEntry(ApiModel):
    entry_id: UUID
    parent_name: str | None
    whatsapp: str | None
    who: str
    grade: str
    wants_early: bool
    lang: str
    source: str | None
    status: Literal["queued", "invited", "withdrawn"]
    created_at: datetime


class WaitlistList(ApiModel):
    entries: list[WaitlistEntry]
    total: int
    early_total: int


class WaitlistStatusRequest(ApiModel):
    status: Literal["invited", "withdrawn"]


router = APIRouter(prefix="/api/v1", tags=["waitlist"])


def _connect(request: Request):
    url = request.app.state.settings.database_url
    if not url:
        raise HTTPException(503, detail={"code": "waitlist_unavailable", "message": "The waiting list is unavailable."})
    return connect(url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)


def _limit(request: Request, policy_key: str, raw: str) -> None:
    settings = request.app.state.settings
    if not settings.rate_limits_enabled:
        return
    policy = POLICIES[policy_key]
    decision = rate_limiter(request).consume(
        policy, opaque_subject(settings.abuse_hash_secret, policy.subject_kind, raw),
        request_id=current_request_id(request), path=request.url.path,
    )
    if not decision.allowed:
        raise HTTPException(429, detail={"code": "rate_limit_exceeded", "message": "Too many sign-ups. Try again later."},
                            headers={"Retry-After": str(decision.retry_after_seconds)})


def _erase_expired(connection) -> None:
    """Erase contact details the notice says we no longer keep. Runs on every sign-up and list."""
    connection.execute(
        """update waitlist_entries set status = 'withdrawn', whatsapp_e164 = null, parent_name = null,
               updated_at = now()
           where status = 'queued' and created_at < now() - make_interval(days => %s)""",
        (RETENTION_DAYS,),
    )


def _number_hash(secret: str, number: str) -> str:
    return hmac.new(secret.encode(), f"waitlist:{number}".encode(), hashlib.sha256).hexdigest()


@router.post("/waitlist", operation_id="joinWaitlist", response_model=WaitlistResult,
             summary="Join the waiting list from the landing page (no sign-in)")
def join_waitlist(body: WaitlistRequest, request: Request) -> WaitlistResult:
    settings = request.app.state.settings
    if not settings.waitlist_enabled:
        raise HTTPException(404, detail={"code": "waitlist_closed", "message": "The waiting list is not open."})
    address = client_ip(
        request,
        trust_proxy_headers=settings.trust_proxy_headers,
        proxy_secret=settings.proxy_signature_secret,
        trusted_proxy_hops=settings.trusted_proxy_hops,
    )
    _limit(request, "waitlist_ip", address)
    if body.website:  # The honeypot: answer like a person, keep nothing.
        return WaitlistResult(status="joined")
    require_human(settings, body.turnstileToken, address)
    if body.consentVersion not in NOTICE_VERSIONS:
        raise HTTPException(409, detail={"code": "notice_changed", "message": "The privacy notice changed. Reload the page."})
    _limit(request, "waitlist_number", body.whatsapp)
    digest = _number_hash(settings.abuse_hash_secret, body.whatsapp)
    with _connect(request) as connection:
        connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"waitlist:{digest}",))
        _erase_expired(connection)
        if connection.execute(
            "select 1 from waitlist_entries where whatsapp_sha256 = %s and status <> 'withdrawn'", (digest,)
        ).fetchone():
            return WaitlistResult(status="already")
        early_taken = connection.execute(
            "select count(*) as n from waitlist_entries where wants_early and status <> 'withdrawn'"
        ).fetchone()["n"]
        entry = connection.execute(
            """insert into waitlist_entries (whatsapp_e164, whatsapp_sha256, parent_name, who, grade,
                   wants_early, lang, source)
               values (%s, %s, %s, %s, %s, %s, %s, %s) returning id""",
            (body.whatsapp, digest, body.name, body.who, body.grade, body.early, body.lang, body.source),
        ).fetchone()["id"]
        connection.execute(
            """insert into waitlist_consent_events (entry_id, action, notice_version, client_consent_at,
                   request_id, ip_sha256) values (%s, 'granted', %s, %s, %s, %s)""",
            (entry, body.consentVersion, body.consentAt, current_request_id(request),
             opaque_subject(settings.abuse_hash_secret, "ip", address)),
        )
    LOGGER.info("waitlist_joined", extra={"request_id": current_request_id(request)})
    full = body.early and early_taken >= settings.waitlist_early_capacity
    return WaitlistResult(status="full" if full else "joined")


@router.get("/admin/waitlist", operation_id="listWaitlist", response_model=WaitlistList,
            summary="List waiting-list entries for staff")
def list_waitlist(request: Request, administrator: AcademicAdminLearnerDependency,
                  status: Annotated[Literal["queued", "invited", "withdrawn"] | None, Query()] = None,
                  limit: Annotated[int, Query(ge=1, le=500)] = 200) -> WaitlistList:
    del administrator
    with _connect(request) as connection:
        _erase_expired(connection)
        rows = connection.execute(
            """select id as entry_id, parent_name, whatsapp_e164 as whatsapp, who, grade, wants_early, lang,
                      source, status, created_at
               from waitlist_entries where %(status)s::text is null or status = %(status)s
               order by created_at desc limit %(limit)s""",
            {"status": status, "limit": limit},
        ).fetchall()
        totals = connection.execute(
            """select count(*) filter (where status <> 'withdrawn') as total,
                      count(*) filter (where status <> 'withdrawn' and wants_early) as early_total
               from waitlist_entries"""
        ).fetchone()
    return WaitlistList(entries=rows, total=totals["total"], early_total=totals["early_total"])


@router.post("/admin/waitlist/{entry_id}/status", operation_id="updateWaitlistEntry", response_model=WaitlistEntry,
             summary="Mark an entry invited or withdrawn. Either erases its name and number")
def update_waitlist_entry(entry_id: UUID, body: WaitlistStatusRequest, request: Request,
                          administrator: AcademicAdminLearnerDependency, _rate_limit: AdminWriteRateLimitDependency) -> WaitlistEntry:
    with _connect(request) as connection:
        row = connection.execute(
            """update waitlist_entries set status = %s, updated_at = now()
                , whatsapp_e164 = null, parent_name = null
                where id = %s and status <> 'withdrawn'
                returning id as entry_id, parent_name, whatsapp_e164 as whatsapp, who, grade, wants_early, lang,
                          source, status, created_at""",
            (body.status, entry_id),
        ).fetchone()
        if row is None:
            raise HTTPException(404, detail={"code": "waitlist_entry_not_found", "message": "No open entry with that id."})
        if body.status == "withdrawn":
            connection.execute(
                """insert into waitlist_consent_events (entry_id, action, notice_version, request_id)
                   select %s, 'withdrawn', notice_version, %s from waitlist_consent_events
                   where entry_id = %s order by id desc limit 1""",
                (entry_id, current_request_id(request), entry_id),
            )
    LOGGER.info("waitlist_entry_updated", extra={"request_id": current_request_id(request),
                                                 "status": body.status, "actor": administrator.learner_id})
    return WaitlistEntry(**row)
