"""Two-step academic-admin learner deletion with pseudonymous evidence."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID

import psycopg
from psycopg import sql
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from .admin_repository import BetaOperationsError
from .db import connect
from .gat_admin import deletion_fingerprint
from .identity import AuthenticatedLearner

LOGGER = logging.getLogger(__name__)

# Children before parents: several of these references refuse a delete while a child row
# exists, and the order of cascades from auth.users is not defined by the schema.
ORDERED_DELETIONS = (
    "english_retry_queue",
    "english_error_classifications",
    "english_objective_attempts",
    "english_checkpoint_attempts",
    "english_diagnostic_attempts",
    "english_essay_feedback_usefulness_responses",
    "english_essay_provider_feedback",
    "english_essay_provider_feedback_attempts",
    "english_essay_feedback_usage_events",
    "english_essay_feedback_reservation_idempotency_keys",
    "english_essay_feedback_reservations",
    "english_essay_marking_feedback",
    "english_essay_marking_job_idempotency_keys",
    "english_essay_marking_jobs",
    "english_essay_self_review_idempotency_keys",
    "english_essay_self_reviews",
    "english_essay_submission_idempotency_keys",
    "english_essay_submissions",
    "english_essay_draft_idempotency_keys",
    "english_essay_drafts",
)


class PostgresAccountDeletionRepository:
    PREVIEW_LIFETIME = timedelta(minutes=15)
    RETAINED_RECORDS = [
        "pseudonymous account deletion completion record",
        "audit events with learner references set to null",
        "HMAC-only security and rate-limit evidence until scheduled retention expiry",
        "provider backups until their configured expiry",
    ]

    def __init__(self, database_url: str, signing_secret: str):
        self.database_url = database_url
        self.secret = signing_secret.encode("utf-8")

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
        )

    @staticmethod
    def _counts(connection, learner_id: str) -> dict[str, int]:
        row = connection.execute(
            """
            select
                (select count(*) from auth.users where id = %(learner_id)s)::integer
                    as auth_accounts,
                (select count(*) from profiles where id = %(learner_id)s)::integer
                    as profiles,
                (select count(*) from course_enrolments
                 where student_id = %(learner_id)s)::integer as course_enrolments,
                (select count(*) from practice_sessions
                 where student_id = %(learner_id)s)::integer as practice_sessions,
                (select count(*) from session_questions questions
                 join practice_sessions sessions on sessions.id = questions.practice_session_id
                 where sessions.student_id = %(learner_id)s)::integer
                    as session_questions,
                (select count(*) from attempts
                 where student_id = %(learner_id)s)::integer as attempts,
                (select count(*) from question_progress
                 where student_id = %(learner_id)s)::integer as question_progress,
                (select count(*) from learner_lesson_progress
                 where student_id = %(learner_id)s)::integer as lesson_progress,
                (select count(*) from learner_lesson_section_progress
                 where student_id = %(learner_id)s)::integer as lesson_section_progress,
                (select count(*) from mastery_events
                 where student_id = %(learner_id)s)::integer as mastery_events,
                (select count(*) from diagnostic_sessions
                 where student_id = %(learner_id)s)::integer as diagnostic_sessions,
                (select count(*) from diagnostic_responses responses
                 join diagnostic_sessions sessions on sessions.id = responses.session_id
                 where sessions.student_id = %(learner_id)s)::integer
                    as diagnostic_responses,
                (select count(*) from diagnostic_response_idempotency_keys keys
                 join diagnostic_sessions sessions on sessions.id = keys.session_id
                 where sessions.student_id = %(learner_id)s)::integer
                    as diagnostic_response_idempotency_keys,
                (select count(*) from diagnostic_results
                 where student_id = %(learner_id)s)::integer as diagnostic_results,
                (select count(*) from diagnostic_resets
                 where student_id = %(learner_id)s)::integer as diagnostic_resets,
                (select count(*) from question_reports
                 where student_id = %(learner_id)s)::integer as question_reports,
                (select count(*) from tutor_sessions
                 where student_id = %(learner_id)s)::integer as tutor_sessions,
                (select count(*) from tutor_messages
                 where student_id = %(learner_id)s)::integer as tutor_messages,
                (select count(*) from tutor_usage_reservations
                 where student_id = %(learner_id)s)::integer as tutor_usage_reservations,
                (select count(*) from tutor_usage_events
                 where student_id = %(learner_id)s)::integer as tutor_usage_events,
                (select count(*) from tutor_route_decisions
                 where student_id = %(learner_id)s)::integer as tutor_route_decisions,
                (select count(*) from english_essay_feedback_monthly_usage
                 where student_id = %(learner_id)s)::integer
                    as english_essay_feedback_monthly_usage,
                (select count(*) from english_essay_feedback_reservations
                 where student_id = %(learner_id)s)::integer
                    as english_essay_feedback_reservations,
                (select count(*) from english_essay_feedback_usage_events
                 where student_id = %(learner_id)s)::integer
                    as english_essay_feedback_usage_events,
                (select count(*) from english_essay_processing_consent_events
                 where student_id = %(learner_id)s)::integer
                    as english_essay_processing_consent_events,
                (select count(*) from english_checkpoint_attempts
                 where student_id = %(learner_id)s)::integer
                    as english_checkpoint_attempts,
                (select count(*) from english_checkpoint_session_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_checkpoint_session_idempotency_keys,
                (select count(*) from english_checkpoint_sessions
                 where student_id = %(learner_id)s)::integer
                    as english_checkpoint_sessions,
                (select count(*) from english_diagnostic_attempts
                 where student_id = %(learner_id)s)::integer
                    as english_diagnostic_attempts,
                (select count(*) from english_diagnostic_session_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_diagnostic_session_idempotency_keys,
                (select count(*) from english_diagnostic_sessions
                 where student_id = %(learner_id)s)::integer
                    as english_diagnostic_sessions,
                (select count(*) from english_error_classifications
                 where student_id = %(learner_id)s)::integer
                    as english_error_classifications,
                (select count(*) from english_essay_draft_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_essay_draft_idempotency_keys,
                (select count(*) from english_essay_drafts
                 where student_id = %(learner_id)s)::integer
                    as english_essay_drafts,
                (select count(*) from english_essay_feedback_reservation_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_essay_feedback_reservation_idempotency_keys,
                (select count(*) from english_essay_feedback_usefulness_responses
                 where student_id = %(learner_id)s)::integer
                    as english_essay_feedback_usefulness_responses,
                (select count(*) from english_essay_marking_feedback
                 where student_id = %(learner_id)s)::integer
                    as english_essay_marking_feedback,
                (select count(*) from english_essay_marking_job_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_essay_marking_job_idempotency_keys,
                (select count(*) from english_essay_marking_jobs
                 where student_id = %(learner_id)s)::integer
                    as english_essay_marking_jobs,
                (select count(*) from english_essay_provider_feedback
                 where student_id = %(learner_id)s)::integer
                    as english_essay_provider_feedback,
                (select count(*) from english_essay_provider_feedback_attempts
                 where student_id = %(learner_id)s)::integer
                    as english_essay_provider_feedback_attempts,
                (select count(*) from english_essay_self_review_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_essay_self_review_idempotency_keys,
                (select count(*) from english_essay_self_reviews
                 where student_id = %(learner_id)s)::integer
                    as english_essay_self_reviews,
                (select count(*) from english_essay_submission_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_essay_submission_idempotency_keys,
                (select count(*) from english_essay_submissions
                 where student_id = %(learner_id)s)::integer
                    as english_essay_submissions,
                (select count(*) from english_lesson_progress
                 where student_id = %(learner_id)s)::integer
                    as english_lesson_progress,
                (select count(*) from english_objective_attempts
                 where student_id = %(learner_id)s)::integer
                    as english_objective_attempts,
                (select count(*) from english_practice_session_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as english_practice_session_idempotency_keys,
                (select count(*) from english_practice_sessions
                 where student_id = %(learner_id)s)::integer
                    as english_practice_sessions,
                (select count(*) from english_retry_queue
                 where student_id = %(learner_id)s)::integer
                    as english_retry_queue,
                (select count(*) from practice_session_idempotency_keys
                 where student_id = %(learner_id)s)::integer
                    as practice_session_idempotency_keys,
                (select count(*) from tutor_usage_daily
                 where student_id = %(learner_id)s)::integer
                    as tutor_usage_daily,
                (select count(*) from tutor_usage_monthly
                 where student_id = %(learner_id)s)::integer
                    as tutor_usage_monthly,
                (select count(*) from beta_audit_events
                 where actor_user_id = %(learner_id)s
                    or target_user_id = %(learner_id)s)::integer
                    as audit_references_retained
            """,
            {"learner_id": learner_id},
        ).fetchone()
        assert row is not None
        counts = dict(row)
        # Foundations are optional at the core API's schema floor. Include their
        # records in preview freshness without requiring a migration on old hosts.
        owned_tables = (
            "maths_mock_sessions",
            "maths_mock_start_keys",
            "gat_sessions",
            "gat_session_keys",
            "gat_test_sessions",
            "gat_test_session_keys",
            "gat_practice_sessions",
            "gat_practice_session_keys",
            "ai_provider_calls",
            "ai_provider_call_receipts",
            "engagement_accounts",
            "engagement_xp_events",
            "engagement_memberships",
            "engagement_delivery_accounts",
            "engagement_completion_outbox",
            "payment_test_orders",
            "payment_test_entitlements",
            "learner_preferences",
            "learner_saved_questions",
            "english_word_progress",
            "guardian_link_codes",
            "guest_lesson_attempts",
            "push_subscriptions",
            "study_reminders",
            "guardian_links",
            "guardian_consent_events",
            "guardian_deletion_requests",
            "mentoring_packs",
            "mentoring_sessions",
            "mentoring_reports",
            "mentoring_homework",
            "mentoring_ratings",
            "live_hour_signups",
            "mentor_student_views",
            "mentor_concerns",
            "mentor_reviews",
        )
        for table in owned_tables:
            exists = connection.execute(
                "select to_regclass(%s) as name", ("public." + table,)
            ).fetchone()["name"]
            counts[table] = (
                0
                if exists is None
                else connection.execute(
                    sql.SQL("select count(*) as count from {} where student_id=%s").format(
                        sql.Identifier(table)
                    ),
                    (learner_id,),
                ).fetchone()["count"]
            )
        for table, sessions in (
            ("gat_responses", "gat_sessions"),
            ("gat_save_keys", "gat_sessions"),
            ("gat_test_responses", "gat_test_sessions"),
            ("gat_test_save_keys", "gat_test_sessions"),
            ("gat_practice_items", "gat_practice_sessions"),
        ):
            exists = connection.execute(
                "select to_regclass(%s) as name", ("public." + table,)
            ).fetchone()["name"]
            counts[table] = (
                0
                if exists is None
                else connection.execute(
                    sql.SQL("""select count(*) as count from {} records
                    join {} sessions on sessions.id=records.session_id
                    where sessions.student_id=%s""").format(
                        sql.Identifier(table), sql.Identifier(sessions)
                    ),
                    (learner_id,),
                ).fetchone()["count"]
            )
        # Manual QRIS payments follow the child's account or, before sign-up, the child's email.
        if connection.execute("select to_regclass('public.payment_requests') as name").fetchone()["name"]:
            for table in ("payment_requests", "payment_access_grants"):
                counts[table] = connection.execute(
                    sql.SQL(
                        """select count(*) as count from {} where student_id = %(id)s
                           or child_email = (select lower(btrim(email)) from profiles where id = %(id)s)"""
                    ).format(sql.Identifier(table)),
                    {"id": learner_id},
                ).fetchone()["count"]
            counts["payment_screenshots"] = connection.execute(
                """select count(*) as count from payment_screenshots s
                   join payment_requests r on r.id = s.payment_request_id
                   where r.student_id = %(id)s
                      or r.child_email = (select lower(btrim(email)) from profiles where id = %(id)s)""",
                {"id": learner_id},
            ).fetchone()["count"]
        else:
            counts.update(payment_requests=0, payment_access_grants=0, payment_screenshots=0)
        payments_exist = connection.execute(
            "select to_regclass('public.payment_test_orders') as name"
        ).fetchone()["name"]
        counts["payment_test_payer_orders"] = (
            0
            if payments_exist is None
            else connection.execute(
                "select count(*) as count from payment_test_orders where payer_id=%s", (learner_id,)
            ).fetchone()["count"]
        )
        counts["payment_test_events"] = (
            0
            if payments_exist is None
            else connection.execute(
                """select count(*) as count from payment_test_events events
                   join payment_test_orders orders on orders.id=events.order_id
                   where orders.student_id=%s or orders.payer_id=%s""",
                (learner_id, learner_id),
            ).fetchone()["count"]
        )
        return counts

    def _student(self, connection, learner_id: str, *, lock: bool = False):
        suffix = " for update" if lock else ""
        row = connection.execute(
            """
            select id, email, display_name, role::text as role
            from profiles where id = %s
            """
            + suffix,
            (learner_id,),
        ).fetchone()
        if row is None or row["role"] != "student":
            raise BetaOperationsError(
                "student_not_found",
                "The requested student account was not found.",
                404,
            )
        return row

    def _reference(self, prefix: str, value: str) -> str:
        return hmac.new(
            self.secret,
            f"{prefix}:{value}".encode(),
            hashlib.sha256,
        ).hexdigest()

    def _snapshot(
        self, learner_id: str, email: str, counts: dict[str, int], gat_fingerprint: str
    ) -> str:
        value = json.dumps(
            {
                "learner_id": learner_id,
                "email": email,
                "counts": counts,
                "gat_fingerprint": gat_fingerprint,
            },
            separators=(",", ":"),
            sort_keys=True,
        ).encode("utf-8")
        return hashlib.sha256(value).hexdigest()

    def _sign(self, payload: dict) -> str:
        encoded = base64.urlsafe_b64encode(
            json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
        ).rstrip(b"=")
        signature = hmac.new(self.secret, encoded, hashlib.sha256).hexdigest()
        return f"{encoded.decode('ascii')}.{signature}"

    def _verify(self, token: str) -> dict:
        try:
            encoded, supplied = token.rsplit(".", 1)
            expected = hmac.new(self.secret, encoded.encode("ascii"), hashlib.sha256).hexdigest()
            if not hmac.compare_digest(supplied, expected):
                raise ValueError
            padding = "=" * (-len(encoded) % 4)
            payload = json.loads(base64.urlsafe_b64decode(encoded + padding).decode("utf-8"))
            if int(payload["expires_at"]) < int(datetime.now(UTC).timestamp()):
                raise BetaOperationsError(
                    "deletion_preview_expired",
                    "The deletion preview expired. Generate a new preview.",
                    409,
                )
            return payload
        except BetaOperationsError:
            raise
        except (ValueError, KeyError, TypeError, UnicodeError, json.JSONDecodeError) as exc:
            raise BetaOperationsError(
                "invalid_deletion_preview",
                "The deletion preview token is invalid.",
                409,
            ) from exc

    def preview(self, learner_id: UUID) -> dict:
        with self._connect() as connection:
            connection.execute("set transaction isolation level repeatable read, read only")
            student = self._student(connection, str(learner_id))
            counts = self._counts(connection, str(learner_id))
            gat_fingerprint = deletion_fingerprint(connection, str(learner_id))
        email = student["email"].strip().casefold()
        expires_at = datetime.now(UTC) + self.PREVIEW_LIFETIME
        token = self._sign(
            {
                "learner_id": str(learner_id),
                "snapshot": self._snapshot(str(learner_id), email, counts, gat_fingerprint),
                "expires_at": int(expires_at.timestamp()),
            }
        )
        return {
            "learner_id": learner_id,
            "email": email,
            "display_name": student["display_name"],
            "counts": counts,
            "retained_records": self.RETAINED_RECORDS,
            "preview_token": token,
            "expires_at": expires_at,
            "confirmation_value": email,
        }

    def execute(
        self,
        administrator: AuthenticatedLearner,
        learner_id: UUID,
        *,
        preview_token: str,
        confirmation_email: str,
        reason: str,
        request_id: str,
    ) -> dict:
        try:
            return self._execute(
                administrator,
                learner_id,
                preview_token=preview_token,
                confirmation_email=confirmation_email,
                reason=reason,
                request_id=request_id,
            )
        except (psycopg.errors.RaiseException, psycopg.errors.IntegrityError) as exc:
            # The transaction rolled back, so the account and its records are unchanged.
            LOGGER.error("account_deletion_blocked", extra={"error_type": type(exc).__name__})
            raise BetaOperationsError(
                "account_deletion_blocked",
                "A database rule blocked this deletion, and nothing was deleted. "
                "Contact engineering with the request ID.",
                409,
            ) from exc

    def _execute(
        self,
        administrator: AuthenticatedLearner,
        learner_id: UUID,
        *,
        preview_token: str,
        confirmation_email: str,
        reason: str,
        request_id: str,
    ) -> dict:
        if administrator.learner_id == str(learner_id):
            raise BetaOperationsError(
                "self_deletion_forbidden",
                "Administrators cannot delete their own account through this operation.",
                409,
            )
        payload = self._verify(preview_token)
        if payload.get("learner_id") != str(learner_id):
            raise BetaOperationsError(
                "deletion_preview_target_mismatch",
                "The preview was created for a different learner.",
                409,
            )
        with self._connect() as connection:
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                (f"account-deletion:{learner_id}",),
            )
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s,55))", (str(learner_id),)
            )
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s,73))", (str(learner_id),))
            student = self._student(connection, str(learner_id), lock=True)
            connection.execute(
                "select id from auth.users where id=%s for update", (str(learner_id),)
            )
            for table in ("gat_sessions", "gat_test_sessions", "gat_practice_sessions", "maths_mock_sessions"):
                if connection.execute(
                    "select to_regclass(%s) as name", (f"public.{table}",)
                ).fetchone()["name"]:
                    connection.execute(
                        sql.SQL(
                            "select id from {} where student_id=%s order by id for update"
                        ).format(sql.Identifier(table)),
                        (str(learner_id),),
                    ).fetchall()
            email = student["email"].strip().casefold()
            counts = self._counts(connection, str(learner_id))
            gat_fingerprint = deletion_fingerprint(connection, str(learner_id))
            if not hmac.compare_digest(confirmation_email.strip().casefold(), email):
                raise BetaOperationsError(
                    "deletion_confirmation_mismatch",
                    "The confirmation email does not match the learner account.",
                    409,
                )
            current_snapshot = self._snapshot(str(learner_id), email, counts, gat_fingerprint)
            if not hmac.compare_digest(str(payload.get("snapshot", "")), current_snapshot):
                raise BetaOperationsError(
                    "deletion_preview_stale",
                    "Learner data changed after the preview. Generate a new preview.",
                    409,
                )
            if counts["payment_test_orders"] or counts["payment_test_payer_orders"]:
                # Test receipts deliberately restrict deletion. Never report a
                # successful erasure or partially delete unrelated learning data.
                raise BetaOperationsError(
                    "deletion_payment_records_present",
                    "Payment records require operator review before account deletion.",
                    409,
                )
            target_reference = self._reference("learner", str(learner_id))
            email_reference = self._reference("email", email)
            completed_at = datetime.now(UTC)
            # A parent's open request is done once the account is gone. The request itself is kept;
            # migration 91 clears its student reference instead of deleting it with the account, and
            # closing it drops the note and the guardian link (security review L7).
            closed_requests = 0
            if connection.execute(
                "select to_regclass('public.guardian_deletion_requests') as name"
            ).fetchone()["name"]:
                closed_requests = len(
                    connection.execute(
                        """update guardian_deletion_requests
                           set status = 'done', closed_at = now(), note = null, guardian_id = null
                           where student_id = %s and status = 'open' returning id""",
                        (learner_id,),
                    ).fetchall()
                )
            connection.execute(
                """
                insert into account_deletion_records (
                    target_user_id, target_reference, email_reference, requested_by,
                    reason, preview_counts, request_id, completed_at
                ) values (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    learner_id,
                    target_reference,
                    email_reference,
                    administrator.learner_id,
                    reason.strip(),
                    Jsonb(counts),
                    request_id,
                    completed_at,
                ),
            )
            connection.execute(
                """
                insert into beta_audit_events (
                    event_type, actor_user_id, target_user_id, request_id, metadata
                ) values ('account_deletion_completed', %s, %s, %s, %s)
                """,
                (
                    administrator.learner_id,
                    learner_id,
                    request_id,
                    Jsonb(
                        {
                            "target_reference": target_reference,
                            "record_categories": sorted(counts),
                            "deletion_requests_closed": closed_requests,
                        }
                    ),
                ),
            )
            connection.execute(
                "select set_config('app.account_deletion_target', %s, true)",
                (str(learner_id),),
            )
            # Invitations outlive the account, so they must not keep the address or birth month.
            # Erasure also runs on a database that has not had migration 65 yet.
            if connection.execute(
                """
                select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'beta_invitations'
                  and column_name = 'birth_month'
                """
            ).fetchone():
                connection.execute(
                    """
                    update beta_invitations
                    set birth_month = null, parent_agreed_on = null, parent_notice_version = null
                    where lower(btrim(email)) = %s
                    """,
                    (email,),
                )
            connection.execute(
                """
                update beta_invitations
                set email = 'deleted-' || id::text, revoked_at = coalesce(revoked_at, now())
                where lower(btrim(email)) = %s
                """,
                (email,),
            )
            # A parent's payment stays on record for accounting, without the child's email or birth month.
            # Their access grants and the payment screenshots go.
            if connection.execute("select to_regclass('public.payment_requests') as name").fetchone()["name"]:
                connection.execute(
                    """delete from payment_screenshots where payment_request_id in (
                           select id from payment_requests where student_id = %(id)s or child_email = %(email)s)""",
                    {"id": learner_id, "email": email},
                )
                connection.execute(
                    "delete from payment_access_grants where student_id = %(id)s or child_email = %(email)s",
                    {"id": learner_id, "email": email},
                )
                connection.execute(
                    """update payment_requests set child_email = 'deleted-' || id::text, birth_month = null,
                           parent_email = null, student_id = null, updated_at = now()
                       where student_id = %(id)s or child_email = %(email)s""",
                    {"id": learner_id, "email": email},
                )
            for table in ORDERED_DELETIONS:
                connection.execute(
                    sql.SQL("delete from {} where student_id = %s").format(sql.Identifier(table)),
                    (learner_id,),
                )
            deleted = connection.execute(
                "delete from auth.users where id = %s returning id",
                (learner_id,),
            ).fetchone()
            if deleted is None:
                raise BetaOperationsError(
                    "student_not_found",
                    "The requested student account was not found.",
                    404,
                )
        return {
            "deleted": True,
            "target_reference": target_reference,
            "completed_at": completed_at,
            "retained_records": self.RETAINED_RECORDS,
        }
