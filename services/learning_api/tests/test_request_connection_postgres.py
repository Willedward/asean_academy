"""One connection per request (db.RequestConnection) must keep each block's old semantics."""

from __future__ import annotations

import os
import uuid

import psycopg
import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient
from psycopg.rows import dict_row

from learning_api import db
from learning_api.main import RequestConnectionMiddleware

pytestmark = pytest.mark.postgres


@pytest.fixture
def url(monkeypatch):
    database_url = os.getenv("TEST_DATABASE_URL")
    if not database_url:
        pytest.skip("TEST_DATABASE_URL is not set")
    db.close_pools()
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL", "on")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MIN", "0")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MAX", "4")
    with psycopg.connect(database_url, autocommit=True) as connection:
        connection.execute("create table if not exists onecon_probe (key text primary key)")
    yield database_url
    db.close_pools()
    with psycopg.connect(database_url, autocommit=True) as connection:
        connection.execute("drop table if exists onecon_probe")


def _pid(connection) -> int:
    return connection.execute("select pg_backend_pid() as pid").fetchone()["pid"]


def _exists(url: str, key: str) -> bool:
    with psycopg.connect(url) as connection:
        return connection.execute(
            "select 1 from onecon_probe where key = %s", (key,)).fetchone() is not None


def _checkouts() -> int:
    return sum(stats.get("requests_num", 0) for stats in db.pool_stats())


def test_shared_blocks_use_one_connection_and_keep_block_semantics(url):
    ok, failed = str(uuid.uuid4()), str(uuid.uuid4())
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with db.connect(url, row_factory=dict_row, shared=True) as first:
            pid = _pid(first)
            first.execute("insert into onecon_probe values (%s)", (ok,))
        with pytest.raises(RuntimeError):
            with db.connect(url, row_factory=dict_row, shared=True) as second:
                assert _pid(second) == pid
                second.execute("insert into onecon_probe values (%s)", (failed,))
                raise RuntimeError("the block fails")
        with db.connect(url, row_factory=dict_row, shared=True) as third:
            assert _pid(third) == pid
            # The first block's row is visible, the failed block's row is gone.
            assert third.execute("select count(*) as n from onecon_probe where key in (%s, %s)",
                                 (ok, failed)).fetchone()["n"] == 1
        assert not _exists(url, ok)  # not committed until the request ends
        lender.finish()
    assert _exists(url, ok) and not _exists(url, failed)


def test_setup_runs_once_per_transaction_and_is_forgotten_on_rollback(url):
    learner = str(uuid.uuid4())
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert db.transaction_setup(connection, "claim.sub", learner)
            connection.execute("select set_config('request.jwt.claim.sub', %s, true)", (learner,))
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert not db.transaction_setup(connection, "claim.sub", learner)
            assert db.transaction_setup(connection, "claim.sub", "someone-else")
        with pytest.raises(ValueError):
            with db.connect(url, row_factory=dict_row, shared=True) as connection:
                assert db.transaction_setup(connection, "lock", learner)
                raise ValueError
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert db.transaction_setup(connection, "lock", learner)  # rolled back, so again
            connection.commit()
            assert db.transaction_setup(connection, "claim.sub", learner)  # commit ends it
        lender.finish()
    with psycopg.connect(url) as plain:
        assert db.transaction_setup(plain, "claim.sub", learner)  # outside a request: always


def test_commit_and_rollback_inside_a_shared_block(url):
    kept, undone = str(uuid.uuid4()), str(uuid.uuid4())
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with pytest.raises(RuntimeError):
            with db.connect(url, row_factory=dict_row, shared=True) as connection:
                connection.execute("insert into onecon_probe values (%s)", (kept,))
                connection.commit()  # keep it, as before, even though the block then fails
                assert _exists(url, kept)
                raise RuntimeError
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("insert into onecon_probe values (%s)", (undone,))
            connection.rollback()
        lender.finish()
    assert _exists(url, kept) and not _exists(url, undone)


def test_set_and_transaction_settings_are_refused_on_a_shared_block(url):
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with pytest.raises(psycopg.ProgrammingError):
            with db.connect(url, shared=True) as connection:
                connection.execute("set local statement_timeout = '1s'")
        with pytest.raises(psycopg.ProgrammingError):
            with db.connect(url, shared=True) as connection:
                connection.isolation_level = psycopg.IsolationLevel.SERIALIZABLE
        lender.finish()


def test_nested_and_unshared_blocks_get_their_own_connection(url):
    key = str(uuid.uuid4())
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with db.connect(url, row_factory=dict_row, shared=True) as outer:
            pid = _pid(outer)
            with db.connect(url, row_factory=dict_row, shared=True) as nested:
                assert _pid(nested) != pid
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", (key,))
            connection.execute("insert into onecon_probe values (%s)", (key,))
        # An unshared block first commits the shared transaction, so the lock it held is free
        # and the row is visible, as when every block had its own transaction.
        with db.connect(url, row_factory=dict_row, autocommit=True) as other:
            assert _pid(other) != pid
            assert other.execute("select pg_try_advisory_xact_lock(hashtextextended(%s, 0)) as ok",
                                 (key,)).fetchone()["ok"]
            assert other.execute("select 1 as x from onecon_probe where key = %s",
                                 (key,)).fetchone() is not None
        lender.finish()


def test_without_an_enabled_request_nothing_is_shared(url):
    with db.request_connection_scope():
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert not isinstance(connection, db.LentConnection)
    with db.connect(url, row_factory=dict_row, shared=True) as connection:
        assert not isinstance(connection, db.LentConnection)


def test_no_state_reaches_the_next_borrower(url, monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MAX", "1")
    db.close_pools()
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("select set_config('request.jwt.claim.sub', 'learner-a', true)")
            connection.execute("select pg_advisory_xact_lock(42, 42)")
        lender.finish()
    with db.connect(url, row_factory=dict_row) as connection:
        assert connection.execute(
            "select coalesce(current_setting('request.jwt.claim.sub', true), '') as sub"
        ).fetchone()["sub"] == ""
        assert connection.execute(
            "select count(*) as n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()"
        ).fetchone()["n"] == 0


def _app(url: str) -> FastAPI:
    app = FastAPI()
    app.add_middleware(RequestConnectionMiddleware)

    def write(key: str) -> None:
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("insert into onecon_probe values (%s)", (key,))

    @app.post("/shared/{key}", dependencies=[Depends(db.share_request_connection)])
    def shared(key: str):
        write(key)
        write(key + "-second")
        return {"checked": _exists(url, key)}

    @app.post("/shared-error/{key}", dependencies=[Depends(db.share_request_connection)])
    def shared_error(key: str):
        write(key)  # a completed block is kept, like the rate-limit counter before a 429
        raise HTTPException(status_code=429, detail="slow down")

    @app.post("/plain/{key}")
    def plain(key: str):
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert not isinstance(connection, db.LentConnection)
            connection.execute("insert into onecon_probe values (%s)", (key,))
        return {}

    return app


def test_middleware_commits_before_the_response_and_checks_out_once(url):
    key, error_key, plain_key = (str(uuid.uuid4()) for _ in range(3))
    with TestClient(_app(url)) as client:
        before = _checkouts()
        response = client.post(f"/shared/{key}")
        assert response.status_code == 200
        assert response.json() == {"checked": False}  # not yet committed inside the request
        assert _exists(url, key) and _exists(url, key + "-second")
        assert _checkouts() - before == 1
        assert client.post(f"/shared-error/{error_key}").status_code == 429
        assert _exists(url, error_key)
        assert client.post(f"/plain/{plain_key}").status_code == 200
        assert _exists(url, plain_key)


def test_a_caught_failed_statement_undoes_only_its_block(url):
    first, second, third = (str(uuid.uuid4()) for _ in range(3))
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("insert into onecon_probe values (%s)", (first,))
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("insert into onecon_probe values (%s)", (second,))
            with pytest.raises(psycopg.errors.DivisionByZero):
                connection.execute("select 1 / 0")
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            connection.execute("insert into onecon_probe values (%s)", (third,))
        lender.finish()
    assert _exists(url, first) and not _exists(url, second) and _exists(url, third)


def test_the_first_block_rolls_back_without_a_savepoint(url):
    key = str(uuid.uuid4())
    with db.request_connection_scope() as lender:
        lender.enabled = True
        with pytest.raises(RuntimeError):
            with db.connect(url, row_factory=dict_row, shared=True) as connection:
                connection.execute("insert into onecon_probe values (%s)", (key,))
                raise RuntimeError
        with db.connect(url, row_factory=dict_row, shared=True) as connection:
            assert connection.execute("select 1 as x from onecon_probe where key = %s",
                                      (key,)).fetchone() is None
        lender.finish()
    assert not _exists(url, key)
