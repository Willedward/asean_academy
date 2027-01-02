"""Server-side invitation onboarding backed by PostgreSQL."""

from __future__ import annotations

import hashlib
from typing import Protocol

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .db import connect, transaction_setup
from .identity import AuthenticatedLearner
from .learner_clock import DEFAULT_LEARNER_TIMEZONE, clock_from_connection
from .learner_preferences_repository import read_preferences


class IdentityError(ValueError):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code = code
        self.status = status


class IdentityRepository(Protocol):
    def accept_invitation(
        self,
        learner: AuthenticatedLearner,
        invitation_code: str,
        display_name: str,
        request_id: str,
        default_timezone: str = DEFAULT_LEARNER_TIMEZONE,
    ) -> dict: ...

    def current_learner(self, learner: AuthenticatedLearner) -> dict: ...

    def current_learner_profile(
        self, learner: AuthenticatedLearner, default_timezone: str = DEFAULT_LEARNER_TIMEZONE
    ) -> dict: ...


def invitation_digest(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


class PostgresIdentityRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        )

    @staticmethod
    def _set_identity(connection, learner_id: str) -> None:
        if transaction_setup(connection, "claim.sub", learner_id):
            connection.execute(
                "select set_config('request.jwt.claim.sub', %s, true)",
                (learner_id,),
            )

    @staticmethod
    def _response(
        connection, learner: AuthenticatedLearner, *, default_timezone: str | None = None
    ) -> dict:
        """Profile and enrolments. With a timezone, also the preferences and the clock.

        The enrolment check on every learner request calls this without a timezone, so
        it stays at two queries.
        """

        learner_id = learner.learner_id
        profile = connection.execute(
            """
            select profiles.id, profiles.email, profiles.display_name,
                   profiles.role::text as role, profiles.target_track
            from profiles
            where profiles.id = %s
            """,
            (learner_id,),
        ).fetchone()
        if profile is None:
            raise IdentityError(
                "onboarding_required",
                "Accept a valid beta invitation before using the course.",
                403,
            )
        enrolments = connection.execute(
            """
            select courses.course_key, versions.revision as course_revision,
                   enrolments.status::text as status, enrolments.enrolled_at
            from course_enrolments enrolments
            join courses on courses.id = enrolments.course_id
            join course_versions versions on versions.id = enrolments.course_version_id
            where enrolments.student_id = %s
            order by enrolments.enrolled_at, courses.course_key
            """,
            (learner_id,),
        ).fetchall()
        response = {
            "profile": {
                "learner_id": str(profile["id"]),
                "email": profile["email"],
                "display_name": profile["display_name"],
                "role": profile["role"],
                "target_track": profile["target_track"],
            },
            "enrolments": [dict(row) for row in enrolments],
        }
        if default_timezone is not None:
            response["preferences"] = read_preferences(connection, learner_id)
            response["clock"] = clock_from_connection(connection, learner_id, default_timezone)
        return response

    def accept_invitation(
        self,
        learner: AuthenticatedLearner,
        invitation_code: str,
        display_name: str,
        request_id: str,
        default_timezone: str = DEFAULT_LEARNER_TIMEZONE,
    ) -> dict:
        if not learner.email:
            raise IdentityError(
                "verified_email_required",
                "A verified email address is required to accept an invitation.",
                409,
            )
        digest = invitation_digest(invitation_code)
        with self._connect() as connection:
            self._set_identity(connection, learner.learner_id)
            invitation = connection.execute(
                "select * from beta_invitations where token_sha256 = %s for update",
                (digest,),
            ).fetchone()
            if invitation is None:
                raise IdentityError(
                    "invitation_invalid", "The beta invitation is invalid or expired.", 404
                )
            if invitation["email"].casefold() != learner.email.casefold():
                raise IdentityError(
                    "invitation_email_mismatch",
                    "Sign in with the email address that received this invitation.",
                    403,
                )
            courses = connection.execute(
                """
                select versions.id as course_version_id, versions.course_id, courses.course_key
                from course_versions versions
                join courses on courses.id = versions.course_id
                where versions.id = %s
                   or versions.id in (
                       select course_version_id from beta_invitation_additional_courses
                       where invitation_id = %s
                   )
                order by courses.course_key
                """,
                (invitation["course_version_id"], invitation["id"]),
            ).fetchall()
            existing = {
                row["course_id"]: row
                for row in connection.execute(
                    """
                    select course_id, course_version_id from course_enrolments
                    where student_id = %s and course_id = any(%s)
                    for update
                    """,
                    (learner.learner_id, [course["course_id"] for course in courses]),
                ).fetchall()
            }
            for course in courses:
                enrolment = existing.get(course["course_id"])
                if (
                    enrolment is not None
                    and enrolment["course_version_id"] != course["course_version_id"]
                ):
                    raise IdentityError(
                        "curriculum_migration_required",
                        "This learner is already pinned to another course revision.",
                        409,
                    )
            new_courses = [course for course in courses if course["course_id"] not in existing]
            if not new_courses:
                connection.execute(
                    """
                    update profiles
                    set email = %s, display_name = %s, updated_at = now()
                    where id = %s
                    """,
                    (learner.email.strip().casefold(), display_name.strip(), learner.learner_id),
                )
                response = self._response(
                    connection, learner, default_timezone=default_timezone
                )
                return {"accepted": True, **response}
            if (
                invitation["revoked_at"] is not None
                or invitation["expires_at"]
                <= connection.execute("select now() as current_time").fetchone()["current_time"]
                or invitation["use_count"] >= invitation["max_uses"]
            ):
                raise IdentityError(
                    "invitation_invalid", "The beta invitation is invalid or expired.", 404
                )
            if invitation["participant"] == "student" and invitation["parent_agreed_on"] is None:
                raise IdentityError(
                    "parent_agreement_required",
                    "A parent or guardian must agree first. Ask the NextScholar team for a new invitation.",
                    403,
                )
            connection.execute(
                """
                insert into profiles (id, email, role, display_name, target_track)
                values (%s, %s, 'student', %s, %s)
                on conflict (id) do update set
                    email = excluded.email,
                    display_name = excluded.display_name,
                    target_track = coalesce(%s, profiles.target_track, excluded.target_track),
                    updated_at = now()
                """,
                (
                    learner.learner_id,
                    learner.email.strip().casefold(),
                    display_name.strip(),
                    invitation["target_track"] or new_courses[0]["course_key"],
                    invitation["target_track"],
                ),
            )
            for course in new_courses:
                connection.execute(
                    """
                    insert into course_enrolments (
                        student_id, course_id, course_version_id, accepted_invitation_id
                    ) values (%s, %s, %s, %s)
                    """,
                    (
                        learner.learner_id,
                        course["course_id"],
                        course["course_version_id"],
                        invitation["id"],
                    ),
                )
            connection.execute(
                "update beta_invitations set use_count = use_count + 1 where id = %s",
                (invitation["id"],),
            )
            connection.execute(
                """
                insert into beta_audit_events (
                    event_type, actor_user_id, invitation_id,
                    target_user_id, request_id, metadata
                ) values ('invitation_accepted', %s, %s, %s, %s, %s::jsonb)
                """,
                (
                    learner.learner_id,
                    invitation["id"],
                    learner.learner_id,
                    request_id,
                    Jsonb(
                        {
                            "course_key": new_courses[0]["course_key"],
                            "course_keys": [course["course_key"] for course in new_courses],
                            "target_track": invitation["target_track"],
                        }
                    ),
                ),
            )
            response = self._response(connection, learner, default_timezone=default_timezone)
            return {"accepted": True, **response}

    def current_learner(self, learner: AuthenticatedLearner) -> dict:
        return self._current(learner, None)

    def current_learner_profile(
        self, learner: AuthenticatedLearner, default_timezone: str = DEFAULT_LEARNER_TIMEZONE
    ) -> dict:
        """The /me response: profile, enrolments, preferences and the server clock."""

        return self._current(learner, default_timezone)

    def _current(self, learner: AuthenticatedLearner, default_timezone: str | None) -> dict:
        with self._connect() as connection:
            self._set_identity(connection, learner.learner_id)
            if learner.email:
                connection.execute(
                    """
                    update profiles set email = %s, updated_at = now()
                    where id = %s and email is distinct from %s
                    """,
                    (
                        learner.email.strip().casefold(),
                        learner.learner_id,
                        learner.email.strip().casefold(),
                    ),
                )
            return self._response(connection, learner, default_timezone=default_timezone)
