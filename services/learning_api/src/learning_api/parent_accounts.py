"""Parent accounts: link to a child with a one-time code, see progress, set consent, download data.

Parents never delete data. They request deletion, and staff run the existing deletion workflow.
"""

from __future__ import annotations

import hashlib
import json
import logging
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from fastapi.responses import Response
from psycopg import sql
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from pydantic import Field, field_validator

from .admin_repository import audit_event_type_exists
from .contracts import ApiModel
from .conventions import current_request_id
from .db import connect
from .dependencies import (
    AcademicAdminLearnerDependency,
    AdminWriteRateLimitDependency,
    LearnerDependency,
    LearnerProgressWriteRateLimitDependency,
    ParentLinkRateLimitDependency,
)
from .email_sender import EmailError, OutgoingEmail, email_sender_for
from .guardian_consent import parent_turned_off  # noqa: F401 - shared with the tutor check
from .paid_access import AccessSource, access_for
from .payment_emails import SUPPORT_EMAIL

LOGGER = logging.getLogger("learning_api.parent_accounts")

ConsentKey = Literal["learning", "aiTutor", "recordings", "monthlyReport", "marketing"]
CONSENT_KEYS: tuple[str, ...] = ("learning", "aiTutor", "recordings", "monthlyReport", "marketing")
REQUIRED_CONSENTS = frozenset({"learning"})
# The notice parents agree to. Change it whenever the parent privacy notice changes.
PARENT_NOTICE_VERSION = "draft-2026-12-05"
CODE_LIFETIME = timedelta(hours=24)
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # No 0/O or 1/I, so codes read aloud cleanly.
# What a parent's download holds: an allow-list of tables and columns, never `select *`.
# Each entry is (columns, extra condition). In the condition %(g)s is the requesting parent.
# Running mocks and tests keep their questions and answers out until they are submitted.
_SUBMITTED_ONLY = "case when status = 'submitted' then {0} end as {0}"
EXPORT_TABLES: dict[str, tuple[tuple[str, ...], str]] = {
    # Progress.
    "course_enrolments": (("course_id", "status", "enrolled_at", "completed_at"), ""),
    "learner_lesson_progress": (("lesson_id", "state", "question_count", "resolved_count", "correct_count",
                                 "gave_up_count", "eventual_correct_percentage", "checkpoint_passed",
                                 "started_at", "updated_at", "completed_at"), ""),
    "learner_lesson_section_progress": (("lesson_section_id", "completed_at"), ""),
    "question_progress": (("question_id", "state", "attempts_total", "incorrect_total", "correct_total",
                           "last_attempted_at", "due_at"), ""),
    "mastery_events": (("lesson_id", "event_type", "created_at"), ""),
    "english_lesson_progress": (("lesson_key", "state", "question_count", "resolved_count", "correct_count",
                                 "incorrect_count", "started_at", "updated_at", "completed_at"), ""),
    "english_word_progress": (("list_key", "word_id", "step", "learned_on", "due_on", "last_answered_on",
                               "last_correct", "reviews_correct", "reviews_wrong"), ""),
    "english_retry_queue": (("lesson_key", "question_id", "state", "queued_at", "due_at", "resolved_at"), ""),
    "english_error_classifications": (("attempt_id", "category", "recorded_at"), ""),
    "learner_preferences": (("hornbill_name", "look", "test_month", "study_days", "study_mix", "updated_at"), ""),
    "engagement_memberships": (("league_key", "public_alias", "opted_in", "ranking_since"), ""),
    "engagement_xp_events": (("kind", "subject", "action", "points", "credited_at"), ""),
    # Work the child has already submitted, and its results.
    "practice_sessions": (("id", "status", "requested_question_count", "created_at", "completed_at"), ""),
    "attempts": (("session_question_id", "question_version_id", "attempt_number", "answers", "result",
                  "is_correct", "marks_awarded", "submitted_at"), ""),
    "diagnostic_sessions": (("id", "purpose", "state", "started_at", "submitted_at"), ""),
    "diagnostic_results": (("session_id", "purpose", "score", "max_score", "percentage", "band", "topic_scores",
                            "study_recommendations", "created_at"), ""),
    "english_practice_sessions": (("id", "lesson_key", "mode", "status", "created_at", "completed_at"), ""),
    "english_objective_attempts": (("session_question_id", "attempt_number", "answers", "result", "is_correct",
                                    "submitted_at"), ""),
    "english_checkpoint_sessions": (("id", "module_code", "status", "score", "passed", "created_at",
                                     "completed_at"), ""),
    "english_checkpoint_attempts": (("checkpoint_session_question_id", "answers", "correct_parts", "total_parts",
                                     "submitted_at"), ""),
    "english_diagnostic_sessions": (("id", "purpose", "title", "status", "score", "composition_response",
                                     "started_at", "completed_at"), ""),
    "english_diagnostic_attempts": (("diagnostic_session_question_id", "answers", "correct_parts", "total_parts",
                                     "submitted_at"), ""),
    "english_essay_drafts": (("id", "prompt_version_id", "body", "word_count", "created_at", "updated_at"), ""),
    "english_essay_submissions": (("id", "prompt_version_id", "body", "word_count", "paragraph_count",
                                   "submitted_at"), ""),
    "english_essay_marking_feedback": (("submission_id", "criterion_feedback", "overall_summary", "strengths",
                                        "priorities", "created_at"), ""),
    "english_essay_provider_feedback": (("submission_id", "criterion_feedback", "overall_summary", "strengths",
                                         "priorities", "revision_task", "transfer_goal", "created_at"), ""),
    "english_essay_self_reviews": (("submission_id", "criterion_reflections", "overall_reflection",
                                    "completed_at"), ""),
    "english_essay_feedback_usefulness_responses": (("submission_id", "rating", "note", "created_at"), ""),
    "english_essay_processing_consent_events": (("action", "consent_policy_version", "expires_at", "created_at"), ""),
    "gat_practice_sessions": (("type_name", "status", "started_at", "completed_at"), ""),
    "gat_sessions": (("id", "purpose", "status", "started_at", "deadline_at", "submitted_at",
                      _SUBMITTED_ONLY.format("result")), ""),
    "gat_test_sessions": (("set_key", "attempt_number", "status", "started_at", "deadline_at", "submitted_at",
                           _SUBMITTED_ONLY.format("result")), ""),
    # The snapshot holds the mock's questions and answer key, so it never leaves.
    "maths_mock_sessions": (("id", "paper_key", "status", "started_at", "deadline_at", "submitted_at",
                             _SUBMITTED_ONLY.format("answers"), _SUBMITTED_ONLY.format("result")), ""),
    "question_reports": (("question_version_id", "category", "comment", "status", "created_at"), ""),
    "tutor_sessions": (("id", "status", "created_at", "closed_at"), ""),
    "tutor_messages": (("tutor_session_id", "role", "content", "created_at"), ""),
    # Consent and the requesting parent's own link and requests; other guardians stay out.
    "guardian_consent_events": (("consent_key", "granted", "notice_version", "created_at",
                                 "guardian_id = %(g)s as changed_by_you"), ""),
    "guardian_links": (("linked_at", "unlinked_at"), "guardian_id = %(g)s"),
    "guardian_deletion_requests": (("note", "status", "created_at", "closed_at"), "guardian_id = %(g)s"),
    # Plan and payment status. Payer contact details only when the requester is that payer.
    "payment_access_grants": (("tier", "starts_at", "ends_at", "revoked_at", "created_at"), ""),
    # The child's own choices: starred bank questions and the study reminder setting.
    "learner_saved_questions": (("question_key", "saved_at"), ""),
    "study_reminders": (("enabled", "remind_at", "last_sent_on", "updated_at"), ""),
    # Mentoring: the family's own bookings, sent reports, homework and feedback.
    "mentoring_packs": (("kind", "sessions_total", "starts_on", "ends_on", "created_at", "revoked_at"), ""),
    "mentoring_sessions": (("starts_at", "minutes", "kind", "family_note", "status", "outcome_at",
                            "created_at"), ""),
    "mentoring_reports": (("language", "did", "went_well", "practise", "next_step", "sent_at"),
                          "sent_at is not null"),
    "mentoring_homework": (("kind", "lesson_key", "title", "note", "set_at", "done_at"), ""),
    "mentoring_ratings": (("skipped", "helpful", "book_again", "uncomfortable", "note", "created_at"),
                          "guardian_id = %(g)s"),
    "live_hour_signups": (("questions", "signed_up_at"), ""),
    "mentor_reviews": (("body", "language", "by_line", "status", "created_at"), "guardian_id = %(g)s"),
}
# Tables with a student_id that a download deliberately leaves out: request keys, link codes,
# internal cost and job records, and admin-only rows. A new table must be put in one list or the other.
EXPORT_EXCLUDED = frozenset({
    "ai_provider_call_receipts", "ai_provider_calls", "diagnostic_resets", "engagement_accounts",
    "engagement_completion_candidates", "engagement_completion_outbox", "engagement_delivery_accounts",
    "english_essay_feedback_monthly_usage", "english_essay_feedback_reservations",
    "english_essay_feedback_usage_events", "english_essay_marking_jobs", "english_essay_provider_feedback_attempts",
    "guardian_link_codes", "maths_mock_start_keys", "payment_requests", "payment_test_entitlements",
    "payment_test_orders", "tutor_route_decisions", "tutor_usage_daily", "tutor_usage_events",
    "tutor_usage_monthly", "tutor_usage_reservations",
    # A browser's push keys (auth_secret) and a free lesson's token and claim-code hashes never leave.
    "push_subscriptions", "guest_lesson_attempts",
    # A mentor's safety notes to the team and the record of which mentor opened a student's page stay internal.
    "mentor_concerns", "mentor_student_views",
})
EXPORT_EXCLUDED_PARTS = ("idempotency", "_keys", "rate_limit")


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
    # So the child (or an academic admin) can remove a parent they don't recognise.
    guardian_id: UUID
    display_name: str | None
    linked_at: datetime


class AdminParentLinks(ApiModel):
    parents: list[LinkedParent]


@dataclass(frozen=True, slots=True)
class NewLinkNotice:
    """Tells a parent already linked to the child that another parent account was just linked."""

    to: str
    child_name: str | None
    new_parent_name: str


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
    # Null once the account is deleted; the request stays on record.
    student_id: UUID | None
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
                """select l.guardian_id, p.display_name, l.linked_at from guardian_links l
                   left join profiles p on p.id = l.guardian_id
                   where l.student_id = %s and l.unlinked_at is null order by l.linked_at""",
                (student_id,),
            ).fetchall()
        return {"code_expires_at": code["expires_at"], "parents": parents}

    def linked_parents(self, student_id: UUID) -> dict:
        return {"parents": self.link_status(str(student_id))["parents"]}

    def unlink(self, student_id, guardian_id: UUID, actor_id: str, removed_by: str, request_id: str) -> None:
        """End one parent's link. From then on the consent, export, deletion-request and mentoring routes
        refuse that parent, because they all check ``unlinked_at is null``."""
        with self._connect() as connection:
            row = connection.execute(
                """update guardian_links set unlinked_at = now()
                   where student_id = %s and guardian_id = %s and unlinked_at is null returning guardian_id""",
                (student_id, guardian_id),
            ).fetchone()
            if row is None:
                raise ParentError("parent_link_not_found", "That parent is not linked to this account.", 404)
            if audit_event_type_exists(connection, "guardian_unlinked"):
                connection.execute(
                    """insert into beta_audit_events (event_type, actor_user_id, target_user_id, request_id, metadata)
                       values ('guardian_unlinked', %s, %s, %s, %s)""",
                    (actor_id, student_id, request_id,
                     Jsonb({"guardian_id": str(guardian_id), "removed_by": removed_by})),
                )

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

    def link(self, guardian, body: LinkRequest, request_id: str,
             notices: list[NewLinkNotice] | None = None) -> dict:
        """Link the parent. When ``notices`` is given, it is filled with one email per parent already linked,
        so a code read out to the wrong adult does not go unnoticed (security audit M2, Jan 2027)."""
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
            if notices is not None:
                existing = connection.execute(
                    """select lower(btrim(p.email)) as email, s.display_name as child_name
                       from guardian_links l join profiles p on p.id = l.guardian_id
                       left join profiles s on s.id = l.student_id
                       where l.student_id = %s and l.unlinked_at is null and l.guardian_id <> %s
                         and p.email is not null""",
                    (row["student_id"], guardian.learner_id),
                ).fetchall()
                notices.extend(NewLinkNotice(item["email"], item["child_name"], body.display_name)
                               for item in existing)
            connection.execute(
                """insert into guardian_links (guardian_id, student_id) values (%s, %s)
                   on conflict (guardian_id, student_id) do update set unlinked_at = null, linked_at = now()""",
                (guardian.learner_id, row["student_id"]),
            )
            connection.execute(
                "update guardian_link_codes set used_at = now(), used_by = %s where id = %s",
                (guardian.learner_id, row["id"]),
            )
            # Learning data is required, so linking records it as agreed. Every other switch starts off,
            # except the AI tutor when a parent already agreed to it on the pay form (see _paid_tutor_agreement).
            student_id = str(row["student_id"])
            if not self._consents(connection, student_id)["learning"]:
                self._record(connection, student_id, guardian.learner_id, {"learning": True}, request_id)
            if not self._has_choice(connection, student_id, "aiTutor") and self._paid_tutor_agreement(connection, student_id):
                self._record(connection, student_id, guardian.learner_id, {"aiTutor": True}, request_id)
        return self.children(guardian.learner_id)

    def _has_choice(self, connection, student_id: str, key: str) -> bool:
        return connection.execute(
            "select 1 from guardian_consent_events where student_id = %s and consent_key = %s limit 1",
            (student_id, key),
        ).fetchone() is not None

    def _paid_tutor_agreement(self, connection, student_id: str) -> bool:
        """True when a parent sent an approved payment for this child through the pay form and ticked the
        AI tutor box on it (payment_requests.agreed_tutor). The tick is required only for the tutor tier, so a
        practice-only payment without it does not count. Payments staff record by hand have created_by set and
        no such box, so they don't count either. Without this, linking a parent turned the paid-for tutor off."""
        return connection.execute(
            """select 1 from payment_requests
               where (student_id = %(s)s or (student_id is null and child_email =
                      (select lower(btrim(email)) from profiles where id = %(s)s)))
                 and status = 'approved' and created_by is null and submitted_at is not null
                 and agreed_tutor
               limit 1""",
            {"s": student_id},
        ).fetchone() is not None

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
        params = {"s": student_id, "g": guardian_id}
        with self._connect() as connection:
            self._require_link(connection, guardian_id, student_id)
            existing = {
                row["table_name"] for row in connection.execute(
                    """select table_name from information_schema.columns
                       where table_schema = 'public' and column_name = 'student_id'"""
                ).fetchall()
            }
            data = {}
            for table, (columns, condition) in EXPORT_TABLES.items():
                if table not in existing:
                    continue
                query = sql.SQL("select {} from {} where student_id = %(s)s{}").format(
                    sql.SQL(", ").join(sql.SQL(column) for column in columns),
                    sql.Identifier(table),
                    sql.SQL(f" and {condition}" if condition else ""),
                )
                data[table] = connection.execute(query, params).fetchall()
            data["payment_requests"] = self._export_payments(connection, params)
            profile = connection.execute(
                "select email, display_name, target_track, created_at from profiles where id = %s", (student_id,)
            ).fetchone()
        return {
            "exported_at": datetime.now(UTC).isoformat(),
            "profile": profile,
            "records": {table: rows for table, rows in data.items() if rows},
        }

    def _export_payments(self, connection, params: dict) -> list[dict]:
        # Payments follow the child's account, or their email until the account is linked.
        # Name, WhatsApp and email are shown only to the parent who paid.
        return connection.execute(
            """with requester as (
                   select lower(btrim(coalesce(p.email, u.email))) as email
                   from (select %(g)s::uuid as id) me
                   left join profiles p on p.id = me.id left join auth.users u on u.id = me.id)
               select r.reference, r.plan_kind, r.plan_label, r.plan_tier, r.test_date, r.amount_idr,
                      r.payment_method, r.status, r.rejection_reason, r.submitted_at, r.decided_at, r.created_at,
                      case when mine then r.parent_name end as parent_name,
                      case when mine then r.parent_whatsapp end as parent_whatsapp,
                      case when mine then r.parent_email end as parent_email
               from payment_requests r
               cross join lateral (select coalesce(lower(btrim(r.parent_email)) =
                                                   (select email from requester), false) as mine) m
               where r.student_id = %(s)s or (r.student_id is null and r.child_email =
                     (select lower(btrim(email)) from profiles where id = %(s)s))
               order by r.created_at""",
            params,
        ).fetchall()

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

    def close_request(self, request_id: UUID, status: str, administrator_id: str, audit_request_id: str) -> None:
        with self._connect() as connection:
            row = connection.execute(
                # A closed request keeps only what shows it was handled: the note and the guardian link
                # (and so the guardian's email) go (security review L7, 28 Dec 2026).
                "update guardian_deletion_requests set status = %s, closed_at = now(), note = null, guardian_id = null "
                "where id = %s and status = 'open' returning id, student_id",
                (status, request_id),
            ).fetchone()
            if row is None:
                raise ParentError("deletion_request_not_found", "No open request with that id.", 404)
            if audit_event_type_exists(connection, "deletion_request_closed"):
                connection.execute(
                    """insert into beta_audit_events (event_type, actor_user_id, target_user_id, request_id, metadata)
                       values ('deletion_request_closed', %s, %s, %s, %s)""",
                    (administrator_id, row["student_id"], audit_request_id,
                     Jsonb({"deletion_request_id": str(row["id"]), "status": status})),
                )


def new_link_email(notice: NewLinkNotice) -> OutgoingEmail:
    child = notice.child_name or "your child"
    body = "\n".join([
        "Halo,",
        "",
        f"Akun orang tua baru ({notice.new_parent_name}) baru saja ditautkan ke akun NextScholar {child}.",
        "Jika Anda tidak mengenalinya, minta anak Anda menghapusnya di Settings (Your parent) di aplikasi,",
        f"atau balas email ini / tulis ke {SUPPORT_EMAIL}.",
        "",
        f"A new parent account ({notice.new_parent_name}) was just linked to {child}'s NextScholar account.",
        "If you don't recognise it, ask your child to remove it in the app under Settings (Your parent),",
        f"or reply to this email / write to {SUPPORT_EMAIL}.",
        "",
        "NextScholar",
    ])
    return OutgoingEmail(to=notice.to, subject="Orang tua baru ditautkan / New parent linked", body=body + "\n")


def send_new_link_notices(sender, notices: list[NewLinkNotice]) -> None:
    """Runs after the response. Never raises, and never logs addresses."""
    for notice in notices:
        try:
            sender.send(new_link_email(notice))
        except EmailError as exc:
            LOGGER.warning("parent_link_notice_failed", extra={"error_code": str(exc)})
        except Exception as exc:  # noqa: BLE001 - email must never break linking
            LOGGER.warning("parent_link_notice_error", extra={"error_type": type(exc).__name__})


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


@router.delete("/me/parent-links/{guardian_id}", operation_id="removeParentLink", status_code=204,
               summary="Remove a linked parent from this student's account")
def remove_parent_link(guardian_id: UUID, request: Request, learner: LearnerDependency,
                       _rate_limit: LearnerProgressWriteRateLimitDependency) -> Response:
    _safe(lambda: _repository(request).unlink(learner.learner_id, guardian_id, learner.learner_id, "student",
                                              current_request_id(request)))
    return Response(status_code=204)


@router.post("/parent/links", operation_id="linkParentToChild", response_model=ChildrenResponse,
             summary="Link the signed-in parent to a child with the child's code")
def link_parent(body: LinkRequest, request: Request, learner: LearnerDependency,
                _rate_limit: ParentLinkRateLimitDependency, tasks: BackgroundTasks) -> ChildrenResponse:
    sender = email_sender_for(request.app.state.settings)
    notices: list[NewLinkNotice] = []
    result = _safe(lambda: _repository(request).link(learner, body, current_request_id(request),
                                                     notices if sender is not None else None))
    if sender is not None and notices:
        tasks.add_task(send_new_link_notices, sender, notices)
    return result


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
def list_deletion_requests(request: Request, administrator: AcademicAdminLearnerDependency) -> DeletionRequestList:
    del administrator
    return _repository(request).deletion_requests()


@router.get("/admin/students/{student_id}/parent-links", operation_id="listStudentParentLinks",
            response_model=AdminParentLinks, summary="The parents linked to one student")
def admin_parent_links(student_id: UUID, request: Request,
                       administrator: AcademicAdminLearnerDependency) -> AdminParentLinks:
    del administrator
    return _safe(lambda: _repository(request).linked_parents(student_id))


@router.delete("/admin/students/{student_id}/parent-links/{guardian_id}", operation_id="adminRemoveParentLink",
               status_code=204, summary="Remove a parent's link to a student")
def admin_remove_parent_link(student_id: UUID, guardian_id: UUID, request: Request,
                             administrator: AcademicAdminLearnerDependency,
                             _rate_limit: AdminWriteRateLimitDependency) -> Response:
    _safe(lambda: _repository(request).unlink(student_id, guardian_id, administrator.learner_id, "admin",
                                              current_request_id(request)))
    return Response(status_code=204)


@router.post("/admin/deletion-requests/{request_id}", operation_id="closeDeletionRequest", status_code=204,
             summary="Mark a request done after deleting the account, or declined")
def close_deletion_request(request_id: UUID, body: DeletionRequestClose, request: Request,
                           administrator: AcademicAdminLearnerDependency,
                           _rate_limit: AdminWriteRateLimitDependency) -> Response:
    _safe(lambda: _repository(request).close_request(request_id, body.status, administrator.learner_id,
                                                     current_request_id(request)))
    return Response(status_code=204)


