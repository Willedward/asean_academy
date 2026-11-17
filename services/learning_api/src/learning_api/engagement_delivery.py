"""Bounded, server-only completion delivery with atomic XP and durable receipts."""

from __future__ import annotations

from uuid import UUID

from .engagement_completions import IneligibleCompletion, verify_completion
from .engagement_repository import EngagementError, EngagementRepository


def _bound(value):
    if type(value) is not int or not 1 <= value <= 100:
        raise ValueError("Batch size must be between 1 and 100")


class EngagementDeliveryRepository(EngagementRepository):
    def __init__(self, database_url, catalogue):
        super().__init__(database_url)
        self.catalogue = catalogue

    def configure_account(self, learner_id, *, enabled):
        """Trusted configuration only. No policy, points or account is auto-created."""
        if type(enabled) is not bool:
            raise ValueError("Enabled must be a boolean")
        with self._connect() as connection:
            self._account(connection, learner_id, lock=True)
            connection.execute(
                """insert into engagement_delivery_accounts(student_id,enabled) values(%s,%s)
                on conflict(student_id) do update set enabled=excluded.enabled""",
                (UUID(learner_id), enabled),
            )

    def reconcile(self, *, max_jobs=100):
        """Repair missed capture after explicit activation; never backfill earlier activity."""
        _bound(max_jobs)
        with self._connect() as connection:
            rows = connection.execute(
                """insert into engagement_completion_outbox(student_id,source_kind,source_id,captured_at)
                select c.student_id,c.source_kind,c.source_id,c.received_at from engagement_completion_candidates c
                join engagement_delivery_accounts a on a.student_id=c.student_id
                where a.enabled and c.started_at>=a.activated_at and not exists(
                    select 1 from engagement_completion_outbox o where o.student_id=c.student_id
                    and o.source_kind=c.source_kind and o.source_id=c.source_id)
                order by c.started_at,c.source_kind,c.source_id limit %s
                on conflict(student_id,source_kind,source_id) do nothing returning id""",
                (max_jobs,),
            ).fetchall()
            return {"captured": len(rows)}

    def _finish(self, connection, job, *, event_id=None, reason=None):
        connection.execute(
            """update engagement_completion_outbox set status=%s,event_id=%s,reason_code=%s,
            processed_at=clock_timestamp(),last_attempt_at=clock_timestamp(),
            attempt_count=attempt_count+1,last_error_code=null where id=%s""",
            ("delivered" if event_id else "ignored", event_id, reason, job["id"]),
        )

    def drain(self, *, max_jobs=100):
        """No network calls or long-lived lease: one short DB transaction per delivery.

        A crash before commit leaves both the award and receipt absent. A crash after
        commit leaves both present. SKIP LOCKED and the ledger's canonical unique key
        protect concurrent workers and distinct retake session IDs.
        """
        _bound(max_jobs)
        result = {"delivered": 0, "replayed": 0, "ignored": 0, "retryable": 0}
        attempted = []
        for _ in range(max_jobs):
            job = None
            try:
                with self._connect() as connection:
                    job = connection.execute(
                        """select o.* from engagement_completion_outbox o
                        join engagement_delivery_accounts a on a.student_id=o.student_id
                        where o.status='pending' and a.enabled and not(o.id=any(%s::uuid[]))
                        order by o.last_attempt_at nulls first,o.captured_at,o.id
                        limit 1 for update of o skip locked""",
                        (attempted,),
                    ).fetchone()
                    if job is None:
                        break
                    attempted.append(job["id"])
                    account, policy = self._account(connection, str(job["student_id"]), lock=True)
                    enabled = connection.execute(
                        "select enabled from engagement_delivery_accounts where student_id=%s",
                        (job["student_id"],),
                    ).fetchone()
                    if not enabled or not enabled["enabled"]:
                        raise EngagementError(
                            "engagement_delivery_paused", "Completion delivery is paused."
                        )
                    try:
                        if not account["eligible"]:
                            raise IneligibleCompletion("account_ineligible")
                        completion = verify_completion(connection, self.catalogue, job)
                        if not any(
                            r.subject == completion.subject and r.action == completion.action
                            for r in policy.rules
                        ):
                            raise IneligibleCompletion("no_reward_rule")
                    except IneligibleCompletion as exc:
                        self._finish(connection, job, reason=exc.reason)
                        outcome = "ignored"
                    else:
                        receipt = self._award(
                            connection,
                            str(job["student_id"]),
                            subject=completion.subject,
                            action=completion.action,
                            source_key=completion.source_key,
                            credited_at=job["captured_at"],
                        )
                        self._finish(connection, job, event_id=receipt["event_id"])
                        outcome = "replayed" if receipt["replayed"] else "delivered"
                result[outcome] += 1
            except EngagementError as error:
                if job is not None:
                    with self._connect() as connection:
                        connection.execute(
                            """update engagement_completion_outbox set attempt_count=attempt_count+1,
                            last_attempt_at=clock_timestamp(),last_error_code=%s
                            where id=%s and status='pending'""",
                            (error.code, job["id"]),
                        )
                result["retryable"] += (
                    1  # Content/config repair can be retried on the next invocation.
                )
        return result

    def status(self):
        """Aggregate-only operator evidence; never returns learner IDs or answers."""
        with self._connect() as connection:
            rows = connection.execute(
                "select status,count(*) as count from engagement_completion_outbox group by status"
            ).fetchall()
            missing = connection.execute(
                """select count(*) as count from engagement_completion_candidates c
                join engagement_delivery_accounts a on a.student_id=c.student_id
                where a.enabled and c.started_at>=a.activated_at and not exists(
                    select 1 from engagement_completion_outbox o where o.student_id=c.student_id
                    and o.source_kind=c.source_kind and o.source_id=c.source_id)"""
            ).fetchone()["count"]
        return {"missing_capture": missing, **{r["status"]: r["count"] for r in rows}}
