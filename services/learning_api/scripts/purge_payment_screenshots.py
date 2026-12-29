"""Delete payment screenshots 90 days after a decision, and expire rejections nobody answered.

The API already does this whenever staff open Admin > Payments or a parent submits or checks a payment.
Run this for a quiet period, or from a scheduler, with the API's saved settings:

    uv run python scripts/purge_payment_screenshots.py
"""

from __future__ import annotations

import argparse
import json

from learning_api.config import Settings
from learning_api.manual_payments import ManualPaymentRepository


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.parse_args(argv)
    settings = Settings.from_environment()
    if not settings.database_url:
        parser.error("The API database is not configured")
    repository = ManualPaymentRepository(settings.database_url, settings.payment_link_secret, settings.learner_timezone)
    try:
        print(json.dumps(repository.purge()))
    except Exception as error:  # Never print the database address.
        print(json.dumps({"status": "purge_error", "error_type": type(error).__name__}))
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
