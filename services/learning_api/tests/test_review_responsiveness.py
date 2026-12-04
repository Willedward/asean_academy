"""Slow reviewer/asset work must not starve HTTP health and readiness requests."""

import asyncio
from threading import Event, Timer

import httpx
import pytest

from learning_api import dependencies
from learning_api.admin_repository import BetaOperationsError
from learning_api.config import Settings
from learning_api.course_catalogue import CatalogueError
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app
from learning_api.routers import content_assets, content_review

REVISION = {
    "source_revision": 1,
    "source_content_sha256": "a" * 64,
    "review_fingerprint": "b" * 64,
}
SELECTION = {
    "scope": "batch",
    "scope_key": "g3-sec1-g1-diagnostic-b001",
    "targets": [{**REVISION, "content_kind": "question", "stable_key": "example"}],
}
DECISION = {
    "dimension": "editorial",
    "decision": "changes_requested",
    "notes": "Test only correction",
}
BASE = "/api/v1/admin/content"


@pytest.mark.parametrize(
    "module,function,method,path,body",
    [
        (content_review, "list_review_queue", "GET", BASE, None),
        (content_review, "list_review_queue", "GET", BASE + "/corrections", None),
        (
            content_review,
            "route_release_manifest",
            "GET",
            BASE + "/release-manifest?route_key=example",
            None,
        ),
        (content_review, "bulk_reviewer_preview", "POST", BASE + "/bulk-review-preview", SELECTION),
        (
            content_review,
            "record_bulk_reviews",
            "POST",
            BASE + "/bulk-reviews",
            {**SELECTION, **DECISION, "confirmed": True},
        ),
        (content_review, "student_preview", "GET", BASE + "/question/example/preview", None),
        (
            content_review,
            "reviewer_preview",
            "GET",
            BASE + "/question/example/review-preview",
            None,
        ),
        (
            content_review,
            "record_review",
            "POST",
            BASE + "/question/example/reviews",
            {**REVISION, **DECISION},
        ),
        (
            content_review,
            "request_lifecycle",
            "POST",
            BASE + "/question/example/lifecycle-requests",
            {**REVISION, "action": "retire", "reason": "Test only retirement"},
        ),
        (
            content_assets,
            "authorize_content_asset",
            "GET",
            "/api/v1/content-assets/question/example/diagram",
            None,
        ),
    ],
)
def test_health_and_readiness_respond_before_slow_review_work_finishes(
    monkeypatch,
    module,
    function,
    method,
    path,
    body,
):
    entered, release, watchdog_fired = Event(), Event(), Event()
    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO"))
    learner = AuthenticatedLearner("00000000-0000-4000-8000-000000000010", "academic_admin")
    # Isolate scheduling from auth/DB setup; real access boundaries have separate tests.
    for dependency in (
        dependencies.current_learner,
        dependencies.admin_learner,
        dependencies.academic_admin_learner,
    ):
        app.dependency_overrides[dependency] = lambda: learner
    app.dependency_overrides[dependencies.admin_analytics_repository] = lambda: object()

    def blocked(*args, **kwargs):
        entered.set()
        release.wait(timeout=10)
        error = CatalogueError if module is content_assets else BetaOperationsError
        raise error("review_content_invalid", "Synthetic validation failure", 503)

    monkeypatch.setattr(module, function, blocked)

    def unblock_on_regression():
        # A blocking async handler would prevent asyncio's own timeout from firing.
        watchdog_fired.set()
        release.set()

    async def exercise():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            pending = asyncio.create_task(client.request(method, path, json=body))
            try:
                assert await asyncio.to_thread(entered.wait, 3), "Handler was not reached"
                responses = await asyncio.wait_for(
                    asyncio.gather(
                        client.get("/api/v1/health"),
                        client.get("/api/v1/ready"),
                    ),
                    timeout=2,
                )
                assert not watchdog_fired.is_set(), "Review work blocked the event loop"
                assert not pending.done(), "Health must respond while review work is still pending"
                assert [response.status_code for response in responses] == [200, 200]
            finally:
                release.set()
                response = await pending
            assert response.status_code == 503
            assert response.json()["error"]["code"] == "review_content_invalid"
            assert response.headers["X-Request-ID"] == response.json()["error"]["request_id"]

    watchdog = Timer(5, unblock_on_regression)
    watchdog.start()
    try:
        asyncio.run(exercise())
    finally:
        release.set()
        watchdog.cancel()
        watchdog.join()
