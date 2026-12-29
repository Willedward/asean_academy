"""Shared Postgres connection pools for the learning API.

Opening a connection to the hosted database costs 50-150 ms and the Supabase pooler limits how
many we may hold, so request handlers borrow connections from one pool per database URL
instead of connecting for every query.

``connect()`` is a drop-in replacement for ``with psycopg.connect(...) as connection:``: the
block commits on success and rolls back on error, then the connection goes back to the pool.

Connections are shared between learners, so nothing set on one checkout may be visible on the
next. Request code only uses transaction-scoped state (``set_config(..., true)``, ``set local``,
``pg_advisory_xact_lock``), which ends with the transaction. As a second line of defence the
pool's reset callback runs ``DISCARD ALL`` on every returned connection (session settings,
role, session authorization, advisory locks, prepared statements, temporary tables, cursors,
LISTEN) and restores the default row factory and autocommit mode.

Environment:
    ASEAN_ACADEMY_DB_POOL            ``off`` connects per checkout as before (emergency switch).
    ASEAN_ACADEMY_DB_POOL_MIN        connections kept open (default 1).
    ASEAN_ACADEMY_DB_POOL_MAX        upper bound per process (default 10).
    ASEAN_ACADEMY_DB_POOL_TIMEOUT    seconds to wait for a free connection (default 10).
    ASEAN_ACADEMY_DB_POOL_MAX_IDLE   seconds before an idle extra connection closes (default 300).
    ASEAN_ACADEMY_DB_POOL_MAX_LIFETIME  seconds before a connection is replaced (default 1800).
    ASEAN_ACADEMY_DB_CONNECT_TIMEOUT seconds for opening one connection (default 10).
"""

from __future__ import annotations

import atexit
import os
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass

import psycopg
from psycopg.rows import tuple_row
from psycopg_pool import ConnectionPool

__all__ = ["PoolSettings", "close_pools", "connect", "open_pool", "pool_stats", "pooling_enabled"]


@dataclass(frozen=True)
class PoolSettings:
    min_size: int = 1
    max_size: int = 10
    timeout: float = 10.0
    max_idle: float = 300.0
    max_lifetime: float = 1800.0
    connect_timeout: int = 10

    @classmethod
    def from_environment(cls) -> PoolSettings:
        def number(name: str, default, kind):
            raw = os.environ.get(name, "").strip()
            if not raw:
                return default
            try:
                value = kind(raw)
            except ValueError as error:
                raise ValueError(f"{name} must be a number") from error
            if value <= 0 and name != "ASEAN_ACADEMY_DB_POOL_MIN":
                raise ValueError(f"{name} must be positive")
            return value

        min_size = number("ASEAN_ACADEMY_DB_POOL_MIN", cls.min_size, int)
        max_size = number("ASEAN_ACADEMY_DB_POOL_MAX", cls.max_size, int)
        if min_size < 0 or min_size > max_size:
            raise ValueError("ASEAN_ACADEMY_DB_POOL_MIN must be between 0 and the maximum")
        return cls(
            min_size=min_size,
            max_size=max_size,
            timeout=number("ASEAN_ACADEMY_DB_POOL_TIMEOUT", cls.timeout, float),
            max_idle=number("ASEAN_ACADEMY_DB_POOL_MAX_IDLE", cls.max_idle, float),
            max_lifetime=number("ASEAN_ACADEMY_DB_POOL_MAX_LIFETIME", cls.max_lifetime, float),
            connect_timeout=number("ASEAN_ACADEMY_DB_CONNECT_TIMEOUT", cls.connect_timeout, int),
        )


_pools: dict[str, ConnectionPool] = {}
_lock = threading.Lock()


def pooling_enabled() -> bool:
    return os.environ.get("ASEAN_ACADEMY_DB_POOL", "on").strip().lower() not in {
        "0", "off", "false", "no", "disabled"}


def _reset(connection: psycopg.Connection) -> None:
    """Remove every trace of the previous borrower before the next one gets the connection."""
    connection.autocommit = True
    connection.row_factory = tuple_row
    # DISCARD ALL = SET SESSION AUTHORIZATION DEFAULT; RESET ALL (includes ROLE); DEALLOCATE ALL;
    # CLOSE ALL; UNLISTEN *; pg_advisory_unlock_all(); DISCARD PLANS/TEMP/SEQUENCES.
    connection.execute("discard all")
    connection.autocommit = False


def _new_pool(database_url: str, settings: PoolSettings) -> ConnectionPool:
    return ConnectionPool(
        database_url,
        kwargs={"prepare_threshold": None, "connect_timeout": settings.connect_timeout},
        min_size=settings.min_size,
        max_size=settings.max_size,
        timeout=settings.timeout,
        max_idle=settings.max_idle,
        max_lifetime=settings.max_lifetime,
        check=ConnectionPool.check_connection,
        reset=_reset,
        name="learning-api",
        open=False,
    )


def _pool(database_url: str) -> ConnectionPool:
    pool = _pools.get(database_url)
    if pool is not None and not pool.closed:
        return pool
    with _lock:
        pool = _pools.get(database_url)
        if pool is None or pool.closed:
            pool = _new_pool(database_url, PoolSettings.from_environment())
            pool.open(wait=False)
            _pools[database_url] = pool
        return pool


def open_pool(database_url: str) -> None:
    """Start filling the pool at app startup so the first request does not pay for it."""
    if database_url and pooling_enabled():
        _pool(database_url)


def close_pools() -> None:
    with _lock:
        pools = list(_pools.values())
        _pools.clear()
    for pool in pools:
        pool.close()


atexit.register(close_pools)


def pool_stats() -> list[dict]:
    """Counters without the URL, safe to log."""
    return [pool.get_stats() for pool in list(_pools.values()) if not pool.closed]


@contextmanager
def connect(
    database_url: str,
    *,
    row_factory=None,
    autocommit: bool = False,
    connect_timeout: int | None = None,
    prepare_threshold: None = None,
) -> Iterator[psycopg.Connection]:
    """Borrow a connection; same block semantics as ``with psycopg.connect(...)``.

    ``connect_timeout`` applies only when pooling is off; the pool uses its own setting.
    ``prepare_threshold`` must stay ``None``: the Supabase pooler cannot share prepared
    statements, and the argument exists only so old call sites read the same.
    """
    if prepare_threshold is not None:
        raise ValueError("prepared statements are not allowed through the pooler")
    factory = row_factory or tuple_row
    if not pooling_enabled():
        timeout = connect_timeout or PoolSettings.from_environment().connect_timeout
        with psycopg.connect(database_url, connect_timeout=timeout, prepare_threshold=None,
                             row_factory=factory, autocommit=autocommit) as connection:
            yield connection
        return
    with _pool(database_url).connection() as connection:
        connection.row_factory = factory
        if autocommit:
            connection.autocommit = True
        yield connection
