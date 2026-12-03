"""Generate read-only launch observations; missing evidence never authorises release."""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
from pathlib import Path

from learning_api.launch_readiness import build_report, report_markdown
from learning_api.launch_readiness_adapters import OBSERVABLE_ENVIRONMENTS

ROOT = Path(__file__).resolve().parents[3]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", choices=("free_beta", "paid_pilot"), required=True)
    parser.add_argument("--english-route", choices=("full", "core", "sprint"), required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument(
        "--candidate-sha", help="Exact 40-character candidate; defaults to checked-out HEAD."
    )
    parser.add_argument(
        "--database-env", help="Name of the environment variable holding the read-only target URL."
    )
    parser.add_argument(
        "--api-base-url", help="Direct HTTPS API origin, or HTTP loopback for local observations."
    )
    parser.add_argument("--expected-environment", choices=OBSERVABLE_ENVIRONMENTS)
    parser.add_argument("--max-evidence-age-seconds", type=int, default=300)
    parser.add_argument(
        "--report-only",
        action="store_true",
        help="Return 0 for a generated blocked report; never authorises release.",
    )
    args = parser.parse_args(argv)
    if args.output_dir.resolve().is_relative_to(ROOT.resolve()):
        parser.error(
            "Keep generated reports outside the checkout so they cannot dirty the candidate."
        )
    if args.database_env and not re.fullmatch(r"[A-Z][A-Z0-9_]*", args.database_env):
        parser.error("database-env must name an environment variable")
    if args.database_env and not os.getenv(args.database_env):
        parser.error("The selected database environment variable is not configured")
    if bool(args.api_base_url) != bool(args.expected_environment):
        parser.error("Supply api-base-url and expected-environment together")
    if not 1 <= args.max_evidence_age_seconds <= 3600:
        parser.error("Evidence age must be between 1 and 3600 seconds")

    def git(*arguments):
        return subprocess.run(
            ["git", *arguments], cwd=ROOT, check=True, capture_output=True, text=True
        ).stdout.strip()

    def candidate():
        return (git("rev-parse", "HEAD"), not git("status", "--porcelain", "--untracked-files=all"))

    commit, clean = candidate()
    report = build_report(
        ROOT,
        stage=args.stage,
        english_route=args.english_route,
        commit=commit,
        repository_clean=clean,
        candidate_commit=args.candidate_sha,
        candidate_probe=candidate,
        database_url=os.getenv(args.database_env) if args.database_env else None,
        api_base_url=args.api_base_url,
        expected_environment=args.expected_environment,
        max_age_seconds=args.max_evidence_age_seconds,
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
