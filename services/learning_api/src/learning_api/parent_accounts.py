"""Parent accounts: link to a child with a one-time code, see progress, set consent, download data.

Parents never delete data. They request deletion, and staff run the existing deletion workflow.
"""

from __future__ import annotations

import hashlib
import json
import secrets
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from psycopg import sql
from psycopg.rows import dict_row
from pydantic import Field, field_validator

from .contracts import ApiModel
from .conventions import current_request_id
from .db import connect
from .dependencies import (
    AdminLearnerDependency,
    AdminWriteRateLimitDependency,
    LearnerDependency,
)
from .guardian_consent import parent_turned_off  # noqa: F401 - shared with the tutor check
from .paid_access import AccessSource, access_for

ConsentKey = Literal["learning", "aiTutor", "recordings", "monthlyReport", "marketing"]
CONSENT_KEYS: tuple[str, ...] = ("learning", "aiTutor", "recordings", "monthlyReport", "marketing")
REQUIRED_CONSENTS = frozenset({"learning"})
# The notice parents agree to. Change it whenever the parent privacy notice changes.
PARENT_NOTICE_VERSION = "draft-2026-12-05"
CODE_LIFETIME = timedelta(hours=24)
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # No 0/O or 1/I, so codes read aloud cleanly.
# Data a download leaves out: one-off request keys and answer keys, not the child's own work.
EXPORT_SKIPPED = ("idempotency", "_keys", "rate_limit")


class ParentError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code, self.status = code, status


class LinkCodeResponse(ApiModel):
    code: str
    expires_at: datetime


class LinkRequest(ApiModel):
    # No minimum length: a short code gets the same "wrong or expired" answer as any other bad code.
    code: str = Field(min_length=1, max_length=40)
    display_name: str = Field(min_length=1, max_length=80)

    @field_validator("display_name")
    @classmethod
    def tidy_name(cls, value: str) -> str:
        name = " ".join(value.split())
        if not name:  # Only spaces: refuse it here, before the database check fails with a 500.
            raise ValueError("Type your name.")
        return name


class ChildProgress(ApiModel):
    lessons_started: int
    lessons_learned: int
    last_active_on: datetime | None
    latest_readiness_percent: float | None


class ChildAccess(ApiModel):
    """The child's access to the course and their latest payment. Read-only."""

    active: bool
    source: AccessSource
    # The plan of the paid access that lasts longest, while any is active.
    plan_label: str | None
    ends_at: datetime | None
    renewal_due: bool
    latest_payment_status: Literal["awaiting_approval", "approved", "rejected", "refunded", "expired"] | None
    latest_payment_reference: str | None
    latest_payment_at: datetime | None


class ChildSummary(ApiModel):
    student_id: UUID
    display_name: str | None
    linked_at: datetime
    consents: dict[str, bool]
    progress: ChildProgress
    deletion_requested: bool
    access: ChildAccess


class ChildrenResponse(ApiModel):
    children: list[ChildSummary]
    # Who is signed in, so the page can say so before a child's account tries to link (a shared family phone).
    # Filled on the page's first load; other answers leave them as they are.
    signed_in_email: str | None = None
    can_link: bool = True


class LinkedParent(ApiModel):
    display_name: str | None
    linked_at: datetime


class ParentLinkStatus(ApiModel):
    """For the child: when their unused code ends (codes are kept only as hashes, so not the code itself), and
    which parents are linked."""

    code_expires_at: datetime | None
    parents: list[LinkedParent]


class ConsentChange(ApiModel):
    consents: dict[ConsentKey, bool] = Field(min_length=1)


class DeletionRequestBody(ApiModel):
    note: str | None = Field(default=None, max_length=500)


class DeletionRequestRecord(ApiModel):
    request_id: UUID
    student_id: UUID
    student_email: str | None
    student_name: str | None
    guardian_email: str | None
    note: str | None
    status: Literal["open", "done", "declined"]
    created_at: datetime


class DeletionRequestList(ApiModel):
    requests: list[DeletionRequestRecord]


class DeletionRequestClose(ApiModel):
    status: Literal["done", "declined"]


def _digest(code: str) -> str:
    # Parents type codes with spaces, without dashes, or without the "NS-" start.
    tidy = "".join(code.replace("-", "").split()).upper()
    if len(tidy) == 8:
        tidy = f"NS{tidy}"
    return hashlib.sha256(tidy.encode()).hexdigest()


def new_code() -> str:
    raw = "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))
    return f"NS-{raw[:4]}-{raw[4:]}"


class ParentRepository:
    def __init__(self, database_url: str, timezone: str = "Asia/Jakarta"):
        self.database_url = database_url
        self.timezone = timezone

    def _access(self, connection, student_id: str) -> dict:
        access = access_for(connection, student_id, self.timezone)
        # Payments follow the child's account, or their email until the account is linked.
        owner = """(student_id = %(s)s or (student_id is null and child_email =
                    (select lower(btrim(email)) from profiles where id = %(s)s)))"""
        plan = connection.execute(
            """select r.plan_label from payment_access_grants g join payment_requests r on r.id = g.payment_request_id
                where g.revoked_at is null and g.starts_at <= now() and g.ends_at > now()
                  and (g.student_id = %(s)s or (g.student_id is null and g.child_email =
                       (select lower(btrim(email)) from profiles where id = %(s)s)))
                order by g.ends_at desc limit 1""",
            {"s": student_id},
        ).fetchone()
        latest = connection.execute(
            f"""select status, reference, coalesce(decided_at, submitted_at, created_at) as at
                from payment_requests where {owner}
                order by coalesce(submitted_at, created_at) desc, id desc limit 1""",
            {"s": student_id},
        ).fetchone()
        return {
            # Paid, free beta or staff: the free plan (source "none") lets a child in but is not a subscription.
            "active": access.source != "none",
            "source": access.source,
            "plan_label": plan["plan_label"] if plan and access.source == "paid" else None,
            "ends_at": access.ends_at,
            "renewal_due": access.renewal_due,
            "latest_payment_status": latest["status"] if latest else None,
            "latest_payment_reference": latest["reference"] if latest else None,
            "latest_payment_at": latest["at"] if latest else None,
        }

    def _connect(self):
        return connect(self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row)

    def _role(self, connection, user_id: str) -> str | None:
        row = connection.execute("select role::text as role from profiles where id = %s", (user_id,)).fetchone()
        return row["role"] if row else None

    def account(self, learner) -> dict:
        with self._connect() as connection:
            role = self._role(connection, learner.learner_id)
        return {"signed_in_email": learner.email, "can_link": role in (None, "guardian")}

    def link_status(self, student_id: str) -> dict:
        with self._connect() as connection:
            code = connection.execute(
                """select max(expires_at) as expires_at from guardian_link_codes
                   where student_id = %s and used_at is null and expires_at > now()""",
                (student_id,),
            ).fetchone()
            parents = connection.execute(
                """select p.display_name, l.linked_at from guardian_links l left join profiles p on p.id = l.guardian_id
                   where l.student_id = %s and l.unlinked_at is null order by l.linked_at""",
                (student_id,),
            ).fetchall()
        return {"code_expires_at": code["expires_at"], "parents": parents}

    def create_code(self, student_id: str) -> dict:
        with self._connect() as connection:
            if self._role(connection, student_id) != "student":
                raise ParentError("student_required", "Only a student account can share a parent code.", 403)
            # One request at a time per child, so a double tap can't leave two live codes.
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"parent-code:{student_id}",))
            connection.execute(
                "update guardian_link_codes set expires_at = now() where student_id = %s and used_at is null "
                "and expires_at > now()",
                (student_id,),
            )
            code = new_code()
            expires = datetime.now(UTC) + CODE_LIFETIME
            connection.execute(
                "insert into guardian_link_codes (student_id, code_sha256, expires_at) values (%s, %s, %s)",
                (student_id, _digest(code), expires),
            )
        return {"code": code, "expires_at": expires}

    def link(self, guardian, body: LinkRequest, request_id: str) -> dict:
        if not guardian.email:
            raise ParentError("verified_email_required", "Sign in with a verified email address.", 409)
        with self._connect() as connection:
            role = self._role(connection, guardian.learner_id)
            if role not in (None, "guardian"):
                raise ParentError(
                    "parent_account_required",
                    "This account is a student or staff account. Sign in with the parent's own account.",
                    403,
                )
            row = connection.execute(
                "select * from guardian_link_codes where code_sha256 = %s for update", (_digest(body.code),)
            ).fetchone()
            if row is None or row["used_at"] is not None or row["expires_at"] <= datetime.now(UTC):
                raise ParentError("link_code_invalid", "That code is wrong or has expired. Ask your child for a new one.", 404)
            connection.execute(
                """insert into profiles (id, email, role, display_name) values (%s, %s, 'guardian', %s)
                   on conflict (id) do update set display_name = excluded.display_name, updated_at = now()""",
                (guardian.learner_id, guardian.email.strip().casefold(), body.display_name),
            )
            connection.execute(
                """insert into guardian_links (guardian_id, student_id) values (%s, %s)
                   on conflict (guardian_id, student_id) do update set unlinked_at = null, linked_at = now()""",
                (guardian.learner_id, row["student_id"]),
            )
            connection.execute(
                "update guardian_link_codes set used_at = now(), used_by = %s where id = %s",
                (guardian.learner_id, row["id"]),
            )
            # Learning data is required, so linking records it as agreed. Every other switch starts off.
            if not self._consents(connection, str(row["student_id"]))["learning"]:
                self._record(connection, str(row["student_id"]), guardian.learner_id, {"learning": True}, request_id)
        return self.children(guardian.learner_id)

    def _consents(self, connection, student_id: str) -> dict[str, bool]:
        rows = connection.execute(
            """select distinct on (consent_key) consent_key, granted from guardian_consent_events
               where student_id = %s order by consent_key, id desc""",
            (student_id,),
        ).fetchall()
        current = {key: False for key in CONSENT_KEYS}
        current.update({row["consent_key"]: row["granted"] for row in rows})
        return current

    def _record(self, connection, student_id: str, guardian_id: str, changes: dict, request_id: str) -> None:
        for key, granted in changes.items():
            connection.execute(
                """insert into guardian_consent_events (student_id, guardian_id, consent_key, granted, notice_version,
                       request_id) values (%s, %s, %s, %s, %s, %s)""",
                (student_id, guardian_id, key, granted, PARENT_NOTICE_VERSION, request_id),
            )

    def _require_link(self, connection, guardian_id: str, student_id: UUID) -> None:
        if not connection.execute(
            "select 1 from guardian_links where guardian_id = %s and student_id = %s and unlinked_at is null",
            (guardian_id, student_id),
        ).fetchone():
            raise ParentError("child_not_linked", "This child is not linked to your account.", 404)

    def children(self, guardian_id: str) -> dict:
        with self._connect() as connection:
            links = connection.execute(
                """select l.student_id, l.linked_at, p.display_name from guardian_links l
                   left join profiles p on p.id = l.student_id
                   where l.guardian_id = %s and l.unlinked_at is null order by l.linked_at""",
                (guardian_id,),
            ).fetchall()
            result = []
            for link in links:
                student = str(link["student_id"])
                progress = connection.execute(
                    """select count(*) as started,
                              count(*) filter (where state::text in ('proficient', 'mastered')) as learned,
                              max(updated_at) as last_active
                       from learner_lesson_progress where student_id = %s""",
                    (student,),
                ).fetchone()
                readiness = connection.execute(
                    "select percentage from diagnostic_results where student_id = %s order by created_at desc limit 1",
                    (student,),
                ).fetchone()
                open_request = connection.execute(
                    "select 1 from guardian_deletion_requests where student_id = %s and status = 'open'", (student,)
                ).fetchone()
                result.append({
                    "student_id": link["student_id"],
                    "display_name": link["display_name"],
                    "linked_at": link["linked_at"],
                    "consents": self._consents(connection, student),
                    "progress": {
                        "lessons_started": progress["started"],
                        "lessons_learned": progress["learned"],
                        "last_active_on": progress["last_active"],
                        "latest_readiness_percent": float(readiness["percentage"]) if readiness else None,
                    },
                    "deletion_requested": open_request is not None,
                    "access": self._access(connection, student),
                })
        return {"children": result}

    def set_consents(self, guardian_id: str, student_id: UUID, body: ConsentChange, request_id: str) -> dict:
        refused = [key for key, on in body.consents.items() if key in REQUIRED_CONSENTS and not on]
        if refused:
            raise ParentError(
                "consent_required",
                "Learning data is needed for the app to work. To stop it, request deletion of the account.",
                409,
            )
        with self._connect() as connection:
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"consent:{student_id}",))
            self._require_link(connection, guardian_id, student_id)
            current = self._consents(connection, str(student_id))
            changed = {key: on for key, on in body.consents.items() if current[key] != on}
            self._record(connection, str(student_id), guardian_id, changed, request_id)
        return self.children(guardian_id)

    def export(self, guardian_id: str, student_id: UUID) -> dict:
        with self._connect() as connection:
            self._require_link(connection, guardian_id, student_id)
            tables = [
                row["table_name"] for row in connection.execute(
                    """select table_name from information_schema.columns
                       where table_schema = 'public' and column_name = 'student_id' order by table_name"""
                ).fetchall()
                if not any(part in row["table_name"] for part in EXPORT_SKIPPED)
            ]
            data = {
                table: connection.execute(
                    sql.SQL("select * from {} where student_id = %s").format(sql.Identifier(table)), (student_id,)
                ).fetchall()
                for table in tables
            }
            profile = connection.execute(
                "select email, display_name, target_track, created_at from profiles where id = %s", (student_id,)
            ).fetchone()
        return {
            "exported_at": datetime.now(UTC).isoformat(),
            "profile": profile,
            "records": {table: rows for table, rows in data.items() if rows},
        }

    def request_deletion(self, guardian_id: str, student_id: UUID, body: DeletionRequestBody) -> dict:
        with self._connect() as connection:
            self._require_link(connection, guardian_id, student_id)
            connection.execute(
                """insert into guardian_deletion_requests (student_id, guardian_id, note) values (%s, %s, %s)
                   on conflict (student_id) where status = 'open' do nothing""",
                (student_id, guardian_id, body.note),
            )
        return self.children(guardian_id)

    def deletion_requests(self) -> dict:
        with self._connect() as connection:
            rows = connection.execute(
                """select r.id as request_id, r.student_id, s.email as student_email, s.display_name as student_name,
                          g.email as guardian_email, r.note, r.status, r.created_at
                   from guardian_deletion_requests r
                   left join profiles s on s.id = r.student_id
                   left join profiles g on g.id = r.guardian_id
                   order by (r.status = 'open') desc, r.created_at desc limit 200"""
            ).fetchall()
        return {"requests": rows}

    def close_request(self, request_id: UUID, status: str) -> None:
        with self._connect() as connection:
            if connection.execute(
                "update guardian_deletion_requests set status = %s, closed_at = now() where id = %s and status = 'open' "
                "returning id",
                (status, request_id),
            ).fetchone() is None:
                raise ParentError("deletion_request_not_found", "No open request with that id.", 404)


router = APIRouter(prefix="/api/v1", tags=["parents"])


def _repository(request: Request) -> ParentRepository:
    url = request.app.state.settings.database_url
    if not url:
        raise HTTPException(503, detail={"code": "parents_unavailable", "message": "Parent accounts are unavailable."})
    return ParentRepository(url, request.app.state.settings.learner_timezone)


def _safe(call):
    try:
        return call()
    except ParentError as exc:
        raise HTTPException(exc.status, detail={"code": exc.code, "message": str(exc)}) from exc


@router.get("/me/parent-link", operation_id="getParentLinkStatus", response_model=ParentLinkStatus,
            summary="When this student's unused parent code ends, and which parents are linked")
def parent_link_status(request: Request, learner: LearnerDependency) -> ParentLinkStatus:
    return _safe(lambda: _repository(request).link_status(learner.learner_id))


@router.post("/me/parent-link-code", operation_id="createParentLinkCode", response_model=LinkCodeResponse,
             summary="A one-time code, valid for 24 hours, that a parent enters to link to this student")
def create_parent_link_code(request: Request, learner: LearnerDependency) -> LinkCodeResponse:
    return _safe(lambda: _repository(request).create_code(learner.learner_id))


@router.post("/parent/links", operation_id="linkParentToChild", response_model=ChildrenResponse,
             summary="Link the signed-in parent to a child with the child's code")
def link_parent(body: LinkRequest, request: Request, learner: LearnerDependency) -> ChildrenResponse:
    return _safe(lambda: _repository(request).link(learner, body, current_request_id(request)))


@router.get("/parent/children", operation_id="listParentChildren", response_model=ChildrenResponse,
            summary="The signed-in parent's linked children, with progress and consent")
def list_children(request: Request, learner: LearnerDependency) -> ChildrenResponse:
    repository = _repository(request)
    return _safe(lambda: {**repository.children(learner.learner_id), **repository.account(learner)})


@router.put("/parent/children/{student_id}/consents", operation_id="setChildConsents", response_model=ChildrenResponse,
            summary="Turn consent switches on or off; every change is kept")
def set_consents(student_id: UUID, body: ConsentChange, request: Request, learner: LearnerDependency) -> ChildrenResponse:
    return _safe(lambda: _repository(request).set_consents(learner.learner_id, student_id, body,
                                                           current_request_id(request)))


@router.get("/parent/children/{student_id}/export", operation_id="exportChildData",
            summary="Download everything kept about the child, as JSON")
def export_child(student_id: UUID, request: Request, learner: LearnerDependency) -> Response:
    data = _safe(lambda: _repository(request).export(learner.learner_id, student_id))
    return Response(
        json.dumps(data, default=str, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="nextscholar-{student_id}.json"',
                 "Cache-Control": "private, no-store"},
    )


@router.post("/parent/children/{student_id}/deletion-request", operation_id="requestChildDeletion",
             response_model=ChildrenResponse, summary="Ask the team to delete the child's account")
def request_deletion(student_id: UUID, body: DeletionRequestBody, request: Request,
                     learner: LearnerDependency) -> ChildrenResponse:
    return _safe(lambda: _repository(request).request_deletion(learner.learner_id, student_id, body))


@router.get("/admin/deletion-requests", operation_id="listDeletionRequests", response_model=DeletionRequestList,
            summary="Deletion requests from parents, open ones first")
def list_deletion_requests(request: Request, administrator: AdminLearnerDependency) -> DeletionRequestList:
    del administrator
    return _repository(request).deletion_requests()


@router.post("/admin/deletion-requests/{request_id}", operation_id="closeDeletionRequest", status_code=204,
             summary="Mark a request done after deleting the account, or declined")
def close_deletion_request(request_id: UUID, body: DeletionRequestClose, request: Request,
                           administrator: AdminLearnerDependency,
                           _rate_limit: AdminWriteRateLimitDependency) -> Response:
    del administrator
    _safe(lambda: _repository(request).close_request(request_id, body.status))
    return Response(status_code=204)


