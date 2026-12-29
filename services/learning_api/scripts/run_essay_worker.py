"""Run the live English essay feedback worker from the laptop.

Reads the same environment as the API (``Settings.from_environment``) and refuses to run unless
ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED is true, the provider is openai with an API key, and
the live release gate records a release for the configured provider and model.

    uv run python scripts/run_essay_worker.py --once            # one batch, then exit
    uv run python scripts/run_essay_worker.py --once --max-jobs 5

Output is one JSON line of counts or a refusal code. Exit 0: ran with no failures. Exit 1: some
attempts failed or expired leases were recovered. Exit 2: refused or an operational error.
"""

from __future__ import annotations

import argparse
import json
import logging

from learning_api.config import Settings
from learning_api.english_essay_live_worker import BackgroundEssayWorker, EssayFeedbackWorker


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--once", action="store_true", help="Run one batch and exit (default: keep polling)")
    parser.add_argument("--max-jobs", type=int, default=1, help="Attempts per batch, 1-100")
    args = parser.parse_args(argv)
    try:
        settings = Settings.from_environment()
        worker = EssayFeedbackWorker(settings)
        if not args.once:
            refusal = worker.refusal()
            if refusal:
                print(json.dumps({"status": "refused", "reason": refusal}))
                return 2
            logging.basicConfig(level=logging.INFO)
            background = BackgroundEssayWorker(worker, poll_seconds=settings.english_essay_worker_poll_seconds)
            background.start()
            try:
                while background.running:
                    background._thread.join(1)
            except KeyboardInterrupt:
                background.stop()
            return 0
        result = worker.run_once(max_jobs=args.max_jobs)
    except Exception as error:  # noqa: BLE001 - driver errors may contain connection strings
        print(json.dumps({"status": "worker_error", "error_type": type(error).__name__}))
        return 2
    print(json.dumps(result))
    if result["status"] == "refused":
        return 2
    return 1 if result["failed"] or result["recovered"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
