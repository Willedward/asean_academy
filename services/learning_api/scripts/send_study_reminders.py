"""Send today's study reminders by Web Push. Run it every 15 minutes from a scheduler.

Nothing is sent unless ASEAN_ACADEMY_WEB_PUSH_ENABLED is true and the three VAPID settings are set
(see learning_api/web_push.py). Each learner gets at most one reminder a day, at or after the time
they chose, on their study days, between 07:00 and 21:00 learner time, and only on a day with no
practice answer yet. Running it twice in the same minute sends nothing twice.

On Render, a cron job with the API's environment:

    schedule:      */15 * * * *
    command:       uv run --project services/learning_api --locked python services/learning_api/scripts/send_study_reminders.py
"""

from __future__ import annotations

import argparse
import json

from learning_api.config import Settings
from learning_api.study_reminders import send_due_reminders


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.parse_args(argv)
    settings = Settings.from_environment()
    if not settings.database_url:
        parser.error("The API database is not configured")
    try:
        print(json.dumps(send_due_reminders(settings)))
    except Exception as error:  # Never print the database address or a push endpoint.
        print(json.dumps({"status": "reminder_error", "error_type": type(error).__name__}))
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
