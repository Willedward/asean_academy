"""Review saves have their own, larger per-account limit than other Admin writes."""

import typing

from learning_api import dependencies
from learning_api.abuse import POLICIES
from learning_api.routers import content_review


def test_review_save_limit_is_120_per_ten_minutes_per_account():
    policy = POLICIES["content_review_write"]
    assert (policy.limit, policy.window_seconds, policy.subject_kind) == (120, 600, "learner")
    assert POLICIES["admin_write"].limit == 30


def test_only_review_saves_use_the_review_limit():
    def limit_of(fn):
        return typing.get_type_hints(fn, include_extras=True)["_rate_limit"]

    review = dependencies.ContentReviewWriteRateLimitDependency
    admin = dependencies.AdminWriteRateLimitDependency
    assert limit_of(content_review.review_bulk_content) is review
    assert limit_of(content_review.review_content) is review
    assert limit_of(content_review.bulk_publication_request) is admin
    assert limit_of(content_review.lifecycle_request) is admin
