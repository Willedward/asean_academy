"""Atomic draft-only GAT import; revision-pinned sessions never follow current pointers."""

from __future__ import annotations

from psycopg import sql
from psycopg.rows import tuple_row
from psycopg.types.json import Jsonb

from .gat_models import GatCatalogue, GatQuestion, form_hash, question_hash, question_identity


class GatImporter:
    def __init__(self, connection):
        self.connection = connection

    def import_all(self, catalogue: GatCatalogue) -> dict:
        # Revalidate callers' model_copy/update inputs as well as JSON input.
        catalogue = GatCatalogue.model_validate(catalogue.model_dump(mode="json"))
        questions = {q.stable_key: q for q in catalogue.questions}
        with self.connection.transaction():
            with self.connection.cursor(row_factory=tuple_row) as cursor:
                cursor.execute("select pg_advisory_xact_lock(20261116, 55)")
                cursor.execute("select payload from gat_question_versions")
                historical_roles = {}
                for (payload,) in cursor.fetchall():
                    old = GatQuestion.model_validate(payload)
                    historical_roles.setdefault(question_identity(old), set()).add(old.role)
                for question in catalogue.questions:
                    if historical_roles.get(question_identity(question), {question.role}) != {
                        question.role
                    }:
                        raise ValueError(
                            "GAT protected content cannot move between roles, including historical revisions"
                        )
                ids = {"gat_question_versions": {}, "gat_form_versions": {}}
                for table, entries, hash_fn in (
                    ("gat_question_versions", catalogue.questions, question_hash),
                    ("gat_form_versions", catalogue.forms, lambda f: form_hash(f, questions)),
                ):
                    cursor.execute(
                        sql.SQL("update {} set is_current = false").format(sql.Identifier(table))
                    )
                    for item in entries:
                        role = getattr(item, "role", None) or item.purpose
                        column = "role" if table == "gat_question_versions" else "purpose"
                        cursor.execute(
                            sql.SQL(
                                "select {}, revision, content_sha256 from {} where stable_key = %s"
                            ).format(sql.Identifier(column), sql.Identifier(table)),
                            (item.stable_key,),
                        )
                        rows = cursor.fetchall()
                        if any(row[0] != role for row in rows):
                            raise ValueError("GAT stable keys cannot change inventory role")
                        if rows and item.revision < max(row[1] for row in rows):
                            raise ValueError("GAT import cannot roll back to an older revision")
                        hashed = hash_fn(item)
                        for row in rows:
                            if row[1] == item.revision and row[2] != hashed:
                                raise ValueError("GAT revision changed; increment its revision")
                        cursor.execute(
                            sql.SQL("""
                            insert into {}(stable_key,revision,{},content_sha256,payload)
                            values(%s,%s,%s,%s,%s)
                            on conflict(stable_key,revision) do update set is_current = true
                            returning id
                        """).format(sql.Identifier(table), sql.Identifier(column)),
                            (
                                item.stable_key,
                                item.revision,
                                role,
                                hashed,
                                Jsonb(item.model_dump(mode="json")),
                            ),
                        )
                        ids[table][item.stable_key] = cursor.fetchone()[0]
                for form in catalogue.forms:
                    for position, ref in enumerate(form.items, 1):
                        cursor.execute(
                            """insert into gat_form_items(form_version_id,position,question_version_id)
                                          values(%s,%s,%s) on conflict do nothing""",
                            (
                                ids["gat_form_versions"][form.stable_key],
                                position,
                                ids["gat_question_versions"][ref.question_key],
                            ),
                        )
        return {
            "subject": "GAT",
            "questions": len(catalogue.questions),
            "forms": len(catalogue.forms),
            "status": "draft_only",
        }
