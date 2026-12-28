"""Server-only beta operations and invitation administration."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime, timedelta
from time import perf_counter
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .admin_contracts import PRIVACY_NOTICE_VERSION, CreateInvitationRequest, InvitationStatus
from .db import connect
from .identity import AuthenticatedLearner
from .identity_repository import invitation_digest


class BetaOperationsError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


# Longest address mail servers accept (RFC 5321): 64 before the @, 254 in all.
MAX_EMAIL_LENGTH = 254
MAX_EMAIL_LOCAL_PART = 64
# A student invitation is for a child; an adult joins with an adult invitation.
STUDENT_AGE_LIMIT_YEARS = 18


def check_staff_invitation(body: CreateInvitationRequest) -> None:
    """Checks on invitations staff type in. Payment approvals reuse the model without them."""
    if len(body.email) > MAX_EMAIL_LENGTH or len(body.email.rsplit("@", 1)[0]) > MAX_EMAIL_LOCAL_PART:
        raise BetaOperationsError(
            "invitation_email_too_long",
            "That email address is too long to be real. Check it and try again.",
            422,
        )
    agreement = body.parent_agreement
    if agreement is not None:
        today = datetime.now(UTC).date()
        born_year, born_month = int(agreement.birth_month[:4]), int(agreement.birth_month[5:])
        months = (today.year - born_year) * 12 + today.month - born_month
        # The day is not stored, so only a birthday month already passed counts as 18.
        if months > STUDENT_AGE_LIMIT_YEARS * 12:
            raise BetaOperationsError(
                "invitation_student_too_old",
                "This birth month makes the student 18 or older. Check it, or choose an adult invitation.",
                422,
            )


def audit_event_type_exists(connection, event_type: str) -> bool:
    """New audit event types arrive by migration; older databases may not have them yet."""
    row = connection.execute(
        """
        select 1 from pg_enum labels join pg_type types on types.oid = labels.enumtypid
        where types.typname = 'beta_audit_event_type' and labels.enumlabel = %s
        """,
        (event_type,),
    ).fetchone()
    return row is not None


class PostgresBetaOperationsRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    @staticmethod
    def _status_sql(alias: str = "invitations") -> str:
        return f"""
            case
                when {alias}.revoked_at is not null then 'revoked'
                when {alias}.use_count >= {alias}.max_uses then 'exhausted'
                when {alias}.expires_at <= now() then 'expired'
                else 'active'
            end
        """

    @staticmethod
    def _courses_sql(alias: str = "invitations") -> str:
        return f"""
            (
                select jsonb_agg(
                    jsonb_build_object(
                        'course_key', courses.course_key,
                        'course_revision', versions.revision
                    )
                    order by courses.course_key
                )
                from course_versions versions
                join courses on courses.id = versions.course_id
                where versions.id = {alias}.course_version_id
                   or versions.id in (
                       select course_version_id from beta_invitation_additional_courses
                       where invitation_id = {alias}.id
                   )
            )
        """

    @staticmethod
    def _serialize(row: dict) -> dict:
        return {
            "invitation_id": row["invitation_id"],
            "email": row["email"],
            "course_key": row["course_key"],
            "course_revision": row["course_revision"],
            "target_track": row["target_track"],
            "participant": row["participant"],
            "parent_agreed_on": row["parent_agreed_on"],
            "parent_notice_version": row["parent_notice_version"],
            "courses": row["courses"],
            "status": row["status"],
            "max_uses": row["max_uses"],
            "use_count": row["use_count"],
            "expires_at": row["expires_at"],
            "revoked_at": row["revoked_at"],
            "created_by": row["created_by"],
            "created_at": row["created_at"],
        }

    def role_for(self, learner_id: str) -> str | None:
        with self._connect() as connection:
            row = connection.execute(
                "select role::text as role from profiles where id = %s",
                (learner_id,),
            ).fetchone()
        return str(row["role"]) if row else None

    def create_invitation(
        self,
        administrator: AuthenticatedLearner,
        body: CreateInvitationRequest,
        request_id: str,
    ) -> dict:
        check_staff_invitation(body)
        with self._connect() as connection:
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                (f"invitation-email:{body.email}",),
            )
            if connection.execute(
                f"""
                select 1 from beta_invitations
                where lower(btrim(email)) = %s and ({self._status_sql('beta_invitations')}) = 'active'
                limit 1
                """,
                (body.email,),
            ).fetchone():
                raise BetaOperationsError(
                    "invitation_already_active",
                    "This email already has an active invitation. Revoke it first to make a new one.",
                    409,
                )
            enrolled = connection.execute(
                """
                select count(distinct courses.course_key) as courses
                from profiles
                join course_enrolments enrolments on enrolments.student_id = profiles.id
                join courses on courses.id = enrolments.course_id
                where lower(btrim(profiles.email)) = %s and courses.course_key = any(%s)
                """,
                (body.email, list(body.course_keys)),
            ).fetchone()["courses"]
            if enrolled == len(body.course_keys):
                raise BetaOperationsError(
                    "invitation_already_joined",
                    "This email already has an account with these courses, so it needs no invitation.",
                    409,
                )
            return self.insert_invitation(connection, administrator, body, request_id)

    def insert_invitation(
        self,
        connection,
        administrator: AuthenticatedLearner,
        body: CreateInvitationRequest,
        request_id: str,
        *,
        raw_code: str | None = None,
    ) -> dict:
        """Create an invitation inside the caller's transaction. Approved payments use this too."""
        agreement = body.parent_agreement
        raw_code = raw_code or secrets.token_urlsafe(32)
        expires_at = datetime.now(UTC) + timedelta(days=body.expires_days)
        versions = connection.execute(
            """
            select versions.id, versions.revision, courses.course_key
            from course_versions versions
            join courses on courses.id = versions.course_id
            where courses.course_key = any(%s) and versions.is_current
            order by courses.course_key
            """,
            (list(body.course_keys),),
        ).fetchall()
        if len(versions) != len(body.course_keys):
            raise BetaOperationsError(
                "course_not_found",
                "The requested current course revision was not found.",
                404,
            )
        version = versions[0]
        row = connection.execute(
            f"""
            insert into beta_invitations (
                token_sha256, email, course_version_id, target_track, max_uses,
                expires_at, created_by, participant, birth_month, parent_agreed_on,
                parent_notice_version, free_beta
            ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            returning id as invitation_id, email, target_track, participant,
                      parent_agreed_on, parent_notice_version, max_uses, use_count,
                      expires_at, revoked_at, created_by, created_at,
                      {self._status_sql('beta_invitations')} as status
            """,
            (
                invitation_digest(raw_code),
                body.email,
                version["id"],
                body.target_track,
                body.max_uses,
                expires_at,
                administrator.learner_id,
                body.participant,
                f"{agreement.birth_month}-01" if agreement else None,
                agreement.agreed_on if agreement else None,
                PRIVACY_NOTICE_VERSION if agreement else None,
                body.free_beta,
            ),
        ).fetchone()
        assert row is not None
        for additional in versions[1:]:
            connection.execute(
                """
                insert into beta_invitation_additional_courses (
                    invitation_id, course_version_id
                ) values (%s, %s)
                """,
                (row["invitation_id"], additional["id"]),
            )
        connection.execute(
            """
            insert into beta_audit_events (
                event_type, actor_user_id, invitation_id, request_id, metadata
            ) values ('invitation_created', %s, %s, %s, %s::jsonb)
            """,
            (
                administrator.learner_id,
                row["invitation_id"],
                request_id,
                Jsonb(
                    {
                        "course_key": version["course_key"],
                        "course_revision": version["revision"],
                        "course_keys": [item["course_key"] for item in versions],
                        "target_track": body.target_track,
                        "participant": body.participant,
                        "max_uses": body.max_uses,
                        "expires_days": body.expires_days,
                    }
                ),
            ),
        )
        invitation = {
            **dict(row),
            "course_key": version["course_key"],
            "course_revision": version["revision"],
            "courses": [
                {"course_key": item["course_key"], "course_revision": item["revision"]}
                for item in versions
            ],
        }
        return {**self._serialize(invitation), "invitation_code": raw_code}

    def list_invitations(
        self,
        *,
        status: InvitationStatus | None,
        limit: int,
        offset: int,
    ) -> dict:
        status_expression = self._status_sql()
        where = f"where ({status_expression}) = %s" if status else ""
        parameters: tuple = (status, limit, offset) if status else (limit, offset)
        count_parameters: tuple = (status,) if status else ()
        with self._connect() as connection:
            rows = connection.execute(
                f"""
                select invitations.id as invitation_id, invitations.email,
                       courses.course_key, versions.revision as course_revision,
                       {status_expression} as status,
                       invitations.target_track, invitations.participant,
                       invitations.parent_agreed_on, invitations.parent_notice_version,
                       {self._courses_sql()} as courses,
                       invitations.max_uses, invitations.use_count,
                       invitations.expires_at, invitations.revoked_at,
                       invitations.created_by, invitations.created_at
                from beta_invitations invitations
                join course_versions versions on versions.id = invitations.course_version_id
                join courses on courses.id = versions.course_id
                {where}
                order by invitations.created_at desc, invitations.id desc
                limit %s offset %s
                """,
                parameters,
            ).fetchall()
            total = connection.execute(
                f"select count(*) as total from beta_invitations invitations {where}",
                count_parameters,
            ).fetchone()["total"]
        return {
            "invitations": [self._serialize(dict(row)) for row in rows],
            "total": total,
        }

    def revoke_invitation(
        self,
        administrator: AuthenticatedLearner,
        invitation_id: UUID,
        request_id: str,
    ) -> dict:
        with self._connect() as connection:
            row = connection.execute(
                f"""
                update beta_invitations
                set revoked_at = now()
                where id = %s and revoked_at is null
                returning id as invitation_id, email, course_version_id, target_track, participant,
                          parent_agreed_on, parent_notice_version,
                          {self._courses_sql('beta_invitations')} as courses,
                          max_uses, use_count, expires_at, revoked_at,
                          created_by, created_at,
                          {self._status_sql('beta_invitations')} as status
                """,
                (invitation_id,),
            ).fetchone()
            revoked_now = row is not None
            if row is None:
                row = connection.execute(
                    f"""
                    select id as invitation_id, email, course_version_id, target_track, participant,
                          parent_agreed_on, parent_notice_version,
                           {self._courses_sql('beta_invitations')} as courses,
                           max_uses, use_count, expires_at, revoked_at,
                           created_by, created_at,
                           {self._status_sql('beta_invitations')} as status
                    from beta_invitations
                    where id = %s
                    """,
                    (invitation_id,),
                ).fetchone()
            if row is None:
                raise BetaOperationsError(
                    "invitation_not_found", "The invitation was not found.", 404
                )
            version = connection.execute(
                """
                select courses.course_key, versions.revision as course_revision
                from course_versions versions
                join courses on courses.id = versions.course_id
                where versions.id = %s
                """,
                (row["course_version_id"],),
            ).fetchone()
            assert version is not None
            if revoked_now:
                connection.execute(
                    """
                    insert into beta_audit_events (
                        event_type, actor_user_id, invitation_id, request_id
                    ) values ('invitation_revoked', %s, %s, %s)
                    """,
                    (administrator.learner_id, invitation_id, request_id),
                )
            invitation = {**dict(row), **dict(version)}
        return self._serialize(invitation)

    def summary(self) -> dict:
        status_expression = self._status_sql()
        with self._connect() as connection:
            row = connection.execute(
                f"""
                select
                    (select count(*) from profiles where role = 'student') as total_students,
                    (select count(distinct student_id) from course_enrolments
                     where status = 'active') as active_students,
                    count(*) filter (where ({status_expression}) = 'active') as invitations_active,
                    count(*) filter (where ({status_expression}) = 'expired') as invitations_expired,
                    count(*) filter (where ({status_expression}) = 'exhausted') as invitations_exhausted,
                    count(*) filter (where ({status_expression}) = 'revoked') as invitations_revoked,
                    (select count(*) from course_enrolments
                     where enrolled_at >= now() - interval '7 days') as enrolments_last_7_days
                from beta_invitations invitations
                """
            ).fetchone()
        assert row is not None
        return dict(row)

    def service_status(self) -> dict:
        started_at = perf_counter()
        with self._connect() as connection:
            row = connection.execute(
                """
                select
                    clock_timestamp() as server_time,
                    (select count(*) from profiles) as registered_users,
                    (select count(*) from profiles where role = 'student') as students,
                    (select count(*) from course_enrolments
                     where status = 'active') as active_enrolments,
                    (select count(*) from course_versions
                     where is_current) as current_course_versions,
                    (select count(*) from math_question_versions
                     where is_current) as current_questions
                """
            ).fetchone()
        assert row is not None
        return {
            "state": "ready",
            "latency_ms": round((perf_counter() - started_at) * 1000, 2),
            "server_time": row["server_time"],
            "resources": {
                "registered_users": row["registered_users"],
                "students": row["students"],
                "active_enrolments": row["active_enrolments"],
                "current_course_versions": row["current_course_versions"],
                "current_questions": row["current_questions"],
            },
        }

    def audit_events(self, *, limit: int, include_payments: bool = False) -> dict:
        # Payment decisions keep their own append-only table; show them in the same
        # history, but only to academic admins (payments are academic-admin only).
        payment_rows = """
                    union all
                    select md5('payment-admin-event:' || events.id::text)::uuid,
                           'payment_' || events.action,
                           events.actor_id, null::uuid, payments.student_id,
                           coalesce(events.request_id, 'not recorded'),
                           jsonb_strip_nulls(jsonb_build_object(
                               'payment_reference', payments.reference,
                               'plan_id', events.plan_id
                           )) || events.details,
                           events.created_at
                    from payment_admin_events events
                    left join payment_requests payments on payments.id = events.payment_request_id
        """ if include_payments else ""
        with self._connect() as connection:
            rows = connection.execute(
                """
                select * from (
                    select id as event_id, event_type::text as event_type,
                           actor_user_id, invitation_id, target_user_id,
                           request_id, metadata, created_at
                    from beta_audit_events
                """
                + payment_rows
                + """
                ) events
                order by created_at desc, event_id desc
                limit %s
                """,
                (limit,),
            ).fetchall()
        return {"events": [dict(row) for row in rows]}
