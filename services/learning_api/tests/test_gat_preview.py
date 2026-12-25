"""Test-only gate, authentication, rate limits, strict contracts and safe errors."""

from dataclasses import replace
from uuid import uuid4

import pytest
from test_admin_analytics import request

from learning_api.abuse import POLICIES, InMemoryRateLimiter
from learning_api.config import Settings
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.local_test_database import local_test_database
from learning_api.main import create_app
from learning_api.routers.gat_preview import repository

BASE = "/api/v1/test/gat"
LEARNER, OTHER = str(uuid4()), str(uuid4())
SECRET = "synthetic-gat-preview-secret-32-characters"


def application(url="postgresql://postgres@127.0.0.1:55440/gat_test_unused"):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url=url,
            e2e_auth_secret=SECRET,
            gat_test_preview_enabled=True,
            allow_draft_content=True,
        ),
        token_verifier=StaticTokenVerifier(
            {
                "learner": AuthenticatedLearner(LEARNER, "authenticated", source="e2e_signed"),
                "other": AuthenticatedLearner(OTHER, "authenticated", source="e2e_signed"),
            }
        ),
    )
    app.state.rate_limiter = InMemoryRateLimiter()
    return app


@pytest.mark.parametrize(
    "changes",
    [
        {"environment": "production"},
        {"environment": "preview"},
        {"environment": "development"},
        {"gat_test_preview_enabled": False},
        {"e2e_auth_secret": None},
        {"database_url": None},
        {"database_url": "postgresql://remote.example/gat_test"},
        {"development_learner_id": LEARNER},
    ],
)
def test_gate_fails_closed_before_repository(changes):
    app = application()
    app.state.settings = replace(app.state.settings, **changes)

    def forbidden():
        raise AssertionError("Repository must not be constructed")

    app.dependency_overrides[repository] = forbidden
    for method, path in [
        ("GET", "/forms"),
        ("GET", "/progress"),
        ("POST", "/sessions"),
        ("GET", f"/sessions/{LEARNER}"),
        ("PUT", f"/sessions/{LEARNER}/responses/1"),
        ("POST", f"/sessions/{LEARNER}/submit"),
    ]:
        response = request(app, method, BASE + path, "learner")
        assert response.status_code == 404
        assert response.headers["cache-control"] == "private, no-store"


@pytest.mark.parametrize(
    "url",
    [
        None,
        "",
        "not a dsn",
        "dbname=gat_test",
        "host=127.0.0.1 dbname=live",
        "host=127.0.0.1 hostaddr=8.8.8.8 dbname=test",
        "host=127.0.0.1,example.com dbname=test",
        "service=live host=127.0.0.1 dbname=test",
    ],
)
def test_nonlocal_or_unnamed_database_rejected(url):
    assert not local_test_database(url)


def test_authentication_is_required():
    app = application()
    response = request(app, "GET", BASE + "/forms", "invalid")
    assert response.status_code == 401
    assert response.headers["cache-control"] == "private, no-store"


def test_reads_are_rate_limited_and_private_fields_cannot_escape():
    app = application()

    class Repo:
        def forms(self):
            return {"development_preview": True, "release_authorized": False, "forms": []}

    app.dependency_overrides[repository] = Repo
    # Page reads have their own budget, apart from hints and mistake reasons.
    for _ in range(POLICIES["learner_page_read"].limit):
        assert request(app, "GET", BASE + "/forms", "learner").status_code == 200
    blocked = request(app, "GET", BASE + "/forms", "learner")
    assert blocked.status_code == 429 and int(blocked.headers["retry-after"]) > 0
    assert request(app, "GET", BASE + "/forms", "other").status_code == 200
    Repo.forms = lambda self: {
        "development_preview": True,
        "release_authorized": False,
        "forms": [],
        "correct_choice": "PRIVATE",
    }
    response = request(app, "GET", BASE + "/forms", "other")
    assert response.status_code == 500 and "PRIVATE" not in response.text
    assert response.headers["cache-control"] == "private, no-store"


@pytest.mark.parametrize(
    "body",
    [
        {"choice": "B", "expected_revision": -1},
        {"choice": "B", "expected_revision": True},
        {"choice": "private", "expected_revision": 0},
        {"choice": "B", "expected_revision": 0, "learner_id": OTHER},
    ],
)
def test_invalid_saves_rejected_before_storage(body):
    app = application()
    app.dependency_overrides[repository] = lambda: object()
    response = request(
        app,
        "PUT",
        BASE + f"/sessions/{LEARNER}/responses/1",
        "learner",
        json=body,
        headers={"Idempotency-Key": "test-save"},
    )
    assert response.status_code == 422


def test_inherited_connection_overrides_cannot_retarget_preview(monkeypatch):
    url = "postgresql://postgres@127.0.0.1/gat_test"
    monkeypatch.setenv("PGHOSTADDR", "8.8.8.8")
    assert not local_test_database(url)
    monkeypatch.delenv("PGHOSTADDR")
    monkeypatch.setenv("PGSERVICE", "remote")
    assert not local_test_database(url)
