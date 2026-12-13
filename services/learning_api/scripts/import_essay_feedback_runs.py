#!/usr/bin/env python3
"""Import captured candidate essay-feedback runs for founder judging (idempotent).

Reads one ``runs-<model>.json`` written by ``capture_essay_calibration_runs.py``. Each anchor
must match a sample essay already imported with ``import_essay_calibration_samples.py``.
Runs are upserted by (model, essay, run number); a judged run cannot change.

The database URL is read from the named environment variable and is never printed. Essay
text and model output are never printed either; output is counts only.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from pydantic import ValidationError

from learning_api.essay_feedback_judging import (
    FeedbackJudgingError,
    PostgresEssayFeedbackJudgingRepository,
    parse_runs_package,
)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--file", type=Path, required=True, help="Private runs-<model>.json")
    parser.add_argument(
        "--database-url-env",
        required=True,
        help="Name of the environment variable that holds the database URL",
    )
    parser.add_argument(
        "--model-name",
        default=None,
        help="Store under this model name instead of the file's (needed for dry-run files)",
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="Validate the file without touching the database"
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        source = json.loads(args.file.read_text(encoding="utf-8"))
        package = parse_runs_package(source, model_name=args.model_name)
    except (OSError, json.JSONDecodeError, ValidationError, TypeError):
        # Validation details can echo essay text, so keep the message generic.
        print("Runs file is missing or invalid; nothing was imported.", file=sys.stderr)
        return 2
    except FeedbackJudgingError as exc:
        print(f"{exc.code}: {exc}", file=sys.stderr)
        return 2
    runs = len(package["candidate_runs"])
    if args.dry_run:
        print(f"Validated {runs} runs for {package['model_name']}; dry run, nothing imported.")
        return 0
    database_url = os.environ.get(args.database_url_env, "").strip()
    if not database_url:
        print(f"Environment variable {args.database_url_env} is not set.", file=sys.stderr)
        return 2
    try:
        result = PostgresEssayFeedbackJudgingRepository(database_url).import_package(package)
    except FeedbackJudgingError as exc:
        print(f"{exc.code}: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001 - never echo connection strings
        print(f"Import failed ({type(exc).__name__}); nothing was imported.", file=sys.stderr)
        return 1
    counts = result["runs"]
    print(
        f"Imported {runs} runs for {result['model']} ({result['blind_label']} to markers; "
        f"package {result['package']}): {counts['inserted']} inserted, "
        f"{counts['updated']} updated, {counts['unchanged']} unchanged."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
