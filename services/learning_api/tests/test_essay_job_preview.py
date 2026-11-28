from dataclasses import replace
from uuid import uuid4

import pytest
from test_admin_analytics import request

from learning_api.abuse import InMemoryRateLimiter
from learning_api.config import Settings
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app


def preview_app(url, learner):
    settings = Settings(
        environment="test",
        cors_origins=(),
        log_level="ERROR",
        e2e_auth_secret="synthetic-essay-preview-secret-32-characters",
        database_url=url,
        essay_job_test_preview_enabled=True,
    )
    app = create_app(
        settings,
        token_verifier=StaticTokenVerifier(
            {
                "learner": AuthenticatedLearner(learner, "authenticated", source="e2e_signed"),
                "outsider": AuthenticatedLearner(
                    str(uuid4()), "authenticated", source="e2e_signed"
                ),
                "ordinary": AuthenticatedLearner(learner, "authenticated", source="supabase"),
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
        {"e2e_auth_secret": None},
        {"essay_job_test_preview_enabled": False},
        {"development_learner_id": str(uuid4())},
        {"database_url": "postgresql://remote.example/essay_test"},
        {"database_url": "postgresql://localhost/production"},
    ],
)
def test_test_gate_precedes_auth_and_storage(changes):
    app = preview_app("postgresql://127.0.0.1/essay_test", str(uuid4()))
    app.state.settings = replace(app.state.settings, **changes)
    for method in ("GET", "POST"):
        result = request(app, method, f"/api/v1/test/essay-jobs/{uuid4()}", "learner", json={})
        assert result.status_code == 404
        assert result.json()["error"]["code"] == "essay_preview_disabled"
        assert result.headers["cache-control"] == "private, no-store"


def test_preview_requires_test_identity_and_server_owns_worker_parameters():
    app = preview_app("postgresql://127.0.0.1/essay_test", str(uuid4()))
    path = f"/api/v1/test/essay-jobs/{uuid4()}"
    assert request(app, "GET", path, "ordinary").status_code == 403
    assert request(app, "GET", path, "invalid").status_code == 401
    assert request(app, "POST", path, "learner", json={"model": "other"}).status_code == 422
