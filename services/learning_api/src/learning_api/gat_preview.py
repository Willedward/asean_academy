"""Local synthetic-only adapter. No production GAT eligibility or release policy."""

import os
from contextlib import contextmanager

from psycopg.conninfo import conninfo_to_dict
from question_bank.gat_models import GatCatalogue, form_hash, question_hash

from .gat_admin import available
from .gat_assessment import GatAssessmentRepository, GatError
from .gat_test_fixture import synthetic_source


def local_test_database(url: str | None) -> bool:
    if not url:
        return False
    try:
        info = conninfo_to_dict(url)
    except Exception:
        return False
    # Explicit loopback only: no sockets/services, host lists or remote hostaddr overrides.
    return (
        info.get("host") in {"127.0.0.1", "localhost", "::1"}
        and info.get("hostaddr", os.getenv("PGHOSTADDR") or "127.0.0.1") in {"127.0.0.1", "::1"}
        and not info.get("service")
        and not os.getenv("PGSERVICE")
        and ("test" in info.get("dbname", "") or "e2e" in info.get("dbname", ""))
    )


class GatPreviewRepository(GatAssessmentRepository):
    """Check schema and exact synthetic content in the same transaction as every operation."""

    def __init__(self, database_url: str):
        if not local_test_database(database_url):
            raise GatError("gat_preview_unavailable", "Use a local disposable test database.", 503)
        super().__init__(database_url, allow_draft_preview=True)

    @contextmanager
    def _connect(self):
        with super()._connect() as connection:
            connection.execute("set local statement_timeout = '10s'")
            if not available(connection):
                raise GatError(
                    "gat_preview_unavailable", "The synthetic GAT fixture is unavailable.", 503
                )
            # Share locks prevent an import changing inventory between verification and use.
            connection.execute(
                "lock table gat_question_versions, gat_form_versions, gat_form_items in share mode"
            )
            source = GatCatalogue.model_validate(synthetic_source())
            questions = {q.stable_key: q for q in source.questions}
            expected = {
                "gat_question_versions": {
                    q.stable_key: (q, question_hash(q)) for q in source.questions
                },
                "gat_form_versions": {
                    f.stable_key: (f, form_hash(f, questions)) for f in source.forms
                },
            }
            for table, entries in expected.items():
                # Fixed internal table names; include historical rows, not only current pointers.
                rows = connection.execute(f"select * from {table}").fetchall()
                if len(rows) != len(entries):
                    self._mismatch()
                for row in rows:
                    item = entries.get(row["stable_key"])
                    if item is None:
                        self._mismatch()
                    model, hashed = item
                    if (
                        row["revision"] != model.revision
                        or not row["is_current"]
                        or row["content_sha256"] != hashed
                        or row["payload"] != model.model_dump(mode="json")
                        or row.get("role", row.get("purpose"))
                        != getattr(model, "role", getattr(model, "purpose", None))
                    ):
                        self._mismatch()
            mappings = connection.execute("""select f.stable_key as form, i.position, q.stable_key as question
                from gat_form_items i join gat_form_versions f on f.id=i.form_version_id
                join gat_question_versions q on q.id=i.question_version_id""").fetchall()
            actual = {(r["form"], r["position"], r["question"]) for r in mappings}
            wanted = {
                (f.stable_key, pos, item.question_key)
                for f in source.forms
                for pos, item in enumerate(f.items, 1)
            }
            if actual != wanted or len(mappings) != len(wanted):
                self._mismatch()
            yield connection

    @staticmethod
    def _mismatch():
        raise GatError(
            "gat_fixture_mismatch", "Only the fixed synthetic GAT fixture can be used here.", 503
        )

    def forms(self):
        with self._connect():
            source = GatCatalogue.model_validate(synthetic_source())
            return {
                "development_preview": True,
                "release_authorized": False,
                "forms": [
                    {
                        "form_key": f.stable_key,
                        "title": f.title,
                        "purpose": f.purpose,
                        "duration_seconds": f.duration_seconds,
                        "question_count": len(f.items),
                    }
                    for f in source.forms
                ],
            }
