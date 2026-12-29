"""Request identity, authentication and idempotency conventions."""

from __future__ import annotations

import asyncio
import re
from collections.abc import Coroutine
from typing import Annotated, Any, TypeVar
from uuid import UUID, uuid4

from fastapi import Header, HTTPException, Request, status

REQUEST_ID_HEADER = "X-Request-ID"
RELEASE_SHA_HEADER = "X-Release-SHA"
IDEMPOTENCY_HEADER = "Idempotency-Key"
_SAFE_REQUEST_ID = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
_T = TypeVar("_T")


def run_off_event_loop(coroutine: Coroutine[Any, Any, _T]) -> _T:
    """Run async work that also makes blocking database calls, from a plain ``def`` route.

    FastAPI runs plain ``def`` routes in its worker threads, so the blocking calls inside the
    coroutine stall only that thread, not the event loop every other request shares.
    """
    return asyncio.run(coroutine)


def request_id_from(value: str | None) -> str:
    if value and _SAFE_REQUEST_ID.fullmatch(value):
        return value
    return str(uuid4())


def current_request_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


async def require_idempotency_key(
    value: Annotated[str | None, Header(alias=IDEMPOTENCY_HEADER)] = None,
) -> UUID:
    if not value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "idempotency_key_required",
                "message": f"{IDEMPOTENCY_HEADER} must be supplied for this request.",
            },
        )
    try:
        return UUID(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "invalid_idempotency_key",
                "message": f"{IDEMPOTENCY_HEADER} must be a UUID.",
            },
        ) from exc
