#!/usr/bin/env python3
"""Export founder essay marks as the anchor package the calibration evaluator expects.

Each anchor's educator levels are the agreed (resolved) mark when one is recorded,
otherwise the rounded-half-up mean of every marker's bands. ``candidate_runs`` is left
empty: captured provider outputs are added when a candidate model is run.

The output contains private essay text, so it must be written outside the Git repository.
Only a privacy-safe summary is printed.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from learning_api.essay_calibration_marking import (
    REQUIRED_MARKERS,
    PostgresEssayCalibrationMarkingRepository,
    build_anchor_package,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url-env", required=True)
    parser.add_argument("--output", type=Path, required=True, help="Private package path")
    parser.add_argument("--educator-reference", default="educator-ref-founders-round1")
    parser.add_argument("--provider-name", default="pending-candidate")
    parser.add_argument("--model-name", default="pending-candidate")
    parser.add_argument("--provider-policy-version", default="english-essay-feedback-policy-v1")
    parser.add_argument(
        "--min-markers",
        type=int,
        default=REQUIRED_MARKERS,
        help="Skip unresolved samples with fewer marks than this",
    )
    return parser.parse_args(argv)


def _inside_repository(path: Path) -> bool:
    try:
        path.resolve().relative_to(REPOSITORY_ROOT.resolve())
    except ValueError:
        return False
    return True


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if _inside_repository(args.output):
        print("Refusing to write private essays inside the Git repository.", file=sys.stderr)
        return 2
    database_url = os.environ.get(args.database_url_env, "").strip()
    if not database_url:
        print(f"Environment variable {args.database_url_env} is not set.", file=sys.stderr)
        return 2
    try:
        entries = PostgresEssayCalibrationMarkingRepository(database_url).export_entries()
    except Exception as exc:  # noqa: BLE001 - never echo connection strings
        print(f"Export failed ({type(exc).__name__}).", file=sys.stderr)
        return 1
    package, summary = build_anchor_package(
        entries,
        educator_reference=args.educator_reference,
        provider_name=args.provider_name,
        model_name=args.model_name,
        provider_policy_version=args.provider_policy_version,
        min_markers=args.min_markers,
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(package, indent=2, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
