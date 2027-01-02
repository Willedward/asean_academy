"""PostgreSQL practice adapter matching the local deterministic PracticeEngine contract."""

from __future__ import annotations

import hashlib
import json
import random
import uuid

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from question_bank.checking import check_answer
from question_bank.difficulty import DIFFICULTY_LEVELS
from question_bank.models import NumericResponse, Question
from question_bank.practice import (
    MAX_UNCOUNTED_FORMAT_ERRORS,
    PracticeError,
    format_error_result,
    has_format_error,
    public_question,
    solution_for,
    unlocked_hints_for,
)

from .db import connect, transaction_setup
from .paid_access import worked_solutions_used
from .retry_policy import transition_retry


def _fingerprint(value: dict) -> str:
    payload = json.dumps(value, separators=(",", ":"), sort_keys=True).encode()
    return hashlib.sha256(payload).hexdigest()


def _canonical_submission(response) -> str:
    if isinstance(response, NumericResponse):
        return response.canonical_answer
    if response.comparison_mode == "prime_factorisation":
        return response.canonical_latex
    return response.canonical_expression


class PostgresPracticeEngine:
    """Persist learner-owned practice atomically in the production PostgreSQL schema."""

    def __init__(
        self,
        database_url: str,
        questions: list[Question],
        learner_id: str,
        *,
        allow_drafts: bool = False,
        rng: random.Random | random.SystemRandom | None = None,
    ):
        self.database_url = database_url
        self.learner_id = str(uuid.UUID(learner_id))
        allowed = questions if allow_drafts else [q for q in questions if q.status == "published"]
        self.questions = {question.stable_key: question for question in allowed}
        self.development_drafts = any(q.status != "published" for q in allowed)
        self.engagement_preview = allow_drafts
        self.rng = rng or random.SystemRandom()

    def _connect(self):
        return connect(
            self.database_url,
            connect_timeout=10,
            prepare_threshold=None,
            row_factory=dict_row,
            shared=True,
        )

    def _set_identity(self, connection) -> None:
        # Once per transaction: on a shared request connection the lock and claim are held.
        if transaction_setup(connection, "curriculum_lock", self.learner_id):
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                               (f"curriculum:{self.learner_id}",))
        if transaction_setup(connection, "claim.sub", self.learner_id):
            connection.execute(
                "select set_config('request.jwt.claim.sub', %s, true)",
                (self.learner_id,),
            )

    def _daily_retry_capacity(self, connection) -> int:
        reserved = connection.execute(
            """
            select coalesce(sum(requested_question_count), 0)::integer as count
            from practice_sessions
            where student_id = %s
              and scope->>'mode' = 'retry_review'
              and timezone('Asia/Singapore', created_at)::date
                  = timezone('Asia/Singapore', now())::date
            """,
            (self.learner_id,),
        ).fetchone()["count"]
        return max(0, 5 - reserved)

    def _question(self, key: str, revision: int | None = None) -> Question:
        question = self.questions.get(key)
        if question is None or (revision is not None and question.revision != revision):
            raise PracticeError(
                "question_revision_unavailable",
                "The assigned question revision is unavailable.",
                409,
            )
        return question

    def _has_outdated_pending(self, connection, session_id) -> bool:
        """True when a waiting question points at a revision that is no longer served."""
        rows = connection.execute(
            """
            select questions.stable_key, versions.revision
            from session_questions assigned
            join math_question_versions versions on versions.id = assigned.question_version_id
            join math_questions questions on questions.id = versions.question_id
            where assigned.practice_session_id = %s and assigned.status = 'pending'
            """,
            (session_id,),
        ).fetchall()
        return any(
            (current := self.questions.get(row["stable_key"])) is None
            or current.revision != row["revision"]
            for row in rows
        )

    def _abandon(self, connection, session_id) -> None:
        connection.execute(
            """
            update practice_sessions set status = 'abandoned', abandoned_at = now()
            where id = %s and status = 'active'
            """,
            (session_id,),
        )

    def _bank_id(self, connection, bank_key: str):
        row = connection.execute(
            "select id from math_question_banks where bank_key = %s",
            (bank_key,),
        ).fetchone()
        if row is None:
            raise PracticeError(
                "question_bank_not_imported",
                "The question bank has not been imported into PostgreSQL.",
                503,
            )
        return row["id"]

    def _question_ids(self, connection, key: str, revision: int):
        row = connection.execute(
            """
            select questions.id as question_id, versions.id as question_version_id
            from math_questions questions
            join math_question_banks banks on banks.id = questions.bank_id
            join math_question_versions versions on versions.question_id = questions.id
            where banks.bank_key = %s
              and questions.stable_key = %s
              and versions.revision = %s
            """,
            (self._question(key).bank_key, key, revision),
        ).fetchone()
        if row is None:
            raise PracticeError(
                "question_revision_not_imported",
                "The selected question revision has not been imported into PostgreSQL.",
                503,
            )
        return row

    def _session(self, connection, session_id: str, *, lock: bool = False):
        query = """
            select * from practice_sessions
            where id = %s and student_id = %s
        """
        if lock:
            query += " for update"
        row = connection.execute(query, (session_id, self.learner_id)).fetchone()
        if row is None:
            raise PracticeError("session_not_found", "Practice session was not found.", 404)
        return row

    def _creation_response(self, session) -> dict:
        scope = session["scope"]
        return {
            "session_id": str(session["id"]),
            "status": session["status"],
            "question_count": session["requested_question_count"],
            "lesson_key": scope.get("lesson_key"),
            "unit_key": scope.get("unit_key"),
            "mode": scope.get("mode"),
            "development_drafts": self.development_drafts,
        }

    def _summary(self, connection, session) -> dict:
        counts = connection.execute(
            """
            select
                count(*)::integer as assigned_count,
                count(*) filter (where status <> 'pending')::integer as resolved_count,
                count(*) filter (where status = 'correct')::integer as correct_count,
                count(*) filter (where status = 'incorrect')::integer as incorrect_count,
                count(*) filter (where status = 'gave_up')::integer as gave_up_count
            from session_questions where practice_session_id = %s
            """,
            (session["id"],),
        ).fetchone()
        scope = session["scope"]
        return {
            "session_id": str(session["id"]),
            "status": session["status"],
            "question_count": session["requested_question_count"],
            "assigned_count": counts["assigned_count"],
            "resolved_count": counts["resolved_count"],
            "correct_count": counts["correct_count"],
            "incorrect_count": counts["incorrect_count"],
            "gave_up_count": counts["gave_up_count"],
            "lesson_key": scope.get("lesson_key"),
            "unit_key": scope.get("unit_key"),
            "mode": scope.get("mode"),
            "development_drafts": self.development_drafts,
        }

    def create_session(
        self,
        *,
        question_count: int = 5,
        difficulties: list[int] | None = None,
        outcomes: list[str] | None = None,
        ordered_question_keys: list[str] | None = None,
        context: dict[str, str | dict[str, str]] | None = None,
        idempotency_key: str | None = None,
    ) -> dict:
        if not self.questions:
            raise PracticeError(
                "no_published_questions", "No published questions are available.", 409
            )
        if idempotency_key is not None and not 1 <= len(idempotency_key) <= 200:
            raise PracticeError("invalid_idempotency_key", "Supply a non-empty idempotency key.")
        difficulties = sorted(set(difficulties or DIFFICULTY_LEVELS))
        outcomes = sorted(set(outcomes or []))
        if not difficulties or any(level not in DIFFICULTY_LEVELS for level in difficulties):
            raise PracticeError(
                "invalid_difficulties", "difficulties must contain levels 1 through 5."
            )
        ordered_question_keys = list(ordered_question_keys or [])
        if len(ordered_question_keys) != len(set(ordered_question_keys)):
            raise PracticeError("invalid_question_pool", "Question-pool keys must be unique.")
        pool_keys = set(ordered_question_keys)
        eligible = [
            question
            for question in self.questions.values()
            if question.difficulty in difficulties
            and (not outcomes or question.primary_outcome in outcomes)
            and (not pool_keys or question.stable_key in pool_keys)
        ]
        if pool_keys - set(self.questions):
            raise PracticeError(
                "question_pool_unavailable",
                "One or more configured question revisions are unavailable.",
                409,
            )
        maximum = min(40, len(eligible))
        if not 1 <= question_count <= maximum:
            raise PracticeError(
                "invalid_question_count", f"question_count must be between 1 and {maximum}."
            )
        session_bank_key = eligible[0].bank_key
        scope = {
            "difficulties": difficulties,
            "outcomes": outcomes,
            "question_keys": ordered_question_keys,
            **(context or {}),
            "engagement_preview": self.engagement_preview,
        }
        fingerprint = _fingerprint({"question_count": question_count, "scope": scope})
        with self._connect() as connection:
            self._set_identity(connection)
            if idempotency_key is not None:
                connection.execute(
                    "select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                    (f"{self.learner_id}:{idempotency_key}",),
                )
                existing = connection.execute(
                    """
                    select keys.request_fingerprint, sessions.*
                    from practice_session_idempotency_keys keys
                    join practice_sessions sessions on sessions.id = keys.practice_session_id
                    where keys.student_id = %s and keys.idempotency_key = %s
                    """,
                    (self.learner_id, idempotency_key),
                ).fetchone()
                if existing is not None:
                    if existing["request_fingerprint"] != fingerprint:
                        raise PracticeError(
                            "idempotency_key_reused",
                            "This idempotency key was already used for different session data.",
                            409,
                        )
                    return self._creation_response(existing)
            context_name = "lesson_key" if scope.get("lesson_key") else "unit_key"
            context_key = scope.get(context_name)
            if context_key:
                connection.execute(
                    "select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                    (f"{self.learner_id}:{context_name}:{context_key}",),
                )
                active = connection.execute(
                    """
                    select * from practice_sessions
                    where student_id = %s
                      and status = 'active'
                      and scope->>%s = %s
                    order by created_at desc
                    limit 1
                    """,
                    (self.learner_id, context_name, context_key),
                ).fetchone()
                if active is not None and self._has_outdated_pending(connection, active["id"]):
                    # The questions were revised since this practice began; start a fresh one.
                    self._abandon(connection, active["id"])
                    active = None
                if active is not None:
                    if idempotency_key is not None:
                        connection.execute(
                            """
                            insert into practice_session_idempotency_keys (
                                student_id, idempotency_key, practice_session_id,
                                request_fingerprint
                            ) values (%s, %s, %s, %s)
                            """,
                            (
                                self.learner_id,
                                idempotency_key,
                                active["id"],
                                fingerprint,
                            ),
                        )
                    return self._creation_response(active)
            if scope.get("mode") == "retry_review":
                remaining = self._daily_retry_capacity(connection)
                if question_count > remaining:
                    raise PracticeError(
                        "retry_daily_cap_reached",
                        "You have completed today's five spaced-review questions.",
                        409,
                    )
            if scope.get("course_key"):
                pin = connection.execute("""
                    select v.revision from course_enrolments e
                    join courses c on c.id=e.course_id
                    join course_versions v on v.id=e.course_version_id
                    where e.student_id=%s and c.course_key=%s and e.status='active'
                """, (self.learner_id, scope["course_key"])).fetchone()
                if pin is None or pin["revision"] != scope.get("course_revision"):
                    raise PracticeError("course_revision_update_required",
                                        "An administrator must update your course enrolment before starting new practice.", 409)
            session = connection.execute(
                """
                insert into practice_sessions (
                    student_id, bank_id, requested_question_count, scope
                ) values (%s, %s, %s, %s)
                returning *
                """,
                (
                    self.learner_id,
                    self._bank_id(connection, session_bank_key),
                    question_count,
                    Jsonb(scope),
                ),
            ).fetchone()
            if idempotency_key is not None:
                connection.execute(
                    """
                    insert into practice_session_idempotency_keys (
                        student_id, idempotency_key, practice_session_id, request_fingerprint
                    ) values (%s, %s, %s, %s)
                    """,
                    (self.learner_id, idempotency_key, session["id"], fingerprint),
                )
            return self._creation_response(session)

    def session_summary(self, session_id: str) -> dict:
        with self._connect() as connection:
            self._set_identity(connection)
            session = self._session(connection, session_id)
            summary = self._summary(connection, session)
            summary["questions"] = self._question_results(connection, session)
            return summary

    def _question_results(self, connection, session) -> list[dict]:
        """Every resolved question of the session, so a result screen opened after a reload lists them all."""
        rows = connection.execute(
            """
            select assigned.position, assigned.status::text as status,
                   assigned.incorrect_attempts, assigned.highest_hint_stage,
                   extract(epoch from (assigned.resolved_at - assigned.assigned_at))::float as seconds,
                   questions.stable_key, versions.title, versions.total_marks,
                   outcomes.code as outcome_code,
                   coalesce((
                       select max(attempts.marks_awarded) from attempts
                       where attempts.session_question_id = assigned.id
                   ), 0)::integer as marks_awarded
            from session_questions assigned
            join math_question_versions versions on versions.id = assigned.question_version_id
            join math_questions questions on questions.id = versions.question_id
            join syllabus_outcomes outcomes on outcomes.id = questions.primary_outcome_id
            where assigned.practice_session_id = %s and assigned.status <> 'pending'
            order by assigned.position
            """,
            (session["id"],),
        ).fetchall()
        return [
            {
                "position": row["position"],
                "stable_key": row["stable_key"],
                "title": row["title"],
                "outcome_code": row["outcome_code"],
                "status": row["status"],
                "marks_awarded": row["marks_awarded"],
                "marks_available": row["total_marks"],
                "incorrect_attempts": row["incorrect_attempts"],
                "highest_hint_stage": row["highest_hint_stage"],
                "seconds": max(0.0, row["seconds"] or 0.0),
            }
            for row in rows
        ]

    def _select(self, connection, session):
        assigned_rows = connection.execute(
            """
            select questions.stable_key, questions.difficulty
            from session_questions assigned
            join math_question_versions versions on versions.id = assigned.question_version_id
            join math_questions questions on questions.id = versions.question_id
            where assigned.practice_session_id = %s
            """,
            (session["id"],),
        ).fetchall()
        assigned = {row["stable_key"] for row in assigned_rows}
        difficulty_counts = dict.fromkeys(DIFFICULTY_LEVELS, 0)
        for row in assigned_rows:
            difficulty_counts[row["difficulty"]] += 1
        scope = session["scope"]
        candidates = [
            question
            for question in self.questions.values()
            if question.stable_key not in assigned
            and question.difficulty in scope["difficulties"]
            and (not scope["outcomes"] or question.primary_outcome in scope["outcomes"])
            and (not scope.get("question_keys") or question.stable_key in scope["question_keys"])
        ]
        if not candidates:
            return None
        if scope.get("question_keys"):
            by_key = {question.stable_key: question for question in candidates}
            selected = next(by_key[key] for key in scope["question_keys"] if key in by_key)
            return selected, scope.get("selection_reason", "configured_lesson_pool")
        # Only the candidates' progress: the learner's whole history grows with every question
        # they ever answered, and this runs for every question served.
        progress_rows = connection.execute(
            """
            select questions.stable_key, progress.state::text as state,
                   progress.last_attempted_at
            from question_progress progress
            join math_questions questions on questions.id = progress.question_id
            where progress.student_id = %s
              and questions.stable_key = any(%s)
            """,
            (self.learner_id, [question.stable_key for question in candidates]),
        ).fetchall()
        progress = {row["stable_key"]: row for row in progress_rows}
        ranked = []
        for question in candidates:
            state = progress.get(question.stable_key)
            if state is not None and state["state"] in {"queued_for_retry", "gave_up"}:
                priority, reason = 0, "required_retry"
            elif state is None:
                priority, reason = 1, "unseen"
            else:
                priority, reason = 2, "least_recently_attempted"
            last_attempt = state["last_attempted_at"] if state is not None else None
            ranked.append(
                (
                    priority,
                    difficulty_counts[question.difficulty],
                    last_attempt.isoformat() if last_attempt else "",
                    self.rng.random(),
                    question,
                    reason,
                )
            )
        _, _, _, _, question, reason = min(ranked, key=lambda item: item[:4])
        return question, reason

    def retry_question_keys(self, eligible_keys: list[str]) -> list[str]:
        return [
            assignment["served_key"]
            for assignment in self.retry_assignments(eligible_keys, [])
        ]

    def retry_assignments(
        self,
        eligible_keys: list[str],
        reserve_keys: list[str],
    ) -> list[dict[str, str]]:
        """Select at most five due reviews and safe same-skill reserve variants."""
        if not eligible_keys:
            return []
        with self._connect() as connection:
            self._set_identity(connection)
            remaining = self._daily_retry_capacity(connection)
            if remaining == 0:
                return []
            rows = connection.execute(
                """
                select questions.stable_key, progress.review_stage
                from question_progress progress
                join math_questions questions on questions.id = progress.question_id
                where progress.student_id = %s
                  and progress.state in ('queued_for_retry', 'gave_up')
                  and progress.due_at <= now()
                  and questions.stable_key = any(%s)
                order by progress.due_at, progress.last_attempted_at nulls first,
                         questions.stable_key
                limit %s
                """,
                (self.learner_id, eligible_keys, remaining),
            ).fetchall()
        reserved: set[str] = set()
        assignments: list[dict[str, str]] = []
        for row in rows:
            origin_key = row["stable_key"]
            origin = self.questions.get(origin_key)
            served_key = origin_key
            if row["review_stage"] >= 1 and origin is not None:
                variant = next(
                    (
                        self.questions[key]
                        for key in reserve_keys
                        if key in self.questions
                        and key not in reserved
                        and key != origin_key
                        and self.questions[key].primary_outcome == origin.primary_outcome
                        and self.questions[key].difficulty == origin.difficulty
                    ),
                    None,
                )
                if variant is not None:
                    served_key = variant.stable_key
                    reserved.add(served_key)
            assignments.append({"served_key": served_key, "origin_key": origin_key})
        return assignments

    def next_question(self, session_id: str) -> dict:
        with self._connect() as connection:
            self._set_identity(connection)
            session = self._session(connection, session_id, lock=True)
            pending = connection.execute(
                """
                select assigned.*, questions.stable_key, versions.revision
                from session_questions assigned
                join math_question_versions versions on versions.id = assigned.question_version_id
                join math_questions questions on questions.id = versions.question_id
                where assigned.practice_session_id = %s and assigned.status = 'pending'
                order by assigned.position limit 1
                """,
                (session["id"],),
            ).fetchone()
            if pending is None and session["status"] == "active":
                assigned_count = connection.execute(
                    "select count(*) from session_questions where practice_session_id = %s",
                    (session["id"],),
                ).fetchone()["count"]
                if assigned_count >= session["requested_question_count"]:
                    connection.execute(
                        """
                        update practice_sessions set status = 'completed', completed_at = now()
                        where id = %s
                        """,
                        (session["id"],),
                    )
                else:
                    candidate = self._select(connection, session)
                    if candidate is None:
                        connection.execute(
                            """
                            update practice_sessions set status = 'completed', completed_at = now()
                            where id = %s
                            """,
                            (session["id"],),
                        )
                    else:
                        question, reason = candidate
                        ids = self._question_ids(connection, question.stable_key, question.revision)
                        origin_key = session["scope"].get("retry_origins", {}).get(
                            question.stable_key
                        )
                        origin_id = None
                        if origin_key and origin_key != question.stable_key:
                            origin_question = self._question(origin_key)
                            origin_id = self._question_ids(
                                connection,
                                origin_question.stable_key,
                                origin_question.revision,
                            )["question_id"]
                        pending = connection.execute(
                            """
                            insert into session_questions (
                                practice_session_id, question_version_id, position,
                                status, selection_reason, retry_origin_question_id
                            ) values (%s, %s, %s, 'pending', %s, %s)
                            returning *, %s::text as stable_key, %s::integer as revision
                            """,
                            (
                                session["id"],
                                ids["question_version_id"],
                                assigned_count + 1,
                                reason,
                                origin_id,
                                question.stable_key,
                                question.revision,
                            ),
                        ).fetchone()
            current = self.questions.get(pending["stable_key"]) if pending is not None else None
            if pending is not None and (current is None or current.revision != pending["revision"]):
                self._abandon(connection, session["id"])
                connection.commit()  # keep the abandonment; the error below would roll it back
                raise PracticeError(
                    "practice_questions_updated",
                    "These questions were just updated. Start the practice again for the new version.",
                    409,
                )
            session = self._session(connection, session_id)
            summary = self._summary(connection, session)
            if pending is None:
                return {"status": "completed", "session": summary, "question": None}
            question = self._question(pending["stable_key"], pending["revision"])
            attempt_count = connection.execute(
                "select count(*) from attempts where session_question_id = %s",
                (pending["id"],),
            ).fetchone()["count"]
            return {
                "status": "active",
                "session": summary,
                "position": pending["position"],
                "selection_reason": pending["selection_reason"],
                "stage": session["scope"].get("stages", {}).get(question.stable_key),
                "attempt_count": attempt_count,
                "highest_hint_stage": pending["highest_hint_stage"],
                "solution_available": pending["incorrect_attempts"] >= 2,
                "unlocked_hints": unlocked_hints_for(
                    question, 0 if session["scope"].get("mode") == "checkpoint" else pending["highest_hint_stage"]
                ),
                "question": public_question(question),
            }

    def submit_attempt(
        self,
        *,
        session_id: str,
        stable_key: str,
        revision: int,
        answers: dict,
        idempotency_key: str,
    ) -> dict:
        if not isinstance(answers, dict):
            raise PracticeError("invalid_answers", "answers must be an object keyed by part position.")
        if not isinstance(idempotency_key, str) or not 1 <= len(idempotency_key) <= 200:
            raise PracticeError("invalid_idempotency_key", "Supply a non-empty idempotency key.")
        with self._connect() as connection:
            self._set_identity(connection)
            session = self._session(connection, session_id, lock=True)
            checkpoint = session["scope"].get("mode") == "checkpoint"
            existing = connection.execute(
                """
                select attempts.answers, attempts.result, assigned.practice_session_id,
                       questions.stable_key, versions.revision
                from attempts
                join session_questions assigned on assigned.id = attempts.session_question_id
                join math_question_versions versions on versions.id = attempts.question_version_id
                join math_questions questions on questions.id = versions.question_id
                where attempts.student_id = %s and attempts.idempotency_key = %s
                """,
                (self.learner_id, idempotency_key),
            ).fetchone()
            if existing is not None:
                if (
                    str(existing["practice_session_id"]) != session_id
                    or existing["stable_key"] != stable_key
                    or existing["revision"] != revision
                    or existing["answers"] != answers
                ):
                    raise PracticeError(
                        "idempotency_key_reused",
                        "This idempotency key was already used for different attempt data.",
                        409,
                    )
                return existing["result"]
            assignment = connection.execute(
                """
                select assigned.*, versions.revision, versions.id as question_version_id,
                       questions.id as question_id, questions.stable_key,
                       coalesce(assigned.retry_origin_question_id, questions.id)
                           as progress_question_id
                from session_questions assigned
                join math_question_versions versions on versions.id = assigned.question_version_id
                join math_questions questions on questions.id = versions.question_id
                where assigned.practice_session_id = %s
                  and questions.stable_key = %s
                  and assigned.status = 'pending'
                for update of assigned
                """,
                (session_id, stable_key),
            ).fetchone()
            if assignment is None or assignment["revision"] != revision:
                raise PracticeError(
                    "question_not_current",
                    "This question is not the current unresolved assignment.",
                    409,
                )
            question = self._question(stable_key, revision)
            attempt_number = connection.execute(
                "select count(*) from attempts where session_question_id = %s",
                (assignment["id"],),
            ).fetchone()["count"] + 1
            part_results = []
            marks_awarded = 0
            for part in question.parts:
                answer = str(answers.get(str(part.position), answers.get(part.position, "")))
                checked = check_answer(part.response, answer)
                if checked["correct"]:
                    marks_awarded += part.marks
                part_results.append(
                    {
                        "position": part.position,
                        "correct": checked["correct"],
                        "error": checked["error"],
                        "marks_awarded": part.marks if checked["correct"] else 0,
                        "marks_available": part.marks,
                    }
                )
            if (
                has_format_error(part_results)
                and assignment["uncounted_format_errors"] < MAX_UNCOUNTED_FORMAT_ERRORS
            ):
                # Not an attempt: incorrect_attempts, the solution lock, checkpoint
                # completion and progress stay unchanged. Past the limit it counts as
                # incorrect below, so the learner cannot be stuck on this question.
                connection.execute(
                    """
                    update session_questions
                    set uncounted_format_errors = uncounted_format_errors + 1
                    where id = %s
                    """,
                    (assignment["id"],),
                )
                return format_error_result(
                    question,
                    part_results,
                    counted_attempts=attempt_number - 1,
                    solution_available=(
                        not checkpoint and assignment["incorrect_attempts"] >= 2
                    ),
                )
            correct = all(result["correct"] for result in part_results)
            incorrect_attempts = assignment["incorrect_attempts"] + (0 if correct else 1)
            result = {
                "attempt_number": attempt_number,
                "correct": correct,
                "format_error": False,
                "parts": part_results,
                "marks_awarded": marks_awarded,
                "marks_available": question.total_marks,
                "question_finished": correct or checkpoint,
                "solution_available": (
                    False if checkpoint else not correct and incorrect_attempts >= 2
                ),
            }
            connection.execute(
                """
                insert into attempts (
                    student_id, session_question_id, question_version_id, attempt_number,
                    idempotency_key, answers, result, is_correct, marks_awarded
                ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    self.learner_id,
                    assignment["id"],
                    assignment["question_version_id"],
                    attempt_number,
                    idempotency_key,
                    Jsonb(answers),
                    Jsonb(result),
                    correct,
                    marks_awarded,
                ),
            )
            connection.execute(
                """
                update session_questions
                set status = %s, incorrect_attempts = %s,
                    resolved_at = case when %s then now() else null end,
                    uncounted_format_errors = 0
                where id = %s
                """,
                (
                    "correct" if correct else ("incorrect" if checkpoint else "pending"),
                    incorrect_attempts,
                    correct or checkpoint,
                    assignment["id"],
                ),
            )
            previous = connection.execute(
                """
                select interval_days, review_stage, review_streak
                from question_progress
                where student_id = %s and question_id = %s
                """,
                (self.learner_id, assignment["progress_question_id"]),
            ).fetchone()
            transition = transition_retry(
                mode=session["scope"].get("mode", "guided_practice"),
                correct=correct,
                incorrect_attempts=incorrect_attempts,
                highest_hint_stage=assignment["highest_hint_stage"],
                previous_interval_days=previous["interval_days"] if previous else None,
                previous_review_stage=previous["review_stage"] if previous else 0,
                previous_review_streak=previous["review_streak"] if previous else 0,
            )
            connection.execute(
                """
                insert into question_progress (
                    student_id, question_id, latest_question_version_id, state,
                    attempts_total, incorrect_total, correct_total, last_attempted_at,
                    due_at, interval_days, review_stage, review_streak, last_resolution
                ) values (%s, %s, %s, %s, 1, %s, %s, now(), %s, %s, %s, %s, %s)
                on conflict (student_id, question_id) do update set
                    latest_question_version_id = excluded.latest_question_version_id,
                    state = excluded.state,
                    attempts_total = question_progress.attempts_total + 1,
                    incorrect_total = question_progress.incorrect_total + excluded.incorrect_total,
                    correct_total = question_progress.correct_total + excluded.correct_total,
                    last_attempted_at = excluded.last_attempted_at,
                    due_at = excluded.due_at,
                    interval_days = excluded.interval_days,
                    review_stage = excluded.review_stage,
                    review_streak = excluded.review_streak,
                    last_resolution = excluded.last_resolution,
                    updated_at = now()
                """,
                (
                    self.learner_id,
                    assignment["progress_question_id"],
                    assignment["question_version_id"],
                    transition.state,
                    0 if correct else 1,
                    1 if correct else 0,
                    transition.due_at,
                    transition.interval_days,
                    transition.review_stage,
                    transition.review_streak,
                    transition.resolution,
                ),
            )
            return result

    def reveal_hint(self, session_id: str, stable_key: str, stage: int) -> dict:
        if stage not in {1, 2}:
            raise PracticeError("invalid_hint_stage", "Hint stage must be 1 or 2.")
        with self._connect() as connection:
            self._set_identity(connection)
            session = self._session(connection, session_id)
            if session["scope"].get("mode") == "checkpoint":
                raise PracticeError(
                    "checkpoint_support_locked",
                    "Hints are unavailable during a checkpoint.",
                    403,
                )
            assignment = connection.execute(
                """
                select assigned.*, versions.revision
                from session_questions assigned
                join math_question_versions versions on versions.id = assigned.question_version_id
                join math_questions questions on questions.id = versions.question_id
                where assigned.practice_session_id = %s
                  and questions.stable_key = %s
                  and assigned.status = 'pending'
                for update of assigned
                """,
                (session_id, stable_key),
            ).fetchone()
            if assignment is None:
                raise PracticeError("question_not_current", "This question is not current.", 409)
            if stage == 2 and assignment["highest_hint_stage"] < 1:
                raise PracticeError("hint_order", "Open hint 1 before hint 2.", 409)
            question = self._question(stable_key, assignment["revision"])
            connection.execute(
                """
                update session_questions
                set highest_hint_stage = greatest(highest_hint_stage, %s)
                where id = %s
                """,
                (stage, assignment["id"]),
            )
            return {
                "stage": stage,
                "parts": [
                    {
                        "position": part.position,
                        "content": [
                            block.model_dump(mode="json")
                            for block in next(h for h in part.hints if h.stage == stage).content
                        ],
                    }
                    for part in question.parts
                ],
            }

    def give_up(self, session_id: str, stable_key: str, *, solution_limit=None) -> dict:
        with self._connect() as connection:
            self._set_identity(connection)
            session = self._session(connection, session_id, lock=True)
            if session["scope"].get("mode") == "checkpoint":
                raise PracticeError(
                    "checkpoint_support_locked",
                    "Give up and solutions are unavailable during a checkpoint.",
                    403,
                )
            assignment = connection.execute(
                """
                select assigned.*, versions.revision,
                       versions.id as question_version_id, questions.id as question_id,
                       coalesce(assigned.retry_origin_question_id, questions.id)
                           as progress_question_id
                from session_questions assigned
                join math_question_versions versions on versions.id = assigned.question_version_id
                join math_questions questions on questions.id = versions.question_id
                where assigned.practice_session_id = %s
                  and questions.stable_key = %s
                  and assigned.status = 'pending'
                for update of assigned
                """,
                (session_id, stable_key),
            ).fetchone()
            if assignment is None:
                raise PracticeError("question_not_current", "This question is not current.", 409)
            if assignment["incorrect_attempts"] < 2:
                raise PracticeError(
                    "solution_locked", "The solution unlocks after two incorrect attempts.", 403
                )
            withheld_until = None
            if solution_limit is not None:
                # The free plan's weekly limit. _set_identity holds this learner's lock for the transaction, so
                # two give-ups at once cannot both take the last one. At the limit the question is still skipped
                # (it comes back in review), only the solution is withheld, and that skip does not count.
                used = worked_solutions_used(
                    connection, self.learner_id, solution_limit.since, solution_limit.until
                )
                if used >= solution_limit.limit:
                    withheld_until = solution_limit.until
            question = self._question(stable_key, assignment["revision"])
            connection.execute(
                """
                update session_questions set status = 'gave_up', resolved_at = now(), solution_shown = %s
                where id = %s
                """,
                (withheld_until is None, assignment["id"]),
            )
            transition = transition_retry(
                mode=session["scope"].get("mode", "guided_practice"),
                correct=False,
                gave_up=True,
            )
            connection.execute(
                """
                insert into question_progress (
                    student_id, question_id, latest_question_version_id, state,
                    due_at, interval_days, review_stage, review_streak, last_resolution
                ) values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                on conflict (student_id, question_id) do update set
                    latest_question_version_id = excluded.latest_question_version_id,
                    state = excluded.state,
                    due_at = excluded.due_at,
                    interval_days = excluded.interval_days,
                    review_stage = excluded.review_stage,
                    review_streak = excluded.review_streak,
                    last_resolution = excluded.last_resolution,
                    updated_at = now()
                """,
                (
                    self.learner_id,
                    assignment["progress_question_id"],
                    assignment["question_version_id"],
                    transition.state,
                    transition.due_at,
                    transition.interval_days,
                    transition.review_stage,
                    transition.review_streak,
                    transition.resolution,
                ),
            )
            if withheld_until is not None:
                return {"status": "gave_up", "solution": None, "solution_withheld_until": withheld_until}
            return {"status": "gave_up", "solution": solution_for(question)}
