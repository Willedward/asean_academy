"""The shared connection pool must behave like psycopg.connect and never leak session state."""

from __future__ import annotations

import os

import psycopg
import pytest
from psycopg.rows import dict_row

from learning_api import db


@pytest.fixture
def one_connection_pool(monkeypatch):
    database_url = os.getenv("TEST_DATABASE_URL")
    if not database_url:
        pytest.skip("TEST_DATABASE_URL is not set")
    db.close_pools()
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL", "on")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MIN", "1")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MAX", "1")  # every checkout gets the same connection
    yield database_url
    db.close_pools()


def test_pool_settings_read_environment(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MIN", "2")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MAX", "4")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_TIMEOUT", "3.5")
    settings = db.PoolSettings.from_environment()
    assert (settings.min_size, settings.max_size, settings.timeout) == (2, 4, 3.5)
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MIN", "5")
    with pytest.raises(ValueError):
        db.PoolSettings.from_environment()
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MIN", "1")
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL_MAX", "nope")
    with pytest.raises(ValueError):
        db.PoolSettings.from_environment()


def test_pool_switch_and_prepared_statement_guard(monkeypatch):
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL", "off")
    assert not db.pooling_enabled()
    monkeypatch.setenv("ASEAN_ACADEMY_DB_POOL", "on")
    assert db.pooling_enabled()
    with pytest.raises(ValueError):
        with db.connect("postgresql://unused", prepare_threshold=5):
            pass


@pytest.mark.postgres
def test_pooled_connection_does_not_leak_session_state(one_connection_pool):
    url = one_connection_pool
    with db.connect(url, row_factory=dict_row, autocommit=True) as connection:
        first_pid = connection.execute("select pg_backend_pid() as pid").fetchone()["pid"]
        original_user = connection.execute("select current_user as name").fetchone()["name"]
        connection.execute("select set_config('request.jwt.claim.sub', 'learner-a', false)")
        connection.execute("set statement_timeout = '1234ms'")
        connection.execute("set search_path = pg_catalog")
        connection.execute("select pg_advisory_lock(424242)")
        connection.execute("listen load_test_channel")
        connection.execute("create temp table leaked_scratch(id int)")
        connection.execute("set role authenticated")
        assert connection.execute("select current_user as name").fetchone()["name"] == "authenticated"

    with db.connect(url) as connection:
        assert connection.autocommit is False
        row = connection.execute(
            """select pg_backend_pid(), current_user,
                      coalesce(current_setting('request.jwt.claim.sub', true), ''),
                      current_setting('statement_timeout'), current_setting('search_path'),
                      (select count(*) from pg_locks
                        where locktype = 'advisory' and pid = pg_backend_pid()),
                      (select count(*) from pg_listening_channels()),
                      to_regclass('pg_temp.leaked_scratch') is null"""
        ).fetchone()
    assert isinstance(row, tuple)  # the dict row factory went back to the default
    pid, user, claim, timeout, search_path, locks, channels, temp_gone = row
    assert pid == first_pid, "the test needs the same physical connection twice"
    assert user == original_user
    assert claim == ""
    assert timeout == "0"
    assert "public" in search_path
    assert (locks, channels, temp_gone) == (0, 0, True)


@pytest.mark.postgres
def test_pooled_connection_commits_on_success_and_rolls_back_on_error(one_connection_pool):
    url = one_connection_pool
    with psycopg.connect(url) as setup:
        setup.execute("create table if not exists pool_semantics_probe(value text)")
        setup.execute("truncate pool_semantics_probe")
    try:
        with db.connect(url) as connection:
            connection.execute("insert into pool_semantics_probe values ('kept')")
        with pytest.raises(RuntimeError):
            with db.connect(url) as connection:
                connection.execute("insert into pool_semantics_probe values ('dropped')")
                connection.execute("select set_config('request.jwt.claim.sub', 'learner-b', true)")
                raise RuntimeError("request failed")
        with db.connect(url) as connection:
            values = connection.execute("select value from pool_semantics_probe").fetchall()
            claim = connection.execute(
                "select coalesce(current_setting('request.jwt.claim.sub', true), '')"
            ).fetchone()[0]
        assert values == [("kept",)]
        assert claim == ""
    finally:
        with psycopg.connect(url) as cleanup:
            cleanup.execute("drop table if exists pool_semantics_probe")
