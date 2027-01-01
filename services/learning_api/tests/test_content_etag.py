import asyncio
from pathlib import Path

import httpx

from learning_api.config import Settings
from learning_api.course_catalogue import CourseCatalogue
from learning_api.main import create_app

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


_APPLICATION = None


def _application():
    # Loading the content takes seconds; one app serves every request in this module.
    global _APPLICATION
    if _APPLICATION is None:
        _APPLICATION = create_app(
            Settings(
                environment="test",
                cors_origins=("http://localhost:3000",),
                log_level="INFO",
                repository_root=REPOSITORY_ROOT,
                allow_draft_content=True,
                development_learner_id="development-learner",
            )
        )
    return _APPLICATION


def _client_get(path: str, headers: dict | None = None):
    application = _application()

    async def request():
        transport = httpx.ASGITransport(app=application, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.get(path, headers=headers or {})

    return asyncio.run(request())


CONTENT_PATHS = ("/api/v1/lessons/n1-lesson-01", "/api/v1/courses")


def test_content_reads_send_a_strong_etag_and_revalidate_privately():
    for path in CONTENT_PATHS:
        response = _client_get(path)
        assert response.status_code == 200
        etag = response.headers["etag"]
        assert etag.startswith('"') and etag.endswith('"') and not etag.startswith("W/")
        assert response.headers["cache-control"] == "private, no-cache"


def test_matching_if_none_match_returns_304_without_a_body():
    for path in CONTENT_PATHS:
        etag = _client_get(path).headers["etag"]
        for header in (etag, f'"other", {etag}', f"W/{etag}"):
            revalidated = _client_get(path, {"If-None-Match": header})
            assert revalidated.status_code == 304
            assert revalidated.content == b""
            assert revalidated.headers["etag"] == etag
            assert revalidated.headers["cache-control"] == "private, no-cache"


def test_stale_if_none_match_returns_the_full_body():
    for path in CONTENT_PATHS:
        fresh = _client_get(path)
        stale = _client_get(path, {"If-None-Match": '"stale-revision"'})
        assert stale.status_code == 200
        assert stale.json() == fresh.json()
        assert stale.headers["etag"] == fresh.headers["etag"]


def test_body_is_unchanged_from_the_catalogue_model():
    catalogue = CourseCatalogue(REPOSITORY_ROOT, allow_drafts=True)
    assert _client_get("/api/v1/courses").json() == catalogue.course_registry().model_dump(mode="json")
    assert _client_get("/api/v1/lessons/n1-lesson-01").json() == catalogue.lesson(
        "n1-lesson-01"
    ).model_dump(mode="json")


def test_learner_specific_reads_send_no_etag():
    for path in ("/api/v1/courses/g3-sec1-math/map", "/api/v1/progress", "/api/v1/learning-home"):
        response = _client_get(path, {"If-None-Match": "*"})
        assert response.status_code == 200, path
        assert "etag" not in response.headers
        assert response.headers.get("cache-control") != "private, no-cache"


def test_errors_are_not_given_an_etag():
    response = _client_get("/api/v1/lessons/not-a-lesson", {"If-None-Match": "*"})
    assert response.status_code == 404
    assert "etag" not in response.headers
