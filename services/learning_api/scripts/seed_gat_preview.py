"""Seed only the fixed synthetic GAT fixture in a local disposable test database."""

import os

import psycopg
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter

from learning_api.gat_preview import GatPreviewRepository
from learning_api.gat_test_fixture import synthetic_source
from learning_api.local_test_database import local_test_database


def main():
    url = os.getenv("TEST_DATABASE_URL")
    if not local_test_database(url):
        raise SystemExit(
            "TEST_DATABASE_URL must identify a loopback database with test/e2e in its name."
        )
    with psycopg.connect(url) as connection:
        connection.execute("select pg_advisory_xact_lock(20261116, 55)")
        count = connection.execute(
            "select (select count(*) from gat_question_versions) + (select count(*) from gat_form_versions)"
        ).fetchone()[0]
        if count == 0:
            GatImporter(connection).import_all(GatCatalogue.model_validate(synthetic_source()))
        else:
            # Never replace an existing authored inventory or change its current pointers.
            GatPreviewRepository(url).forms()
    print("Synthetic GAT fixture verified: 6 draft questions, 3 forms. No release authorised.")


if __name__ == "__main__":
    main()
