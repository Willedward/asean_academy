"""Export private, read-only test-mode tutor/essay execution valuations."""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

from learning_api.ai_cost_report import ENVIRONMENTS, extract_report, facts_csv


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--test-mode", action="store_true", required=True)
    parser.add_argument("--database-env", required=True)
    parser.add_argument("--source-namespace", required=True)
    parser.add_argument("--environment", choices=sorted(ENVIRONMENTS), required=True)
    parser.add_argument("--month", required=True)
    parser.add_argument("--timezone", default="Asia/Jakarta")
    parser.add_argument("--output-dir", type=Path, required=True, help="New private directory")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[A-Z][A-Z0-9_]*", args.database_env) or not os.getenv(args.database_env):
        parser.error("Select a configured database environment variable")
    try:
        report = extract_report(
            os.environ[args.database_env],
            namespace=args.source_namespace,
            environment=args.environment,
            month=args.month,
            timezone=args.timezone,
        )
        # No overwriting an older artifact. IDs are private even though content is excluded.
        args.output_dir.mkdir(mode=0o700, parents=True, exist_ok=False)
        for name, content in {
            "report.json": json.dumps(report, indent=2, sort_keys=True) + "\n",
            "facts.csv": facts_csv(report),
        }.items():
            descriptor = os.open(
                args.output_dir / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600
            )
            with os.fdopen(descriptor, "w") as output:
                output.write(content)
    except Exception as error:
        # Driver errors may contain credentials, SQL or learner data. Print type only.
        print(
            json.dumps(
                {
                    "status": "blocked",
                    "error_type": type(error).__name__,
                    "release_authorized": False,
                }
            )
        )
        return 2
    print(
        json.dumps(
            {
                "status": "observed",
                "valued_reservations": len(report["facts"]),
                "exceptions": len(report["exceptions"]),
                "supplier_billing_complete": False,
                "release_authorized": False,
                "report_digest": report["report_digest"],
            }
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
