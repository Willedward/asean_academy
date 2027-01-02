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

Hot learner routes go further: one connection and one transaction for the whole request, shared
by every repository block that opts in with ``connect(..., shared=True)``. See
``RequestConnection``.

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
from contextvars import ContextVar
from dataclasses import dataclass

import psycopg
from psycopg.pq import TransactionStatus
from psycopg.rows import tuple_row
from psycopg_pool import ConnectionPool

__all__ = [
    "LentConnection",
    "PoolSettings",
    "RequestConnection",
    "close_pools",
    "connect",
    "open_pool",
    "pool_stats",
    "pooling_enabled",
    "request_connection_scope",
    "share_request_connection",
    "transaction_setup",
]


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
def _checkout(database_url: str, factory, autocommit: bool, connect_timeout: int | None):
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


@contextmanager
def connect(
    database_url: str,
    *,
    row_factory=None,
    autocommit: bool = False,
    connect_timeout: int | None = None,
    prepare_threshold: None = None,
    shared: bool = False,
) -> Iterator[psycopg.Connection]:
    """Borrow a connection; same block semantics as ``with psycopg.connect(...)``.

    ``connect_timeout`` applies only when pooling is off; the pool uses its own setting.
    ``prepare_threshold`` must stay ``None``: the Supabase pooler cannot share prepared
    statements, and the argument exists only so old call sites read the same.

    ``shared=True`` lets the block run on the request's one connection when the route asked
    for it (``share_request_connection``); see ``RequestConnection``. A shared block must not
    run ``SET``/``SET LOCAL``/``SET TRANSACTION`` or change the isolation level, because the
    next block of the same request would inherit it. Elsewhere (scripts, workers, tests, other
    routes) ``shared`` changes nothing.
    """
    if prepare_threshold is not None:
        raise ValueError("prepared statements are not allowed through the pooler")
    factory = row_factory or tuple_row
    lender = _request_connection.get()
    if lender is not None:
        block = lender.block(database_url, factory) if shared and not autocommit else None
        if block is not None:
            with block as connection:
                yield connection
            return
        # Another connection is about to be used in this request: end the shared transaction
        # first, so its row and advisory locks cannot block that connection.
        lender.commit_if_idle()
    with _checkout(database_url, factory, autocommit, connect_timeout) as connection:
        yield connection


# --- One connection per request -------------------------------------------------------------

_request_connection: ContextVar[RequestConnection | None] = ContextVar(
    "learning_api_request_connection", default=None
)
_MISSING = object()


class RequestConnection:
    """One pooled connection lent to every shared block of one HTTP request.

    Without it each repository call checks out its own connection, and each checkout costs a
    pool check, ``BEGIN``, ``COMMIT``, ``DISCARD ALL`` and the block's own setup (learner lock,
    ``set_config``): on the hosted database every one is a network round trip.

    Here the request's first shared block checks out one connection and every shared block runs
    inside one transaction, each after a savepoint (the first needs none). A block that ends
    normally keeps its work; a block that raises is rolled back to its savepoint, exactly as its
    own transaction would have been, and so is a block that ends with a failed statement it
    caught (its own COMMIT rolled back silently). The transaction commits before the response is sent
    (``RequestConnectionMiddleware``), whatever the status code, because every block that ended
    normally was committed before this change too. ``commit()`` inside a block commits
    everything so far; ``rollback()`` undoes only that block.

    Setup that lasts for a transaction (``set_config(..., true)``, ``pg_advisory_xact_lock``) is
    done once per transaction through ``transaction_setup``; it is forgotten when the block or
    savepoint that did it rolls back, or after a commit. The connection goes back to the pool
    at the end of the request and gets ``DISCARD ALL`` as always, so nothing reaches the next
    request. Only one block uses the connection at a time: a nested or concurrent ``connect()``
    gets its own connection as before.
    """

    def __init__(self) -> None:
        self.enabled = False
        self.closed = False
        self.broken = False
        self.blocks = 0
        self._guard = threading.Lock()
        self._url: str | None = None
        self._checkout = None
        self._connection: psycopg.Connection | None = None
        self._setup: dict = {}

    @property
    def holds_connection(self) -> bool:
        return self._connection is not None

    def block(self, database_url: str, factory):
        if not self.enabled or self.closed or self.broken:
            return None
        if self._url is not None and self._url != database_url:
            return None
        if not self._guard.acquire(blocking=False):
            return None  # nested or concurrent use: that block gets its own connection
        return self._lend(database_url, factory)

    @contextmanager
    def _lend(self, database_url: str, factory):
        try:
            if self._connection is None:
                checkout = _checkout(database_url, factory, False, None)
                self._connection = checkout.__enter__()
                self._checkout = checkout
                self._url = database_url
            connection = self._connection
            connection.row_factory = factory
            self.blocks += 1
            savepoint = None
            if connection.info.transaction_status != TransactionStatus.IDLE:
                # Earlier blocks' work is in the transaction: this block may undo only its own.
                # Savepoints are never released (that would cost a round trip each); the few
                # left open end with the transaction.
                savepoint = f"request_block_{self.blocks}"
                try:
                    connection.execute(f"savepoint {savepoint}")
                except BaseException:
                    self.broken = True
                    raise
            lent = LentConnection(connection, self, savepoint)
            try:
                yield lent
            except BaseException:
                self._undo(lent)
                raise
            if connection.info.transaction_status == TransactionStatus.INERROR:
                # A failed statement the block caught: its own COMMIT rolled it back silently.
                self._undo(lent)
        finally:
            self._guard.release()

    def _undo(self, lent: LentConnection) -> None:
        self._forget(lent._journal, 0)
        try:
            if lent._savepoint is None:
                self._connection.rollback()  # nothing before this block: end the transaction
                self._setup.clear()
            else:
                self._connection.execute(f"rollback to savepoint {lent._savepoint}")
        except BaseException:
            self.broken = True

    def _forget(self, journal: list, start: int) -> None:
        while len(journal) > start:
            key, previous = journal.pop()
            if previous is _MISSING:
                self._setup.pop(key, None)
            else:
                self._setup[key] = previous

    def needs_setup(self, journal: list, key: str, value) -> bool:
        if self._setup.get(key, _MISSING) == value:
            return False
        journal.append((key, self._setup.get(key, _MISSING)))
        self._setup[key] = value
        return True

    def commit_if_idle(self) -> None:
        """Commit the shared transaction when no block is using it (before another connection)."""
        if self._connection is None or self.broken:
            return
        if not self._guard.acquire(blocking=False):
            return
        try:
            if self._connection.info.transaction_status == TransactionStatus.INTRANS:
                self._connection.commit()
            self._setup.clear()
        finally:
            self._guard.release()

    def finish(self) -> None:
        """Commit and return the connection; called once, before the response is sent."""
        self.closed = True
        with self._guard:
            checkout, connection = self._checkout, self._connection
            self._checkout = self._connection = None
            self._setup.clear()
            if checkout is None:
                return
            error: BaseException | None = None
            try:
                if self.broken:
                    error = RuntimeError("the request connection failed")
                elif connection.info.transaction_status != TransactionStatus.IDLE:
                    connection.commit()
            except BaseException as exc:
                error = exc
            if error is None:
                checkout.__exit__(None, None, None)
                return
            try:
                checkout.__exit__(type(error), error, error.__traceback__)
            except BaseException:
                pass
            # Work from blocks that ended normally may be lost: the request must not succeed.
            raise error


class LentConnection:
    """The request connection as one block sees it; everything else goes to psycopg."""

    __slots__ = ("_connection", "_journal", "_lender", "_savepoint")

    def __init__(self, connection, lender: RequestConnection, savepoint: str | None):
        object.__setattr__(self, "_connection", connection)
        object.__setattr__(self, "_lender", lender)
        object.__setattr__(self, "_savepoint", savepoint)
        object.__setattr__(self, "_journal", [])

    def __getattr__(self, name):
        return getattr(self._connection, name)

    def __setattr__(self, name, value):
        if name in {"autocommit", "isolation_level", "read_only", "deferrable"}:
            raise psycopg.ProgrammingError(f"a shared request connection cannot change {name}")
        setattr(self._connection, name, value)

    def execute(self, query, params=None, **kwargs):
        if isinstance(query, str) and query.lstrip()[:4].lower() == "set ":
            raise psycopg.ProgrammingError(
                "SET would outlive this block on a shared request connection; use connect() "
                "without shared=True")
        return self._connection.execute(query, params, **kwargs)

    def commit(self) -> None:
        """Keep everything done so far in this request; the rest of the block starts afresh."""
        self._connection.commit()
        self._journal.clear()
        self._lender._setup.clear()
        object.__setattr__(self, "_savepoint", None)

    def rollback(self) -> None:
        """Undo this block only, as its own transaction's rollback did."""
        self._lender._undo(self)

    @contextmanager
    def transaction(self, *args, **kwargs):
        start = len(self._journal)
        # With no transaction open psycopg runs BEGIN ... COMMIT here, which ends the setup too.
        outermost = self._connection.info.transaction_status == TransactionStatus.IDLE
        try:
            with self._connection.transaction(*args, **kwargs) as transaction:
                yield transaction
        except BaseException:
            self._lender._forget(self._journal, start)
            raise
        if outermost:
            self._journal.clear()
            self._lender._setup.clear()


def transaction_setup(connection, key: str, value="") -> bool:
    """True when the caller must run this transaction-scoped setup on ``connection``.

    On a shared request connection the same setup (a learner's ``set_config`` claim or an
    advisory lock, named by ``key`` and ``value``) runs once per transaction; anywhere else it
    always runs.
    """
    if isinstance(connection, LentConnection):
        return connection._lender.needs_setup(connection._journal, key, value)
    return True


async def share_request_connection() -> None:
    """Route dependency: this request's shared blocks use one connection (see RequestConnection)."""
    lender = _request_connection.get()
    if lender is not None and not lender.closed:
        lender.enabled = True


@contextmanager
def request_connection_scope() -> Iterator[RequestConnection]:
    """Give the code inside one RequestConnection; it must call ``finish()`` itself."""
    lender = RequestConnection()
    token = _request_connection.set(lender)
    try:
        yield lender
    finally:
        _request_connection.reset(token)
