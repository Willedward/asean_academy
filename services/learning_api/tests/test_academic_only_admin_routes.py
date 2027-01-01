"""Security audit M1 (Jan 2027): free invitations and family details are for academic admins only.

Content admins review questions. They must not mint free-beta invitations, read waitlist WhatsApp numbers,
close a parent's deletion request, or open student, AI-usage and audit pages.
"""

from __future__ import annotations

import asyncio
from pathlib import Path

import httpx
import pytest

from learning_api.config import Settings
from learning_api.dependencies import beta_operations_repository
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app

ROOT = Path(__file__).resolve().parents[3]
ACADEMIC_ID = "00000000-0000-4000-8000-000000000291"
CONTENT_ID = "00000000-0000-4000-8000-000000000292"
SOME_ID = "00000000-0000-4000-8000-000000000293"

ACADEMIC_ONLY = [
    ("GET", "/api/v1/admin/invitations", None),
    ("POST", "/api/v1/admin/invitations", {"email": "child@example.test", "participant": "adult",
                                            "course_key": "g3-sec1-math", "expires_days": 7, "max_uses": 1}),
    ("POST", f"/api/v1/admin/invitations/{SOME_ID}/revoke", None),
    ("GET", "/api/v1/admin/waitlist", None),
    ("POST", f"/api/v1/admin/waitlist/{SOME_ID}/status", {"status": "withdrawn"}),
    ("GET", "/api/v1/admin/deletion-requests", None),
    ("POST", f"/api/v1/admin/deletion-requests/{SOME_ID}", {"status": "declined"}),
    ("GET", "/api/v1/admin/students", None),
    ("GET", f"/api/v1/admin/students/{SOME_ID}", None),
    ("GET", f"/api/v1/admin/students/{SOME_ID}/gat-progress", None),
    ("GET", f"/api/v1/admin/students/{SOME_ID}/parent-links", None),
    ("DELETE", f"/api/v1/admin/students/{SOME_ID}/parent-links/{SOME_ID}", None),
    ("GET", "/api/v1/admin/ai-usage", None),
    ("GET", "/api/v1/admin/ai-usage/csv", None),
    ("GET", "/api/v1/admin/audit-events", None),
]


class Roles:
    def role_for(self, learner_id: str) -> str:
        return {ACADEMIC_ID: "academic_admin", CONTENT_ID: "content_admin"}[learner_id]


@pytest.fixture(scope="module")
def app():
    app = create_app(
        Settings(environment="test", cors_origins=("http://localhost:3000",), log_level="INFO", repository_root=ROOT,
                 allow_draft_content=True, development_learner_id=None, rate_limits_enabled=False),
        token_verifier=StaticTokenVerifier({
            "academic": AuthenticatedLearner(ACADEMIC_ID, "authenticated"),
            "content": AuthenticatedLearner(CONTENT_ID, "authenticated"),
        }),
    )
    app.dependency_overrides[beta_operations_repository] = Roles
    return app


def call(app, method: str, path: str, token: str, body):
    async def send():
        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, headers={"Authorization": f"Bearer {token}"}, json=body)

    return asyncio.run(send())


@pytest.mark.parametrize(("method", "path", "body"), ACADEMIC_ONLY)
def test_content_admins_are_refused(app, method, path, body):
    response = call(app, method, path, "content", body)
    assert response.status_code == 403, response.text
    assert response.json()["error"]["code"] == "academic_administrator_required"


@pytest.mark.parametrize(("method", "path", "body"), ACADEMIC_ONLY)
def test_academic_admins_get_past_the_role_check(app, method, path, body):
    # This app has no database, so the route itself may be unavailable; it must not be the role check.
    response = call(app, method, path, "academic", body)
    assert response.status_code != 403, response.text
