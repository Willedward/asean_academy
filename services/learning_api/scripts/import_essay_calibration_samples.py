#!/usr/bin/env python3
"""Import private calibration sample essays (idempotent upsert by sample key).

The database URL is read from the named environment variable and is never printed.
Essay text is never printed either; output is counts only.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from pydantic import ValidationError

from learning_api.essay_calibration_marking import (
    EssayMarkingError,
    PostgresEssayCalibrationMarkingRepository,
    SampleImportFile,
    resolve_samples,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, required=True, help="Private sample JSON file")
    parser.add_argument(
        "--database-url-env",
        required=True,
        help="Name of the environment variable that holds the database URL",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate the file and resolve prompts without touching the database",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        source = SampleImportFile.model_validate(json.loads(args.file.read_text(encoding="utf-8")))
        samples = resolve_samples(source, REPOSITORY_ROOT)
    except (OSError, json.JSONDecodeError, ValidationError):
        # Validation details can echo essay text, so keep the message generic.
        print("Sample file is missing or invalid; nothing was imported.", file=sys.stderr)
        return 2
    except EssayMarkingError as exc:
        print(f"{exc.code}: {exc}", file=sys.stderr)
        return 2
    if args.dry_run:
        print(f"Validated {len(samples)} samples; dry run, nothing was imported.")
        return 0
    database_url = os.environ.get(args.database_url_env, "").strip()
    if not database_url:
        print(f"Environment variable {args.database_url_env} is not set.", file=sys.stderr)
        return 2
    try:
        counts = PostgresEssayCalibrationMarkingRepository(database_url).upsert_samples(samples)
    except EssayMarkingError as exc:
        print(f"{exc.code}: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001 - never echo connection strings
        print(f"Import failed ({type(exc).__name__}); nothing was imported.", file=sys.stderr)
        return 1
    print(
        f"Imported {len(samples)} samples: {counts['inserted']} inserted, "
        f"{counts['updated']} updated, {counts['unchanged']} unchanged."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
