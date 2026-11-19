"""Print privacy-safe recovery counts from an explicitly selected database."""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

from learning_api.recovery_diagnostics import recovery_status


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--database-env", required=True, help="Environment variable containing the target URL"
    )
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[A-Z][A-Z0-9_]*", args.database_env) or not os.getenv(args.database_env):
        parser.error("Select a configured database environment variable")
    try:
        result = recovery_status(os.environ[args.database_env], Path(__file__).resolve().parents[3])
    except Exception as error:
        print(
            json.dumps(
                {
                    "status": "blocked",
                    "error_type": type(error).__name__,
                    "automatic_actions": False,
                    "release_authorized": False,
                }
            )
        )
        return 2
    print(json.dumps(result, sort_keys=True))
    return 1 if result["status"] != "observed" else 0


if __name__ == "__main__":
    raise SystemExit(main())
