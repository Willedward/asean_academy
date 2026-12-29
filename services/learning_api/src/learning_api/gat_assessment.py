"""PostgreSQL GAT assessment foundation; draft preview requires explicit server opt-in.

Not registered as a learner HTTP route. Publication, GAT access and endline eligibility
must be integrated before release. No norm bands or official test equivalence claims.
"""

from __future__ import annotations

from datetime import timedelta
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from question_bank.gat_models import GatForm, GatQuestion, digest

from .db import connect


class GatError(Exception):
    def __init__(self, code: str, message: str, status: int = 409):
        super().__init__(message)
        self.code, self.status = code, status


def score_items(items: list[dict], answers: dict[int, str]) -> dict:
    """Score pinned one-answer items; unanswered items contribute zero marks."""
    score = 0
    families: dict[str, dict] = {}
    for item in items:
        question = GatQuestion.model_validate(item["payload"])
        points = question.marks if answers.get(item["position"]) == question.correct_choice else 0
        score += points
        family = families.setdefault(
            question.family, {"family": question.family, "score": 0, "max_score": 0}
        )
        family["score"] += points
        family["max_score"] += question.marks
    maximum = sum(row["max_score"] for row in families.values())
    return {
        "score": score,
        "max_score": maximum,
        "percentage": round(100 * score / maximum, 2) if maximum else 0,
        "answered": len(answers),
        "unanswered": len(items) - len(answers),
        "families": [families[key] for key in sorted(families)],
    }


class GatAssessmentRepository:
    def __init__(self, database_url: str, *, allow_draft_preview: bool = False):
        self.database_url = database_url
        self.allow_draft_preview = allow_draft_preview

    def _connect(self):
        return connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        )

    def _preview(self):
        if not self.allow_draft_preview:
            raise GatError("gat_not_released", "GAT content is awaiting review and release.", 503)

    @staticmethod
    def _idempotency(key):
        if not isinstance(key, str) or not 1 <= len(key) <= 200 or not key.strip():
            raise GatError("gat_invalid_key", "Supply an idempotency key of 1–200 characters.", 422)

    @staticmethod
    def _owned(connection, learner_id, session_id):
        row = connection.execute(
            """select sessions.*, forms.payload as form_payload
            from gat_sessions sessions join gat_form_versions forms on forms.id = sessions.form_version_id
            where sessions.id = %s and sessions.student_id = %s for update of sessions""",
            (session_id, learner_id),
        ).fetchone()
        if row is None:
            raise GatError("gat_session_not_found", "The GAT session was not found.", 404)
        return row

    @staticmethod
    def _items(connection, form_version_id):
        return connection.execute(
            """select items.position, versions.payload
            from gat_form_items items join gat_question_versions versions on versions.id = items.question_version_id
            where items.form_version_id = %s order by items.position""",
            (form_version_id,),
        ).fetchall()

    def _public(self, connection, row):
        form = GatForm.model_validate(row["form_payload"])
        answers = {
            r["position"]: r
            for r in connection.execute(
                "select position,choice_key,saved_at from gat_responses where session_id = %s",
                (row["id"],),
            ).fetchall()
        }
        now = connection.execute("select clock_timestamp() as now").fetchone()["now"]
        items = []
        for item in self._items(connection, row["form_version_id"]):
            question = GatQuestion.model_validate(item["payload"])
            saved = answers.get(item["position"])
            items.append(
                {
                    "position": item["position"],
                    "question_key": question.stable_key,
                    "question_revision": question.revision,
                    "family": question.family,
                    "prompt": question.prompt,
                    "marks": question.marks,
                    "choices": [c.model_dump() for c in question.choices],
                    "saved_choice": saved["choice_key"] if saved else None,
                    "saved_at": saved["saved_at"].isoformat() if saved else None,
                }
            )
        return {
            "session_id": str(row["id"]),
            "subject": "GAT",
            "development_preview": True,
            "form_key": form.stable_key,
            "form_revision": form.revision,
            "purpose": row["purpose"],
            "title": form.title,
            "instructions": form.instructions,
            "status": row["status"],
            "started_at": row["started_at"].isoformat(),
            "deadline_at": row["deadline_at"].isoformat(),
            "server_time": now.isoformat(),
            "expired": now >= row["deadline_at"],
            "response_revision": row["response_revision"],
            "items": items,
            "result": row["result"],
        }

    def create_session(self, learner_id: str, form_key: str, idempotency_key: str) -> dict:
        self._preview()
        self._idempotency(idempotency_key)
        learner_id = str(UUID(learner_id))
        with self._connect() as connection:
            # Serialise starts, including starts with different keys, for one learner.
            connection.execute(
                "select pg_advisory_xact_lock(hashtextextended(%s, 55))", (learner_id,)
            )
            existing = connection.execute(
                """select keys.session_id, forms.stable_key
                from gat_session_keys keys join gat_sessions sessions on sessions.id = keys.session_id
                join gat_form_versions forms on forms.id = sessions.form_version_id
                where keys.student_id = %s and keys.idempotency_key = %s""",
                (learner_id, idempotency_key),
            ).fetchone()
            if existing:
                if existing["stable_key"] != form_key:
                    raise GatError(
                        "gat_idempotency_conflict", "The start key belongs to another form."
                    )
                return self._public(
                    connection, self._owned(connection, learner_id, existing["session_id"])
                )
            version = connection.execute(
                "select * from gat_form_versions where stable_key = %s and is_current", (form_key,)
            ).fetchone()
            if not version:
                raise GatError("gat_form_not_found", "The GAT form was not found.", 404)
            form = GatForm.model_validate(version["payload"])
            # Diagnostics are single-attempt per purpose; resume the pinned attempt
            # even if an import introduced a different current form revision.
            prior = connection.execute(
                """select id from gat_sessions where student_id = %s
                and purpose = %s and (purpose <> 'practice' or status = 'in_progress')
                order by started_at desc limit 1""",
                (learner_id, form.purpose),
            ).fetchone()
            if prior:
                row = self._owned(connection, learner_id, prior["id"])
                if row["form_payload"]["stable_key"] != form_key:
                    raise GatError(
                        "gat_session_exists", "Resume the existing session for this purpose."
                    )
            else:
                now = connection.execute("select clock_timestamp() as now").fetchone()["now"]
                session_id = connection.execute(
                    """insert into gat_sessions(student_id,form_version_id,purpose,started_at,deadline_at)
                    values(%s,%s,%s,%s,%s) returning id""",
                    (
                        learner_id,
                        version["id"],
                        form.purpose,
                        now,
                        now + timedelta(seconds=form.duration_seconds),
                    ),
                ).fetchone()["id"]
                row = self._owned(connection, learner_id, session_id)
            connection.execute(
                "insert into gat_session_keys(student_id,idempotency_key,session_id) values(%s,%s,%s)",
                (learner_id, idempotency_key, row["id"]),
            )
            return self._public(connection, row)

    def session(self, learner_id: str, session_id: str) -> dict:
        self._preview()
        with self._connect() as connection:
            return self._public(
                connection, self._owned(connection, UUID(learner_id), UUID(session_id))
            )

    def save(
        self,
        learner_id: str,
        session_id: str,
        *,
        position: int,
        choice: str,
        expected_revision: int,
        idempotency_key: str,
    ) -> dict:
        self._preview()
        self._idempotency(idempotency_key)
        if (
            type(position) is not int
            or position < 1
            or type(expected_revision) is not int
            or expected_revision < 0
        ):
            raise GatError(
                "gat_invalid_response", "Supply a positive position and nonnegative revision.", 422
            )
        request_hash = digest(
            {"position": position, "choice": choice, "expected_revision": expected_revision}
        )
        with self._connect() as connection:
            row = self._owned(connection, UUID(learner_id), UUID(session_id))
            replay = connection.execute(
                "select * from gat_save_keys where session_id = %s and idempotency_key = %s",
                (row["id"], idempotency_key),
            ).fetchone()
            if replay:
                if replay["request_sha256"] != request_hash:
                    raise GatError(
                        "gat_idempotency_conflict", "The save key was reused with different input."
                    )
                return replay["receipt"]
            if row["status"] != "in_progress":
                raise GatError("gat_session_submitted", "This session has already been submitted.")
            now = connection.execute("select clock_timestamp() as now").fetchone()["now"]
            if now >= row["deadline_at"]:
                raise GatError("gat_session_expired", "Time has ended. Submit your saved answers.")
            if row["response_revision"] != expected_revision:
                raise GatError(
                    "gat_response_conflict",
                    "Answers changed on another device. Reload before saving.",
                )
            items = self._items(connection, row["form_version_id"])
            item = next((i for i in items if i["position"] == position), None)
            if item is None or choice not in {c["key"] for c in item["payload"]["choices"]}:
                raise GatError(
                    "gat_invalid_response", "Select an available choice for this item.", 422
                )
            connection.execute(
                """insert into gat_responses(session_id,position,choice_key,saved_at) values(%s,%s,%s,%s)
                on conflict(session_id,position) do update set choice_key=excluded.choice_key,saved_at=excluded.saved_at""",
                (row["id"], position, choice, now),
            )
            connection.execute(
                "update gat_sessions set response_revision=response_revision+1 where id=%s",
                (row["id"],),
            )
            receipt = {
                "session_id": str(row["id"]),
                "position": position,
                "saved": True,
                "saved_at": now.isoformat(),
                "response_revision": expected_revision + 1,
            }
            connection.execute(
                "insert into gat_save_keys(session_id,idempotency_key,request_sha256,receipt) values(%s,%s,%s,%s)",
                (row["id"], idempotency_key, request_hash, Jsonb(receipt)),
            )
            return receipt

    def submit(self, learner_id: str, session_id: str) -> dict:
        self._preview()
        with self._connect() as connection:
            row = self._owned(connection, UUID(learner_id), UUID(session_id))
            if row["result"] is not None:
                return row["result"]
            now = connection.execute("select clock_timestamp() as now").fetchone()["now"]
            answers = {
                r["position"]: r["choice_key"]
                for r in connection.execute(
                    "select position,choice_key from gat_responses where session_id=%s",
                    (row["id"],),
                ).fetchall()
            }
            score = score_items(self._items(connection, row["form_version_id"]), answers)
            result = {
                "session_id": str(row["id"]),
                "purpose": row["purpose"],
                "form_key": row["form_payload"]["stable_key"],
                "form_revision": row["form_payload"]["revision"],
                "submitted_at": now.isoformat(),
                "timed_out": now >= row["deadline_at"],
                "development_preview": True,
                **score,
            }
            connection.execute(
                "update gat_sessions set status='submitted',submitted_at=%s,result=%s where id=%s",
                (now, Jsonb(result), row["id"]),
            )
            return result

    def progress(self, learner_id: str) -> dict:
        self._preview()
        with self._connect() as connection:
            rows = connection.execute(
                """select id,purpose,status,started_at,deadline_at,result
                from gat_sessions where student_id=%s order by started_at,id""",
                (UUID(learner_id),),
            ).fetchall()
        return {
            "subject": "GAT",
            "development_preview": True,
            "sessions": [
                {
                    "session_id": str(r["id"]),
                    "purpose": r["purpose"],
                    "status": r["status"],
                    "started_at": r["started_at"].isoformat(),
                    "deadline_at": r["deadline_at"].isoformat(),
                    "result": r["result"],
                }
                for r in rows
            ],
        }
