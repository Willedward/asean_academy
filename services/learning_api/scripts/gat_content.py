"""Validate or explicitly import a server-only draft GAT catalogue."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import psycopg
from question_bank.gat_models import GatCatalogue
from question_bank.gat_repository import GatImporter


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument(
        "--import-drafts",
        action="store_true",
        help="Import draft content using TEST_DATABASE_URL; never publishes content.",
    )
    parser.add_argument("--schema-output", type=Path)
    args = parser.parse_args(argv)
    catalogue = GatCatalogue.model_validate_json(args.source.read_text(encoding="utf-8"))
    if args.schema_output:
        args.schema_output.parent.mkdir(parents=True, exist_ok=True)
        args.schema_output.write_text(json.dumps(GatCatalogue.model_json_schema(), indent=2) + "\n")
    result = {
        "valid": True,
        "subject": "GAT",
        "status": "draft_only",
        "questions": len(catalogue.questions),
        "forms": len(catalogue.forms),
    }
    if args.import_drafts:
        url = os.getenv("TEST_DATABASE_URL")
        if not url:
            parser.error(
                "--import-drafts requires TEST_DATABASE_URL for a disposable development database"
            )
        with psycopg.connect(url, connect_timeout=10, prepare_threshold=None) as connection:
            result = GatImporter(connection).import_all(catalogue)
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
