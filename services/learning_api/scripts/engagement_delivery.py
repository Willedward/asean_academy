"""Reconcile and drain a bounded batch of test XP completions in a disposable database."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from learning_api.course_catalogue import CourseCatalogue
from learning_api.engagement_delivery import EngagementDeliveryRepository


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-jobs", type=int, default=100)
    args = parser.parse_args(argv)
    if os.getenv("ASEAN_ACADEMY_ENV") not in {"development", "test"}:
        parser.error("Use ASEAN_ACADEMY_ENV=development or test")
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        parser.error("TEST_DATABASE_URL must identify a disposable database")
    if not 1 <= args.max_jobs <= 100:
        parser.error("max-jobs must be between 1 and 100")
    repository = EngagementDeliveryRepository(
        url, CourseCatalogue(Path(__file__).resolve().parents[3], allow_drafts=False)
    )
    try:
        capture = repository.reconcile(max_jobs=args.max_jobs)
        delivery = repository.drain(max_jobs=args.max_jobs)
        print(json.dumps({**capture, **delivery, "queue": repository.status()}))
    except Exception as error:
        print(json.dumps({"status": "delivery_error", "error_type": type(error).__name__}))
        return 2
    return 1 if delivery["retryable"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
