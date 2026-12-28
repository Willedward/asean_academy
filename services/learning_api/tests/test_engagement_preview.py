"""Exercise the test-only learner boundary without a database."""

from dataclasses import replace
from uuid import uuid4

import pytest
from test_admin_analytics import request

from learning_api.abuse import POLICIES, InMemoryRateLimiter
from learning_api.config import Settings
from learning_api.identity import AuthenticatedLearner, StaticTokenVerifier
from learning_api.main import create_app
from learning_api.routers.engagement_preview import repository

BASE = "/api/v1/test/engagement"


def application(url, learner, **others):
    app = create_app(
        Settings(
            environment="test",
            cors_origins=("http://localhost:3000",),
            log_level="ERROR",
            database_url=url,
            e2e_auth_secret="synthetic-engagement-test-secret-32-characters",
            engagement_test_preview_enabled=True,
        ),
        token_verifier=StaticTokenVerifier(
            {
                token: AuthenticatedLearner(identity, "authenticated", source="e2e_signed")
                for token, identity in {"learner": learner, **others}.items()
            }
            | {"normal": AuthenticatedLearner(learner, "authenticated", source="supabase")}
        ),
    )
    app.state.rate_limiter = InMemoryRateLimiter()
    return app


@pytest.fixture
def app():
    return application("postgresql://postgres@127.0.0.1/engagement_test", str(uuid4()))


@pytest.mark.parametrize(
    "changes",
    [
        {"environment": "production"},
        {"environment": "preview"},
        {"environment": "development"},
        {"engagement_test_preview_enabled": False},
        {"e2e_auth_secret": None},
        {"database_url": "postgresql://postgres@remote.example/engagement_test"},
        {"development_learner_id": "development"},
    ],
)
def test_preview_gate_runs_before_storage(app, changes):
    app.state.settings = replace(app.state.settings, **changes)
    for method, path in (("GET", "progress"), ("GET", "standings"), ("PUT", "opt-in")):
        response = request(app, method, f"{BASE}/{path}", "learner")
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "engagement_preview_disabled"
        assert response.headers["cache-control"] == "private, no-store"


@pytest.mark.parametrize("token,status", [("invalid", 401), ("normal", 403)])
def test_signed_test_identity_required(app, token, status):
    response = request(app, "GET", f"{BASE}/progress", token)
    assert response.status_code == status
    assert response.headers["cache-control"] == "private, no-store"


def test_opt_in_rejects_caller_supplied_identity_cohort_and_rewards(app):
    for payload in (
        {"opted_in": "true"},
        {"opted_in": True, "learner_id": str(uuid4())},
        {"opted_in": True, "league_key": "other-cohort"},
        {"opted_in": True, "points": 999},
    ):
        assert request(app, "PUT", f"{BASE}/opt-in", "learner", json=payload).status_code == 422


@pytest.mark.parametrize(
    "method,path,policy",
    [
        ("GET", "progress", "learner_page_read"),
        ("PUT", "opt-in", "learner_progress_write"),
    ],
)
def test_preview_reads_and_preference_writes_are_rate_limited(
    app, monkeypatch, method, path, policy
):
    monkeypatch.setitem(POLICIES, policy, replace(POLICIES[policy], limit=1))

    class Repo:
        def summary(self, _learner):
            raise RuntimeError("storage interrupted")

        def set_opt_in(self, _learner, league, preference):
            return {"league_key": league, "opted_in": preference, "public_alias": None}

    app.dependency_overrides[repository] = Repo
    first = request(app, method, f"{BASE}/{path}", "learner", json={"opted_in": True})
    assert first.status_code == (500 if method == "GET" else 200)
    blocked = request(app, method, f"{BASE}/{path}", "learner", json={"opted_in": True})
    assert blocked.status_code == 429 and int(blocked.headers["retry-after"]) > 0
    assert blocked.headers["cache-control"] == "private, no-store"


def test_map_reads_do_not_use_up_the_practice_hint_budget(app, monkeypatch):
    """Glitch check 25 Dec: about 30 map visits locked kids out of hints and mistake saves."""
    monkeypatch.setitem(POLICIES, "practice_support", replace(POLICIES["practice_support"], limit=1))

    class Repo:
        def summary(self, _learner):
            return {}

    app.dependency_overrides[repository] = Repo
    for _ in range(3):
        assert request(app, "GET", f"{BASE}/progress", "learner").status_code != 429
    limiter = app.state.rate_limiter
    assert all(key[0] != "practice_support" for key in limiter._buckets)
