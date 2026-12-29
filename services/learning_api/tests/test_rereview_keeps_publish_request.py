"""Re-approving published content must not strand its publish request (Dec 2026 deploy failure)."""

from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest

from learning_api.content_review import _serialize_item

T0 = datetime(2026, 12, 1, tzinfo=UTC)


def _item(status):
    return SimpleNamespace(
        kind="question", stable_key="g1-l1-001", fingerprint="fp", revision=3,
        source_hash="h", title="t", source_status=status, difficulty=2,
        outcome_code=None, position=1, batch_id="b", unit_key="g1",
        route_keys=(), review_dependencies=(), model=None,
    )


def _review(dimension, at):
    return {
        "dimension": dimension, "decision": "approved", "reviewer_id": "r",
        "reviewer_email": "r@example.com", "reviewer_role": "admin", "notes": "ok",
        "created_at": at,
    }


def _state(status):
    later = T0 + timedelta(days=5)
    reviews = {
        ("question", "g1-l1-001", "fp", "mathematics"): _review("mathematics", later),
        ("question", "g1-l1-001", "fp", "editorial"): _review("editorial", later),
    }
    lifecycle = {
        ("question", "g1-l1-001", "fp"): {
            "lifecycle_request_id": 1, "action": "publish", "requested_by": "r",
            "requester_email": "r@example.com", "reason": "first", "created_at": T0,
        }
    }
    return _serialize_item(_item(status), reviews, lifecycle)


def test_published_item_keeps_its_request_after_reapproval():
    assert _state("published")["lifecycle_request"]["action"] == "publish"


@pytest.mark.parametrize("status", ["draft", "reviewed"])
def test_unpublished_item_still_needs_a_fresh_request(status):
    serialized = _state(status)
    assert serialized["lifecycle_request"] is None
    assert serialized["can_request_publication"]
