"""The mentoring admin pages hold mentor pay, pack payment references, private ratings, child-safety worries and
the mentor view log: academic admins only, never content-only admins (the same check as the payment routes)."""

from __future__ import annotations

import asyncio
import re
from pathlib import Path

import httpx

from learning_api import mentoring
from learning_api.config import Settings
from learning_api.dependencies import beta_operations_repository
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

ROOT = Path(__file__).resolve().parents[3]
ACADEMIC_ID = "00000000-0000-4000-8000-000000000191"
CONTENT_ID = "00000000-0000-4000-8000-000000000192"
SAMPLE = {"mentor_id": "00000000-0000-4000-8000-000000000193", "invite_id": "00000000-0000-4000-8000-000000000194",
          "session_id": "00000000-0000-4000-8000-000000000195", "concern_id": "00000000-0000-4000-8000-000000000196",
          "review_id": "00000000-0000-4000-8000-000000000197", "version_id": "1", "month": "2027-01-01"}


class Roles:
    def role_for(self, learner_id: str) -> str:
        return {ACADEMIC_ID: "academic_admin", CONTENT_ID: "content_admin"}[learner_id]


class AnyRepo:
    def __getattr__(self, name):
        return lambda *args, **kwargs: {}


def application():
    app = create_app(
        Settings(environment="test", cors_origins=("http://localhost:3000",), log_level="INFO", repository_root=ROOT,
                 allow_draft_content=True, development_learner_id=None, mentoring_enabled=True),
        token_verifier=StaticTokenVerifier({
            "academic": AuthenticatedLearner(ACADEMIC_ID, "authenticated"),
            "content": AuthenticatedLearner(CONTENT_ID, "authenticated"),
        }),
    )
    app.dependency_overrides[beta_operations_repository] = Roles
    app.dependency_overrides[mentoring._repository] = AnyRepo
    return app


def request(app, method: str, path: str, token: str):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers={"Authorization": f"Bearer {token}"}, json={})

    return asyncio.run(send())


def admin_routes():
    for route in mentoring.admin_router.routes:
        path = route.path
        if path.startswith("/api/v1/admin/mentoring"):
            for method in route.methods:
                yield method, re.sub(r"\{(\w+)\}", lambda m: SAMPLE[m.group(1)], path)


def test_every_mentoring_admin_route_refuses_content_only_admins():
    app = application()
    routes = list(admin_routes())
    assert len(routes) >= 12
    for method, path in routes:
        denied = request(app, method, path, "content")
        assert denied.status_code == 403, (method, path)
        assert denied.json()["error"]["code"] == "academic_administrator_required", (method, path)


def test_academic_admins_can_open_the_mentoring_admin_page():
    app = application()
    assert request(app, "GET", "/api/v1/admin/mentoring", "academic").status_code == 200


def test_every_mentoring_write_route_is_rate_limited():
    """Security audit L4 (Jan 2027): a parent or mentor must not be able to flood the team or a child."""
    writes = [route for route in mentoring.router.routes if route.methods & {"POST", "PUT", "PATCH", "DELETE"}]
    assert len(writes) >= 19
    for route in writes:
        names = {dependency.name for dependency in route.dependant.dependencies}
        assert "_rate_limit" in names, route.path
