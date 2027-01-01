"""Administrator authentication, safe contracts and non-cacheable GAT summaries."""

import pytest
from test_admin_analytics import STUDENT_ID, application, request

from learning_api.admin_repository import BetaOperationsError


@pytest.mark.parametrize(
    "path", ["/api/v1/admin/gat/inventory", f"/api/v1/admin/students/{STUDENT_ID}/gat-progress"]
)
@pytest.mark.parametrize("token,status", [("student-token", 403), ("invalid-token", 401)])
def test_outsiders_cannot_read_gat_administration(path, token, status):
    app, _ = application()
    response = request(app, "GET", path, token)
    assert response.status_code == status
    assert response.headers["cache-control"] == "private, no-store"


@pytest.mark.parametrize("token", ["content-admin-token", "academic-admin-token"])
def test_staff_can_read_allowlisted_draft_inventory_and_progress(token):
    app, repository = application()
    repository.gat_inventory = lambda: {
        "available": True,
        "draft_only": True,
        "release_authorized": False,
        "inventory_fingerprint": "a" * 64,
        "purposes": [],
    }
    repository.gat_progress = lambda learner: {
        "learner_id": learner,
        "available": True,
        "draft_preview_only": True,
        "purposes": [],
    }
    inventory = request(app, "GET", "/api/v1/admin/gat/inventory", token)
    progress = request(app, "GET", f"/api/v1/admin/students/{STUDENT_ID}/gat-progress", token)
    # A student's GAT activity is for academic admins only (security audit M1, Jan 2027).
    if token == "content-admin-token":
        assert progress.status_code == 403
        responses = (inventory,)
    else:
        responses = (inventory, progress)
    for response in responses:
        assert response.status_code == 200
        assert response.headers["cache-control"] == "private, no-store"
        assert "PRIVATE" not in response.text and "answers" not in response.text
    assert inventory.json()["release_authorized"] is False


def test_gat_repository_failure_is_safe_and_noncacheable():
    app, repository = application()

    def fail():
        raise RuntimeError("PRIVATE database and credentials")

    repository.gat_inventory = fail
    response = request(app, "GET", "/api/v1/admin/gat/inventory", "academic-admin-token")
    assert response.status_code == 500
    assert response.headers["cache-control"] == "private, no-store"
    assert "PRIVATE" not in response.text


def test_partial_schema_is_an_unavailable_error_not_an_empty_inventory():
    app, repository = application()

    def fail():
        raise BetaOperationsError("gat_schema_incomplete", "The GAT schema is incomplete.", 503)

    repository.gat_inventory = fail
    response = request(app, "GET", "/api/v1/admin/gat/inventory", "content-admin-token")
    assert (
        response.status_code == 503 and response.json()["error"]["code"] == "gat_schema_incomplete"
    )


def test_unexpected_private_fields_fail_the_strict_response_contract():
    app, repository = application()
    repository.gat_inventory = lambda: {
        "available": True,
        "draft_only": True,
        "release_authorized": False,
        "inventory_fingerprint": "a" * 64,
        "purposes": [],
        "payload": "PRIVATE checker",
    }
    response = request(app, "GET", "/api/v1/admin/gat/inventory", "academic-admin-token")
    assert response.status_code == 500
    assert "PRIVATE" not in response.text
    assert response.headers["cache-control"] == "private, no-store"
