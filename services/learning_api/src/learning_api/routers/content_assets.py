"""Authenticated delivery of validated lesson and question diagrams."""

from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, Request
from fastapi.responses import FileResponse, Response

from ..content_asset_access import authorize_content_asset, gat_picture
from ..course_catalogue import CatalogueError
from ..dependencies import LearnerDependency

# Synchronous handlers run validation and psycopg work in FastAPI's worker pool,
# leaving the event loop available for health checks and other requests.
router = APIRouter(prefix="/api/v1", tags=["content-assets"])
HEADERS = {
    "Cache-Control": "private, no-store",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    "X-Content-Type-Options": "nosniff",
}


@router.get(
    "/content-assets/{content_kind}/{stable_key}/{asset_key}",
    operation_id="getContentAsset",
    response_class=FileResponse,
    summary="Return an authenticated validated lesson or question diagram",
)
def content_asset(
    request: Request,
    content_kind: Literal["lesson", "question", "gat_question", "gat_test", "gat_practice", "maths_mock"],
    stable_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    asset_key: Annotated[str, Path(pattern=r"^[a-z0-9-]+$")],
    _learner: LearnerDependency,
) -> Response:
    """GAT pictures live in the database. Learners name their own session and the picture's hash,
    so a URL never says which question of the bank it belongs to."""
    try:
        if content_kind == "maths_mock":
            from uuid import UUID

            from .maths_mocks import repository, safe
            try:
                owner = UUID(stable_key)
            except ValueError as exc:
                raise HTTPException(404) from exc
            data, media_type = safe(lambda: repository(request).asset(_learner.learner_id, owner, asset_key))
            return Response(data, media_type=media_type, headers=HEADERS)
        if content_kind.startswith("gat_"):
            return Response(
                gat_picture(
                    request.app.state.settings,
                    _learner,
                    request.app.state.course_catalogue,
                    content_kind,
                    stable_key,
                    asset_key,
                ),
                media_type="image/svg+xml",
                headers=HEADERS,
            )
        authorize_content_asset(
            request.app.state.settings, _learner, request.app.state.course_catalogue,
            content_kind, stable_key, asset_key,
        )
        path, asset = request.app.state.course_catalogue.content_asset(
            content_kind, stable_key, asset_key
        )
    except CatalogueError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": exc.code, "message": str(exc)},
        ) from exc
    media_type = {
        "svg": "image/svg+xml",
        "png": "image/png",
        "webp": "image/webp",
    }[asset.format]
    return FileResponse(
        path,
        media_type=media_type,
        headers=HEADERS,
    )
