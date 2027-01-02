"""Revalidation headers for content reads whose body depends only on the content revision.

Only for responses that are the same for every learner allowed to see them (a lesson, the
course registry). Requests are authenticated, so the cache is private and must revalidate
every time: the route still checks the learner's access before it answers 304.
"""

from __future__ import annotations

import hashlib

from fastapi import Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

CONTENT_CACHE_CONTROL = "private, no-cache"


def _etag(body: bytes) -> str:
    return '"' + hashlib.sha256(body).hexdigest()[:32] + '"'


def _matches(if_none_match: str | None, etag: str) -> bool:
    if not if_none_match:
        return False
    for candidate in if_none_match.split(","):
        candidate = candidate.strip()
        if candidate == "*":
            return True
        # If-None-Match uses the weak comparison (RFC 9110 13.1.2).
        if candidate.removeprefix("W/") == etag:
            return True
    return False


def content_response(request: Request, model) -> Response:
    """The JSON body FastAPI would send, with a strong ETag; 304 when the client has it."""
    response = JSONResponse(content=jsonable_encoder(model))
    etag = _etag(response.body)
    headers = {"ETag": etag, "Cache-Control": CONTENT_CACHE_CONTROL}
    if _matches(request.headers.get("if-none-match"), etag):
        return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return response
