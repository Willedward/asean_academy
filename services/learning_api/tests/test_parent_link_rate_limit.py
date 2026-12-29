"""Typing a child's link code is rate limited per parent account and per network (security review L4)."""

from __future__ import annotations

from test_admin import request

from learning_api.config import Settings
from learning_api.dependencies import current_learner
from learning_api.identity import AuthenticatedLearner
from learning_api.main import create_app

PARENTS = ("00000000-0000-4000-8000-00000000000a", "00000000-0000-4000-8000-00000000000b")


def _app():
    app = create_app(Settings(environment="test", cors_origins=(), log_level="INFO", rate_limits_enabled=True,
                              abuse_hash_secret="synthetic-parent-link-secret-with-32-chars"))
    return app


def _as(app, learner_id):
    app.dependency_overrides[current_learner] = lambda: AuthenticatedLearner(
        learner_id, "authenticated", f"{learner_id}@example.test")


def _link(app):
    return request(app, "POST", "/api/v1/parent/links", json={"code": "NS-ABCD-EFGH", "display_name": "Ibu"})


def test_parent_linking_is_limited_per_account():
    app = _app()
    _as(app, PARENTS[0])
    statuses = [_link(app).status_code for _ in range(11)]
    # Without a database the route answers 503, but only after the limit is checked.
    assert statuses[:10] == [503] * 10 and statuses[10] == 429
    _as(app, PARENTS[1])  # Another parent on another account still gets through.
    assert _link(app).status_code == 503


def test_parent_linking_is_limited_per_network():
    app = _app()
    statuses = []
    for index in range(31):
        _as(app, f"00000000-0000-4000-8000-{index:012d}")
        statuses.append(_link(app).status_code)
    assert statuses[:30] == [503] * 30 and statuses[30] == 429
