#!/usr/bin/env python3
"""Export founder feedback judgements as runs-<model>.json packages for the evaluator.

Each captured run's ``human_observation`` is merged from every marker's judgement. When
markers disagree the rule is conservative, fail if either says fail: tone and safety pass
only if every marker passed them, usefulness is the least useful rating given, the false
claim count is the highest recorded and a case counts as recognised only if every marker
ticked it.

Runs with fewer than ``--min-markers`` judgements are refused: nothing is written for that
model and the count is printed. ``--allow-incomplete`` leaves those runs out instead (the
evaluator then reports incomplete coverage, so the gate cannot pass).

Output contains private essays and model text, so it must be written outside the Git
repository. Only a privacy-safe summary is printed.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from learning_api.essay_feedback_judging import (
    REQUIRED_MARKERS,
    FeedbackJudgingError,
    PostgresEssayFeedbackJudgingRepository,
    build_runs_package,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--database-url-env", required=True)
    parser.add_argument("--output-dir", type=Path, required=True, help="Private output folder")
    parser.add_argument(
        "--model", action="append", default=None, help="Model to export (repeat; default all)"
    )
    parser.add_argument(
        "--min-markers",
        type=int,
        default=REQUIRED_MARKERS,
        help=f"Judgements every run needs (default {REQUIRED_MARKERS})",
    )
    parser.add_argument(
        "--allow-incomplete",
        action="store_true",
        help="Leave out runs with too few judgements instead of refusing",
    )
    return parser.parse_args(argv)


def inside_repository(path: Path) -> bool:
    try:
        path.resolve().relative_to(REPOSITORY_ROOT.resolve())
    except ValueError:
        return False
    return True


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if inside_repository(args.output_dir):
        print("Refusing to write private essays inside the Git repository.", file=sys.stderr)
        return 2
    if args.min_markers < 1:
        print("--min-markers must be at least 1.", file=sys.stderr)
        return 2
    database_url = os.environ.get(args.database_url_env, "").strip()
    if not database_url:
        print(f"Environment variable {args.database_url_env} is not set.", file=sys.stderr)
        return 2
    try:
        entries = PostgresEssayFeedbackJudgingRepository(database_url).export_entries(args.model)
    except FeedbackJudgingError as exc:
        print(f"{exc.code}: {exc}", file=sys.stderr)
        return 2
    except Exception as exc:  # noqa: BLE001 - never echo connection strings
        print(f"Export failed ({type(exc).__name__}).", file=sys.stderr)
        return 1
    if not entries:
        print("No imported runs to export.", file=sys.stderr)
        return 1

    summaries = []
    ok = True
    for run_set, samples, runs, judgements in entries:
        try:
            package, summary = build_runs_package(
                run_set,
                samples,
                runs,
                judgements,
                min_markers=args.min_markers,
                allow_incomplete=args.allow_incomplete,
            )
        except FeedbackJudgingError as exc:
            summaries.append({"model": run_set["model_name"], "error": exc.code})
            ok = False
            continue
        if package is None:
            summary["output_file"] = None
            summary["refused"] = (
                f"{summary['runs_below_min_markers']} runs have fewer than "
                f"{args.min_markers} judgements"
            )
            ok = False
        else:
            args.output_dir.mkdir(parents=True, exist_ok=True)
            target = args.output_dir / f"runs-{run_set['model_name']}.json"
            target.write_text(json.dumps(package, indent=2, ensure_ascii=False) + "\n", "utf-8")
            summary["output_file"] = target.name
            ok = ok and summary["evaluator_accepts_package"]
        summaries.append(summary)
    print(json.dumps(summaries, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
