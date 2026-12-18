"""GAT for enrolled learners: rotating timed sets and untimed practice, on published content.

The server picks the set, holds the deadline and marks. Nothing returned during a test says
which answer is right, what type a question is, or which question of the bank it is. A timed
result has a total and a score by type only, so a set stays fair to take again.
"""

from __future__ import annotations

from contextlib import contextmanager
from datetime import timedelta
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from question_bank.gat_models import digest

from .db import connect
from .gat_assessment import GatError

PRACTICE_SESSION_SIZE = 10
HISTORY_LIMIT = 50


def _require_key(key: str) -> None:
    if not isinstance(key, str) or not 1 <= len(key) <= 200 or not key.strip():
        raise GatError("gat_invalid_key", "Supply an idempotency key of 1–200 characters.", 422)


def _picture_url(kind: str, session_id, sha256: str) -> str:
    return f"/api/v1/content-assets/{kind}/{session_id}/{sha256}"


def _public_question(payload: dict, kind: str, session_id) -> dict:
    """What a learner may see before answering. Built up from nothing, never filtered down."""

    picture = payload.get("picture")
    return {
        "prompt": payload["prompt"],
        "marks": payload["marks"],
        "picture": {
            "url": _picture_url(kind, session_id, picture["sha256"]),
            "alt_text": picture["alt_text"],
        }
        if picture
        else None,
        "choices": [
            {
                "key": choice["key"],
                "text": choice["text"],
                "picture_url": _picture_url(kind, session_id, choice["picture"]["sha256"])
                if choice.get("picture")
                else None,
            }
            for choice in payload["choices"]
        ],
    }


class GatLearningRepository:
    def __init__(self, database_url: str):
        self.database_url = database_url

    @contextmanager
    def _connect(self):
        with connect(
            self.database_url, connect_timeout=10, prepare_threshold=None, row_factory=dict_row
        ) as connection:
            yield connection

    @staticmethod
    def _lock(connection, learner_id) -> None:
        connection.execute(
            "select pg_advisory_xact_lock(hashtextextended(%s, 64))", (str(learner_id),)
        )

    @staticmethod
    def _now(connection):
        return connection.execute("select clock_timestamp() as now").fetchone()["now"]

    # ---------------------------------------------------------------- what is on offer

    @staticmethod
    def _sets(connection, learner_id) -> list[dict]:
        """Published sets in the order this learner meets them: least taken, then rotation."""

        return connection.execute(
            """select sets.id, sets.stable_key, sets.rotation, sets.duration_seconds,
                      sets.payload->>'title' as title,
                      (select count(*) from gat_bank_set_items items
                       where items.set_version_id = sets.id)::integer as question_count,
                      (select count(*) from gat_test_sessions taken
                       where taken.student_id = %s and taken.set_key = sets.stable_key)::integer
                          as attempts
               from gat_bank_set_versions sets
               where sets.pool = 'test' and sets.status = 'published' and sets.is_current
               order by attempts, sets.rotation""",
            (learner_id,),
        ).fetchall()

    def availability(self, learner_id: str) -> dict:
        learner = UUID(learner_id)
        with self._connect() as connection:
            sets = self._sets(connection, learner)
            types = connection.execute(
                """select questions.type_key, min(questions.type_name) as name,
                          count(*)::integer as question_count
                   from gat_bank_question_versions questions
                   where questions.pool = 'practice' and questions.status = 'published'
                     and questions.is_current
                   group by questions.type_key order by name""",
            ).fetchall()
            open_test = connection.execute(
                "select id from gat_test_sessions where student_id=%s and status='in_progress'",
                (learner,),
            ).fetchone()
        next_set = sets[0] if sets else None
        return {
            # Practice alone does not open GAT: the beta promises a test.
            "available": bool(sets) or open_test is not None,
            "open_session_id": str(open_test["id"]) if open_test else None,
            "sets_total": len(sets),
            "sets_taken": sum(item["attempts"] > 0 for item in sets),
            "next_set": {
                "title": next_set["title"],
                "question_count": next_set["question_count"],
                "duration_seconds": next_set["duration_seconds"],
                "is_retake": next_set["attempts"] > 0,
            }
            if next_set
            else None,
            "practice_types": [dict(row) for row in types],
        }

    # ---------------------------------------------------------------- timed sets

    @staticmethod
    def _owned(connection, learner_id, session_id, *, lock: bool = True) -> dict:
        row = connection.execute(
            """select sessions.*, sets.payload as set_payload
               from gat_test_sessions sessions
               join gat_bank_set_versions sets on sets.id = sessions.set_version_id
               where sessions.id = %s and sessions.student_id = %s"""
            + (" for update of sessions" if lock else ""),
            (session_id, learner_id),
        ).fetchone()
        if row is None:
            raise GatError("gat_session_not_found", "The GAT session was not found.", 404)
        return row

    @staticmethod
    def _items(connection, set_version_id) -> list[dict]:
        return connection.execute(
            """select items.position, questions.payload, questions.type_key, questions.type_name
               from gat_bank_set_items items
               join gat_bank_question_versions questions on questions.id = items.question_version_id
               where items.set_version_id = %s order by items.position""",
            (set_version_id,),
        ).fetchall()

    def _public(self, connection, row) -> dict:
        saved = {
            item["position"]: item["choice_key"]
            for item in connection.execute(
                "select position, choice_key from gat_test_responses where session_id = %s",
                (row["id"],),
            ).fetchall()
        }
        now = self._now(connection)
        running = row["status"] == "in_progress"
        return {
            "session_id": str(row["id"]),
            "title": row["set_payload"]["title"],
            "instructions": row["set_payload"]["instructions"],
            "is_retake": row["attempt_number"] > 1,
            "status": row["status"],
            "started_at": row["started_at"],
            "deadline_at": row["deadline_at"],
            "server_time": now,
            "expired": now >= row["deadline_at"],
            "response_revision": row["response_revision"],
            # The questions are for taking the test, not for studying it afterwards.
            "items": [
                {
                    "position": item["position"],
                    **_public_question(item["payload"], "gat_test", row["id"]),
                    "saved_choice": saved.get(item["position"]),
                }
                for item in self._items(connection, row["set_version_id"])
            ]
            if running
            else [],
            "result": row["result"],
        }

    def start_test(self, learner_id: str, idempotency_key: str) -> dict:
        """Resume the open test, or start the next set for this learner."""

        _require_key(idempotency_key)
        learner = UUID(learner_id)
        with self._connect() as connection:
            self._lock(connection, learner)
            known = connection.execute(
                """select session_id as id from gat_test_session_keys
                   where student_id = %s and idempotency_key = %s""",
                (learner, idempotency_key),
            ).fetchone()
            if known:
                return self._public(connection, self._owned(connection, learner, known["id"]))
            chosen = connection.execute(
                "select id from gat_test_sessions where student_id = %s and status = 'in_progress'",
                (learner,),
            ).fetchone()
            if chosen is None:
                sets = self._sets(connection, learner)
                if not sets:
                    raise GatError("gat_no_test", "There is no GAT test to take yet.", 409)
                now = self._now(connection)
                chosen = connection.execute(
                    """insert into gat_test_sessions
                           (student_id,set_version_id,set_key,attempt_number,started_at,deadline_at)
                       values(%s,%s,%s,%s,%s,%s) returning id""",
                    (
                        learner,
                        sets[0]["id"],
                        sets[0]["stable_key"],
                        sets[0]["attempts"] + 1,
                        now,
                        now + timedelta(seconds=sets[0]["duration_seconds"]),
                    ),
                ).fetchone()
            connection.execute(
                """insert into gat_test_session_keys(student_id,idempotency_key,session_id)
                   values(%s,%s,%s)""",
                (learner, idempotency_key, chosen["id"]),
            )
            return self._public(connection, self._owned(connection, learner, chosen["id"]))

    def test_session(self, learner_id: str, session_id: str) -> dict:
        with self._connect() as connection:
            row = self._owned(connection, UUID(learner_id), UUID(session_id))
            return self._public(connection, row)

    def save_answer(
        self,
        learner_id: str,
        session_id: str,
        *,
        position: int,
        choice: str,
        expected_revision: int,
        idempotency_key: str,
    ) -> dict:
        _require_key(idempotency_key)
        request = digest(
            {"position": position, "choice": choice, "expected_revision": expected_revision}
        )
        with self._connect() as connection:
            row = self._owned(connection, UUID(learner_id), UUID(session_id))
            replay = connection.execute(
                """select request_sha256, receipt from gat_test_save_keys
                   where session_id = %s and idempotency_key = %s""",
                (row["id"], idempotency_key),
            ).fetchone()
            if replay:
                if replay["request_sha256"] != request:
                    raise GatError(
                        "gat_idempotency_conflict", "The save key was reused with different input."
                    )
                return replay["receipt"]
            if row["status"] != "in_progress":
                raise GatError("gat_session_submitted", "This test has already been handed in.")
            now = self._now(connection)
            if now >= row["deadline_at"]:
                raise GatError("gat_session_expired", "Time has ended. Hand in your saved answers.")
            if row["response_revision"] != expected_revision:
                raise GatError(
                    "gat_response_conflict",
                    "Answers changed on another device. Reload before saving.",
                )
            item = next(
                (
                    item
                    for item in self._items(connection, row["set_version_id"])
                    if item["position"] == position
                ),
                None,
            )
            if item is None or choice not in {c["key"] for c in item["payload"]["choices"]}:
                raise GatError(
                    "gat_invalid_response", "Select an available choice for this question.", 422
                )
            connection.execute(
                """insert into gat_test_responses(session_id,position,choice_key,saved_at)
                   values(%s,%s,%s,%s) on conflict(session_id,position)
                   do update set choice_key = excluded.choice_key, saved_at = excluded.saved_at""",
                (row["id"], position, choice, now),
            )
            connection.execute(
                "update gat_test_sessions set response_revision = response_revision + 1 where id = %s",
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
                """insert into gat_test_save_keys(session_id,idempotency_key,request_sha256,receipt)
                   values(%s,%s,%s,%s)""",
                (row["id"], idempotency_key, request, Jsonb(receipt)),
            )
            return receipt

    def submit_test(self, learner_id: str, session_id: str) -> dict:
        with self._connect() as connection:
            row = self._owned(connection, UUID(learner_id), UUID(session_id))
            if row["result"] is not None:
                return row["result"]
            now = self._now(connection)
            answers = {
                item["position"]: item["choice_key"]
                for item in connection.execute(
                    "select position, choice_key from gat_test_responses where session_id = %s",
                    (row["id"],),
                ).fetchall()
            }
            result = {
                "session_id": str(row["id"]),
                "title": row["set_payload"]["title"],
                "is_retake": row["attempt_number"] > 1,
                "submitted_at": now.isoformat(),
                "timed_out": now >= row["deadline_at"],
                **score_by_type(self._items(connection, row["set_version_id"]), answers),
            }
            connection.execute(
                """update gat_test_sessions set status = 'submitted', submitted_at = %s, result = %s
                   where id = %s""",
                (now, Jsonb(result), row["id"]),
            )
            return result

    def history(self, learner_id: str) -> dict:
        with self._connect() as connection:
            rows = connection.execute(
                """select sessions.id, sessions.status, sessions.attempt_number,
                          sessions.started_at, sessions.deadline_at, sessions.result,
                          sets.payload->>'title' as title
                   from gat_test_sessions sessions
                   join gat_bank_set_versions sets on sets.id = sessions.set_version_id
                   where sessions.student_id = %s
                   order by sessions.started_at desc, sessions.id limit %s""",
                (UUID(learner_id), HISTORY_LIMIT),
            ).fetchall()
        return {
            "sessions": [
                {
                    "session_id": str(row["id"]),
                    "title": row["title"],
                    "is_retake": row["attempt_number"] > 1,
                    "status": row["status"],
                    "started_at": row["started_at"],
                    "deadline_at": row["deadline_at"],
                    "result": row["result"],
                }
                for row in rows
            ]
        }

    # ---------------------------------------------------------------- practice

    @staticmethod
    def _owned_practice(connection, learner_id, session_id) -> dict:
        row = connection.execute(
            "select * from gat_practice_sessions where id = %s and student_id = %s for update",
            (session_id, learner_id),
        ).fetchone()
        if row is None:
            raise GatError("gat_session_not_found", "The GAT session was not found.", 404)
        return row

    def _public_practice(self, connection, row) -> dict:
        items = connection.execute(
            """select items.position, items.choice_key, items.is_correct, questions.payload
               from gat_practice_items items
               join gat_bank_question_versions questions on questions.id = items.question_version_id
               where items.session_id = %s order by items.position""",
            (row["id"],),
        ).fetchall()
        return {
            "session_id": str(row["id"]),
            "type_key": row["type_key"],
            "type_name": row["type_name"],
            "status": row["status"],
            "started_at": row["started_at"],
            "completed_at": row["completed_at"],
            "correct_count": sum(bool(item["is_correct"]) for item in items),
            "items": [
                {
                    "position": item["position"],
                    **_public_question(item["payload"], "gat_practice", row["id"]),
                    "feedback": self._feedback(item) if item["choice_key"] else None,
                }
                for item in items
            ],
        }

    @staticmethod
    def _feedback(item) -> dict:
        """Only ever called for an answered practice question."""

        return {
            "choice": item["choice_key"],
            "correct": item["is_correct"],
            "correct_choice": item["payload"]["correct_choice"],
            "explanation": item["payload"]["explanation"],
        }

    def start_practice(self, learner_id: str, type_key: str, idempotency_key: str) -> dict:
        """Resume this type's open practice, or start one with the least recently seen questions."""

        _require_key(idempotency_key)
        learner = UUID(learner_id)
        with self._connect() as connection:
            self._lock(connection, learner)
            known = connection.execute(
                """select sessions.* from gat_practice_session_keys keys
                   join gat_practice_sessions sessions on sessions.id = keys.session_id
                   where keys.student_id = %s and keys.idempotency_key = %s""",
                (learner, idempotency_key),
            ).fetchone()
            if known:
                if known["type_key"] != type_key:
                    raise GatError(
                        "gat_idempotency_conflict", "The start key belongs to another type."
                    )
                return self._public_practice(connection, known)
            row = connection.execute(
                """select * from gat_practice_sessions
                   where student_id = %s and type_key = %s and status = 'in_progress'""",
                (learner, type_key),
            ).fetchone()
            if row is None:
                questions = connection.execute(
                    """select questions.id, questions.type_name
                       from gat_bank_question_versions questions
                       left join lateral (
                           select max(items.answered_at) as seen_at
                           from gat_practice_items items
                           join gat_practice_sessions sessions on sessions.id = items.session_id
                           join gat_bank_question_versions seen on seen.id = items.question_version_id
                           where sessions.student_id = %s and seen.stable_key = questions.stable_key
                       ) history on true
                       where questions.pool = 'practice' and questions.status = 'published'
                         and questions.is_current and questions.type_key = %s
                       order by history.seen_at nulls first, md5(%s || questions.id::text)
                       limit %s""",
                    (learner, type_key, str(learner), PRACTICE_SESSION_SIZE),
                ).fetchall()
                if not questions:
                    raise GatError("gat_type_not_found", "There is no practice for this type.", 404)
                row = connection.execute(
                    """insert into gat_practice_sessions(student_id,type_key,type_name)
                       values(%s,%s,%s) returning *""",
                    (learner, type_key, questions[0]["type_name"]),
                ).fetchone()
                for position, question in enumerate(questions, 1):
                    connection.execute(
                        """insert into gat_practice_items(session_id,position,question_version_id)
                           values(%s,%s,%s)""",
                        (row["id"], position, question["id"]),
                    )
            connection.execute(
                """insert into gat_practice_session_keys(student_id,idempotency_key,session_id)
                   values(%s,%s,%s)""",
                (learner, idempotency_key, row["id"]),
            )
            return self._public_practice(connection, row)

    def practice_session(self, learner_id: str, session_id: str) -> dict:
        with self._connect() as connection:
            row = self._owned_practice(connection, UUID(learner_id), UUID(session_id))
            return self._public_practice(connection, row)

    def answer_practice(
        self, learner_id: str, session_id: str, *, position: int, choice: str
    ) -> dict:
        """One final answer per question. Sending the same answer again returns the same marking."""

        with self._connect() as connection:
            row = self._owned_practice(connection, UUID(learner_id), UUID(session_id))
            item = connection.execute(
                """select items.position, items.choice_key, items.is_correct, questions.payload
                   from gat_practice_items items
                   join gat_bank_question_versions questions
                     on questions.id = items.question_version_id
                   where items.session_id = %s and items.position = %s""",
                (row["id"], position),
            ).fetchone()
            if item is None or choice not in {c["key"] for c in item["payload"]["choices"]}:
                raise GatError(
                    "gat_invalid_response", "Select an available choice for this question.", 422
                )
            if item["choice_key"] and item["choice_key"] != choice:
                raise GatError("gat_answer_final", "This question has already been answered.")
            if not item["choice_key"]:
                item["choice_key"] = choice
                item["is_correct"] = choice == item["payload"]["correct_choice"]
                connection.execute(
                    """update gat_practice_items
                       set choice_key = %s, is_correct = %s, answered_at = clock_timestamp()
                       where session_id = %s and position = %s""",
                    (choice, item["is_correct"], row["id"], position),
                )
                connection.execute(
                    """update gat_practice_sessions
                       set status = 'completed', completed_at = clock_timestamp()
                       where id = %s and status = 'in_progress' and not exists (
                           select 1 from gat_practice_items
                           where session_id = %s and choice_key is null)""",
                    (row["id"], row["id"]),
                )
                row = self._owned_practice(connection, UUID(learner_id), UUID(session_id))
            return {
                "session_id": str(row["id"]),
                "position": position,
                "status": row["status"],
                "feedback": self._feedback(item),
            }

    # ---------------------------------------------------------------- pictures

    def picture(self, learner_id: str, kind: str, session_id: str, sha256: str) -> str | None:
        """A picture of a question this learner is answering, or None."""

        source = {
            "gat_test": """select items.question_version_id from gat_test_sessions sessions
                join gat_bank_set_items items on items.set_version_id = sessions.set_version_id
                where sessions.id = %s and sessions.student_id = %s
                  and sessions.status = 'in_progress'""",
            "gat_practice": """select items.question_version_id from gat_practice_sessions sessions
                join gat_practice_items items on items.session_id = sessions.id
                where sessions.id = %s and sessions.student_id = %s""",
        }[kind]
        with self._connect() as connection:
            row = connection.execute(
                f"""select svg from gat_bank_assets where content_sha256 = %s
                    and question_version_id in ({source}) limit 1""",
                (sha256, UUID(session_id), UUID(learner_id)),
            ).fetchone()
        return row["svg"] if row else None


# A type score over one or two questions would tell the learner which answers were right.
MIN_TYPE_QUESTIONS = 3
MIXED_TYPE = {"type_key": "gat-mixed", "name": "Other puzzle types"}


def _fold_small_types(rows: list[dict]) -> list[dict]:
    """Combine types with too few questions into one row, so no row gives an answer away.

    The combined row also needs enough questions: with one small type left over, the total
    minus the other rows would still reveal it, so the next smallest type joins it.
    """

    rows = sorted(rows, key=lambda row: (row["questions"], row["type_key"]))
    small = [row for row in rows if row["questions"] < MIN_TYPE_QUESTIONS]
    kept = rows[len(small) :]
    while small and kept and sum(row["questions"] for row in small) < MIN_TYPE_QUESTIONS:
        small.append(kept.pop(0))
    if sum(row["questions"] for row in small + kept) < MIN_TYPE_QUESTIONS:
        return []  # A form this short gets a total only.
    if small:
        kept.append(
            {
                **MIXED_TYPE,
                "score": sum(row["score"] for row in small),
                "max_score": sum(row["max_score"] for row in small),
                "questions": sum(row["questions"] for row in small),
            }
        )
    kept.sort(key=lambda row: (row["type_key"] == MIXED_TYPE["type_key"], row["name"]))
    return [{key: value for key, value in row.items() if key != "questions"} for row in kept]


def score_by_type(items: list[dict], answers: dict[int, str]) -> dict:
    """Unanswered and wrong score nothing; there is no negative marking."""

    types: dict[str, dict] = {}
    for item in items:
        question = item["payload"]
        row = types.setdefault(
            item["type_key"],
            {
                "type_key": item["type_key"],
                "name": item["type_name"],
                "score": 0,
                "max_score": 0,
                "questions": 0,
            },
        )
        row["questions"] += 1
        row["max_score"] += question["marks"]
        if answers.get(item["position"]) == question["correct_choice"]:
            row["score"] += question["marks"]
    score = sum(row["score"] for row in types.values())
    maximum = sum(row["max_score"] for row in types.values())
    return {
        "score": score,
        "max_score": maximum,
        "percentage": round(100 * score / maximum, 2) if maximum else 0,
        "answered": len(answers),
        "unanswered": len(items) - len(answers),
        "types": _fold_small_types(list(types.values())),
    }
