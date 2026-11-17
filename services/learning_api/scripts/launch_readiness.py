"""Generate source-only launch planning reports without credentials or database access."""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

from learning_api.launch_readiness import build_report, report_markdown

ROOT = Path(__file__).resolve().parents[3]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", choices=("free_beta", "paid_pilot"), required=True)
    parser.add_argument("--english-route", choices=("full", "core", "sprint"), required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument(
        "--report-only",
        action="store_true",
        help="Return 0 for a generated blocked report; never authorises release.",
    )
    args = parser.parse_args(argv)

    def git(*arguments):
        return subprocess.run(
            ["git", *arguments], cwd=ROOT, check=True, capture_output=True, text=True
        ).stdout.strip()

    report = build_report(
        ROOT,
        stage=args.stage,
        english_route=args.english_route,
        commit=git("rev-parse", "HEAD"),
        repository_clean=not git("status", "--porcelain", "--untracked-files=all"),
    )
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    (args.output_dir / "report.md").write_text(report_markdown(report))
    print(
        json.dumps(
            {
                "status": report["status"],
                "blockers": report["blockers"],
                "release_authorized": False,
            }
        )
    )
    return 0 if args.report_only or not report["blockers"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
