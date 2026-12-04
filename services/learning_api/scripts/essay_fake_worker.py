"""Drain a bounded batch of development-fake essay attempts in a disposable database."""

from __future__ import annotations

import argparse
import json
import os

from learning_api.english_essay_fake_worker import run_fake_batch
from learning_api.english_essay_provider_repository import (
    PostgresEnglishEssayProviderFeedbackRepository,
)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-jobs", type=int, default=10)
    parser.add_argument("--lease-seconds", type=int, default=60)
    parser.add_argument(
        "--scenario",
        choices=("success", "timeout", "malformed", "evidence_mismatch"),
        default="success",
    )
    args = parser.parse_args(argv)
    if os.getenv("ASEAN_ACADEMY_ENV") not in {"development", "test"}:
        parser.error("Use ASEAN_ACADEMY_ENV=development or test")
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        parser.error("TEST_DATABASE_URL must identify a disposable development database")
    try:
        result = run_fake_batch(
            PostgresEnglishEssayProviderFeedbackRepository(url),
            max_jobs=args.max_jobs,
            lease_seconds=args.lease_seconds,
            scenario=args.scenario,
        )
    except Exception as error:
        # Driver exceptions may contain SQL/connection strings. Only the class is safe.
        print(json.dumps({"status": "worker_error", "error_type": type(error).__name__}))
        return 2
    print(json.dumps(result))
    return 1 if result["failed"] or result["recovered"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
