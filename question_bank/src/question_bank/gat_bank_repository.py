"""Import the GAT bank and check the recorded human decisions before anything is live.

The authored status in Git asks for a release. It only takes effect when the same database
holds the approvals and the publication request for exactly that revision.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime
from typing import Literal

from psycopg.rows import tuple_row
from psycopg.types.json import Jsonb

from .gat_bank import (
    QUESTION_KIND,
    SET_KIND,
    GatBank,
    GatBankError,
    GatBankSet,
    GatBankSource,
    bank_question_hash,
    bank_question_identity,
    bank_set_hash,
    question_fingerprint,
    set_fingerprint,
)

DIMENSIONS = ("gat", "editorial")
# (kind, stable key, fingerprint, dimension) -> (decision, recorded at); latest decision only.
Decisions = Mapping[tuple[str, str, str, str], tuple[str, datetime]]
# (kind, stable key, fingerprint) -> (action, requested at); latest request only.
Requests = Mapping[tuple[str, str, str], tuple[str, datetime]]


def release_blockers(
    item_set: GatBankSet, bank: GatBank, decisions: Decisions, requests: Requests
) -> list[str]:
    """Why the authored published or retired status must not take effect."""

    request = requests.get((SET_KIND, item_set.stable_key, set_fingerprint(item_set, bank)))
    if item_set.status == "retired":
        if request is None or request[0] != "retire":
            return [f"{item_set.stable_key} has no retire request"]
        return []  # Withdrawing content never waits for approvals.
    blockers, latest = _approvals(item_set, bank, decisions)
    if request is None or request[0] != "publish":
        blockers.append(f"{item_set.stable_key} has no publish request")
    elif latest is not None and request[1] <= latest:
        blockers.append(f"{item_set.stable_key} was reviewed again after its publish request")
    return blockers


def _approvals(item_set, bank, decisions):
    targets = [(SET_KIND, item_set.stable_key, set_fingerprint(item_set, bank))]
    for item in item_set.items:
        question = bank.by_key[item.question_key]
        targets.append(
            (
                QUESTION_KIND,
                question.stable_key,
                question_fingerprint(question, bank.type_names[question.type_key]),
            )
        )
    blockers, latest = [], None
    for target in targets:
        for dimension in DIMENSIONS:
            found = decisions.get((*target, dimension))
            if found is None or found[0] != "approved":
                label = "GAT" if dimension == "gat" else "editorial"
                blockers.append(f"{target[1]} needs {label} approval")
            else:
                latest = found[1] if latest is None else max(latest, found[1])
    return blockers, latest


class GatBankImporter:
    def __init__(self, connection):
        self.connection = connection

    def _evidence(self, cursor) -> tuple[Decisions, Requests]:
        cursor.execute(
            """select distinct on (item_kind, stable_key, review_fingerprint, dimension)
                      item_kind, stable_key, review_fingerprint, dimension, decision, created_at
               from content_review_records where item_kind in ('gat_question', 'gat_set')
               order by item_kind, stable_key, review_fingerprint, dimension,
                        created_at desc, id desc"""
        )
        decisions = {tuple(row[:4]): (row[4], row[5]) for row in cursor.fetchall()}
        cursor.execute(
            """select distinct on (item_kind, stable_key, review_fingerprint)
                      item_kind, stable_key, review_fingerprint, action, created_at
               from content_lifecycle_requests where item_kind = 'gat_set'
               order by item_kind, stable_key, review_fingerprint, created_at desc, id desc"""
        )
        requests = {tuple(row[:3]): (row[3], row[4]) for row in cursor.fetchall()}
        return decisions, requests

    def import_all(
        self, source: GatBankSource, *, missing_evidence: Literal["refuse", "keep_draft"] = "refuse"
    ) -> dict:
        """Atomic full snapshot. Content left out loses its current pointer and stays pinned."""

        bank = GatBank.model_validate(source.bank.model_dump(mode="json"))
        questions, names = bank.by_key, bank.type_names
        with (
            self.connection.transaction(),
            self.connection.cursor(row_factory=tuple_row) as cursor,
        ):
            cursor.execute("select pg_advisory_xact_lock(20261204, 64)")
            statuses = self._allowed_statuses(cursor, bank, missing_evidence)
            self._refuse_pool_moves(cursor, bank)
            # Pointers move after the checks, so a refused import changes nothing.
            cursor.execute(
                "update gat_bank_question_versions set is_current = false where is_current"
            )
            cursor.execute("update gat_bank_set_versions set is_current = false where is_current")
            question_ids = {}
            for question in bank.questions:
                payload = question.model_dump(mode="json")
                payload.pop("status")
                question_ids[question.stable_key] = self._upsert(
                    cursor,
                    "gat_bank_question_versions",
                    question,
                    statuses[bank.set_of(question.stable_key).stable_key],
                    {
                        "pool": question.pool,
                        "type_key": question.type_key,
                        "type_name": names[question.type_key],
                        "content_sha256": bank_question_hash(question),
                        "review_fingerprint": question_fingerprint(
                            question, names[question.type_key]
                        ),
                        "identity_sha256": bank_question_identity(question),
                        "payload": Jsonb(payload),
                    },
                )
                for picture in question.pictures:
                    cursor.execute(
                        """insert into gat_bank_assets(question_version_id,asset_key,content_sha256,svg)
                           values(%s,%s,%s,%s) on conflict do nothing""",
                        (
                            question_ids[question.stable_key],
                            picture.asset_key,
                            picture.sha256,
                            source.assets[(question.stable_key, picture.asset_key)],
                        ),
                    )
            for item_set in bank.sets:
                payload = item_set.model_dump(mode="json")
                payload.pop("status")
                set_id = self._upsert(
                    cursor,
                    "gat_bank_set_versions",
                    item_set,
                    statuses[item_set.stable_key],
                    {
                        "pool": item_set.pool,
                        "rotation": item_set.rotation,
                        "duration_seconds": item_set.duration_seconds,
                        "content_sha256": bank_set_hash(item_set, questions),
                        "review_fingerprint": set_fingerprint(item_set, bank),
                        "payload": Jsonb(payload),
                    },
                )
                for position, item in enumerate(item_set.items, 1):
                    cursor.execute(
                        """insert into gat_bank_set_items(set_version_id,position,question_version_id)
                           values(%s,%s,%s) on conflict do nothing""",
                        (set_id, position, question_ids[item.question_key]),
                    )
        return {
            "questions": len(bank.questions),
            "sets": {
                status: sum(value == status for value in statuses.values())
                for status in ("draft", "published", "retired")
            },
            "held_back": sorted(
                item.stable_key for item in bank.sets if statuses[item.stable_key] != item.status
            ),
        }

    def _allowed_statuses(self, cursor, bank, missing_evidence) -> dict[str, str]:
        decisions, requests = self._evidence(cursor)
        # Evidence is needed to change what learners can see, not to re-import what is live.
        cursor.execute("select stable_key, revision, status from gat_bank_set_versions")
        unchanged = {tuple(row) for row in cursor.fetchall()}
        statuses = {}
        for item_set in bank.sets:
            statuses[item_set.stable_key] = item_set.status
            if (
                item_set.status == "draft"
                or (item_set.stable_key, item_set.revision, item_set.status) in unchanged
            ):
                continue
            blockers = release_blockers(item_set, bank, decisions, requests)
            if not blockers:
                continue
            if missing_evidence == "refuse":
                raise GatBankError("GAT release refused: " + "; ".join(blockers[:10]))
            statuses[item_set.stable_key] = "draft"
        return statuses

    @staticmethod
    def _refuse_pool_moves(cursor, bank):
        cursor.execute("select stable_key, identity_sha256, pool from gat_bank_question_versions")
        by_key, by_identity = {}, {}
        for key, identity, pool in cursor.fetchall():
            by_key[key], by_identity[identity] = pool, pool
        for question in bank.questions:
            known = {
                by_key.get(question.stable_key, question.pool),
                by_identity.get(bank_question_identity(question), question.pool),
            }
            if known != {question.pool}:
                raise GatBankError(
                    f"{question.stable_key} was already used in the other pool and cannot move"
                )

    @staticmethod
    def _upsert(cursor, table, item, status, columns):
        # Fixed internal table and column names; values are always parameters.
        cursor.execute(
            f"select id, revision, content_sha256, review_fingerprint, status from {table} "
            "where stable_key = %s",
            (item.stable_key,),
        )
        rows = cursor.fetchall()
        if rows and item.revision < max(row[1] for row in rows):
            raise GatBankError(f"{item.stable_key} cannot go back to an older revision")
        existing = next((row for row in rows if row[1] == item.revision), None)
        if existing is None:
            names = ["stable_key", "revision", "status", *columns]
            cursor.execute(
                f"insert into {table}({','.join(names)}) "
                f"values({','.join(['%s'] * len(names))}) returning id",
                (item.stable_key, item.revision, status, *columns.values()),
            )
            return cursor.fetchone()[0]
        if existing[2:4] != (columns["content_sha256"], columns["review_fingerprint"]):
            raise GatBankError(f"{item.stable_key} changed; increment its revision")
        if status == "draft" and existing[4] != "draft":
            raise GatBankError(
                f"{item.stable_key} is {existing[4]} and cannot become a draft again"
            )
        cursor.execute(
            f"update {table} set is_current = true, status = %s where id = %s",
            (status, existing[0]),
        )
        return existing[0]
