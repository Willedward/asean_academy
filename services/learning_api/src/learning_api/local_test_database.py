"""Restrict synthetic previews to explicitly named loopback test databases."""

import os

from psycopg.conninfo import conninfo_to_dict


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
