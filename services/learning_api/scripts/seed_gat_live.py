"""Publish the synthetic GAT bank in a local disposable test database, for browser journeys.

This records made-up approvals from a made-up person. It refuses any database that is not a
loopback one named for tests, so it can never stand in for a human decision.
"""

import os
from uuid import UUID

import psycopg
from question_bank.gat_bank import (
    QUESTION_KIND,
    SET_KIND,
    GatBankSource,
    bank_question_hash,
    bank_set_hash,
    question_fingerprint,
    set_fingerprint,
)
from question_bank.gat_bank_fixture import synthetic_bank
from question_bank.gat_bank_repository import DIMENSIONS, GatBankImporter

from learning_api.local_test_database import local_test_database

REVIEWER = UUID("00000000-0000-4000-8000-0000000064aa")


def record_synthetic_release(connection, source: GatBankSource, reviewer=REVIEWER) -> None:
    """Approve every question and set, then request publication, as the review screen would."""

    bank = source.bank
    subjects = [
        (
            QUESTION_KIND,
            question.stable_key,
            question.revision,
            bank_question_hash(question),
            question_fingerprint(question, bank.type_names[question.type_key]),
        )
        for question in bank.questions
    ]
    sets = [
        (
            SET_KIND,
            item.stable_key,
            item.revision,
            bank_set_hash(item, bank.by_key),
            set_fingerprint(item, bank),
        )
        for item in bank.sets
    ]
    for subject in subjects + sets:
        for dimension in DIMENSIONS:
            connection.execute(
                """insert into content_review_records(
                       item_kind,stable_key,source_revision,source_content_sha256,
                       review_fingerprint,dimension,decision,reviewer_id,notes,request_id,created_at)
                   values(%s,%s,%s,%s,%s,%s,'approved',%s,
                          'Synthetic approval for a software test.','synthetic-gat',
                          clock_timestamp())""",
                (*subject, dimension, reviewer),
            )
    for subject in sets:
        connection.execute(
            """insert into content_lifecycle_requests(
                   item_kind,stable_key,source_revision,source_content_sha256,
                   review_fingerprint,action,requested_by,reason,request_id,created_at)
               values(%s,%s,%s,%s,%s,'publish',%s,'Synthetic release for a software test.',
                      'synthetic-gat',clock_timestamp())""",
            (*subject, reviewer),
        )


def main():
    url = os.getenv("TEST_DATABASE_URL")
    if not local_test_database(url):
        raise SystemExit(
            "TEST_DATABASE_URL must identify a loopback database with test/e2e in its name."
        )
    source = synthetic_bank(status="published")
    with psycopg.connect(url) as connection:
        others = connection.execute(
            "select count(*) from gat_bank_set_versions where stable_key not like 'gat-synthetic-%'"
        ).fetchone()[0]
        if others:
            raise SystemExit(
                "This database holds other GAT sets; the synthetic bank was not added."
            )
        connection.execute(
            "insert into auth.users(id,email) values(%s,%s) on conflict do nothing",
            (REVIEWER, "synthetic-gat-reviewer@example.test"),
        )
        connection.execute(
            """insert into profiles(id,email,role) values(%s,%s,'academic_admin')
               on conflict (id) do nothing""",
            (REVIEWER, "synthetic-gat-reviewer@example.test"),
        )
        published = connection.execute(
            "select count(*) from gat_bank_set_versions where status='published'"
        ).fetchone()[0]
        if not published:
            record_synthetic_release(connection, source)
        result = GatBankImporter(connection).import_all(source)
    print(f"Synthetic GAT bank published in a disposable database: {result}")


if __name__ == "__main__":
    main()
