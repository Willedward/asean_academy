"""Warmed source caches must never cache a successful database/readiness response."""

import asyncio

import httpx
import psycopg
import pytest
from test_launch_readiness_postgres import catalogue as catalogue
from test_launch_readiness_postgres import clean_template as clean_template
from test_launch_readiness_postgres import database as database

from learning_api.config import Settings
from learning_api.main import create_app

pytestmark = pytest.mark.postgres


@pytest.mark.parametrize(
    "drift", ["math_hash", "english_status", "passage_revision", "review_constraint", "answer_acl"]
)
def test_warm_readiness_checks_database_again_after_each_drift(database, drift):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url=database,
            allow_draft_content=True,
            readiness_content_cache_seconds=0,
        )
    )

    def get():
        async def request():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://test"
            ) as client:
                return await client.get("/api/v1/ready")

        return asyncio.run(request())

    assert get().status_code == 200
    mutations = {
        "math_hash": "update math_question_versions set content_sha256=repeat('0',64) where question_id=(select id from math_questions where stable_key='n1-l1-01')",
        "english_status": "update english_objective_questions set status='published' where stable_key='ev-l1-001'",
        "passage_revision": "update english_passage_versions set revision=revision+100 where id=(select id from english_passage_versions order by id limit 1)",
        "review_constraint": "alter table content_review_records drop constraint content_review_records_item_kind_check",
        "answer_acl": "grant select on english_diagnostic_attempts to authenticated",
    }
    with psycopg.connect(database) as connection:
        connection.execute(mutations[drift])
    failed = get()
    assert failed.status_code == 503
    expected = (
        "database_schema_outdated"
        if drift in {"review_constraint", "answer_acl"}
        else "content_out_of_sync"
    )
    assert failed.json()["error"]["code"] == expected
